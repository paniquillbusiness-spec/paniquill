import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Column, CreateDateColumn, Entity, ManyToOne, PrimaryGeneratedColumn, Repository } from 'typeorm';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { CurrentUser, JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { MailService } from '../mail/mail.service';
import { PaymentsModule } from '../payments/payments.module';
import { PaymentsService } from '../payments/payments.service';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { UsersService } from '../users/users.service';

/** A paid plan for the Journal Hub. The owner creates these in the admin (names, prices and periods are her decision). */
@Entity('plans')
export class Plan {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ type: 'varchar', default: '' }) description: string;
  @Column({ type: 'int' }) periodDays: number;
  @Column({ type: 'int' }) pricePaise: number;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'int', default: 0 }) sortOrder: number;
}

@Entity('plan_orders')
export class PlanOrder {
  @PrimaryGeneratedColumn('uuid') id: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE', eager: false }) user: User;
  @Column() planName: string;
  @Column({ type: 'int' }) periodDays: number;
  @Column({ type: 'int' }) amountPaise: number;
  @Column({ type: 'varchar', default: 'pending' }) status: 'pending' | 'paid';
  @Column({ type: 'varchar', nullable: true }) gatewayOrderId: string | null;
  @Column({ type: 'varchar', nullable: true }) paymentRef: string | null;
  @Column({ type: 'timestamptz', nullable: true }) paidAt: Date | null;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
}

export class PlanDto {
  @IsString() @Length(2, 60) name: string;
  @IsOptional() @IsString() @Length(0, 300) description?: string;
  @IsInt() @Min(1) @Max(3650) periodDays: number;
  @IsInt() @Min(100) @Max(10_000_000) pricePaise: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
}
export class PlanVerifyDto { @IsString() razorpay_order_id: string; @IsString() razorpay_payment_id: string; @IsString() razorpay_signature: string }

@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(Plan) readonly plans: Repository<Plan>,
    @InjectRepository(PlanOrder) private readonly orders: Repository<PlanOrder>,
    private readonly payments: PaymentsService,
    private readonly users: UsersService,
    private readonly mail: MailService,
  ) {}

  async buy(user: User, planId: string) {
    const plan = await this.plans.findOne({ where: { id: planId, active: true } });
    if (!plan) throw new NotFoundException('That plan is not available');
    const po = await this.orders.save(this.orders.create({ user, planName: plan.name, periodDays: plan.periodDays, amountPaise: plan.pricePaise, status: 'pending', gatewayOrderId: null, paymentRef: null, paidAt: null }));
    const g = await this.payments.createOrder(po.amountPaise, `plan-${po.id}`);
    po.gatewayOrderId = g.id;
    await this.orders.save(po);
    return { keyId: this.payments.keyId, gatewayOrderId: g.id, amountPaise: po.amountPaise, planOrderId: po.id };
  }

  async verify(user: User, id: string, gOrder: string, payId: string, sig: string) {
    const po = await this.orders.findOne({ where: { id, user: { id: user.id } } });
    if (!po || po.gatewayOrderId !== gOrder || !this.payments.verifyCheckout(gOrder, payId, sig)) throw new BadRequestException('We could not verify this payment');
    await this.markPaid(po, payId);
    return { ok: true };
  }

  /** Returns true if this gateway order belonged to a plan purchase. */
  async markPaidByGatewayOrder(gatewayOrderId: string, paymentId: string) {
    const po = await this.orders.findOne({ where: { gatewayOrderId } });
    if (!po) return false;
    await this.markPaid(po, paymentId);
    return true;
  }

  private async markPaid(po: PlanOrder, paymentId: string) {
    const res = await this.orders.createQueryBuilder().update(PlanOrder).set({ status: 'paid', paymentRef: paymentId, paidAt: new Date() }).where("id = :id AND status = 'pending'", { id: po.id }).execute();
    if (!res.affected) return; // already processed
    const full = await this.orders.findOneOrFail({ where: { id: po.id }, relations: { user: true } });
    await this.users.extendPlan(full.user.id, full.periodDays);
    await this.mail.send({ to: full.user.email, subject: 'Your Paniquill plan is active', html: `<p>Hi ${full.user.name},</p><p>Thank you. Your plan "${full.planName}" is active for ${full.periodDays} days.</p>` });
  }
}

@Controller('plans')
export class PlansController {
  constructor(private readonly svc: PlansService) {}
  @Get() list() { return this.svc.plans.find({ where: { active: true }, order: { sortOrder: 'ASC', pricePaise: 'ASC' } }); }

  @UseGuards(JwtAuthGuard) @Post(':id/buy') buy(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.buy(u, id); }
  @UseGuards(JwtAuthGuard) @Post('orders/:id/verify') verify(@CurrentUser() u: User, @Param('id') id: string, @Body() b: PlanVerifyDto) { return this.svc.verify(u, id, b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature); }
}

@Controller('admin/plans')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('full')
export class PlansAdminController {
  constructor(private readonly svc: PlansService) {}
  @Get() list() { return this.svc.plans.find({ order: { sortOrder: 'ASC', pricePaise: 'ASC' } }); }
  @Post() create(@Body() d: PlanDto) { return this.svc.plans.save(this.svc.plans.create(d)); }
  @Patch(':id') async update(@Param('id') id: string, @Body() d: Partial<PlanDto>) { await this.svc.plans.update(id, d); return this.svc.plans.findOneByOrFail({ id }); }
  @Delete(':id') async remove(@Param('id') id: string) { await this.svc.plans.update(id, { active: false }); return { ok: true }; }
}

@Module({
  imports: [TypeOrmModule.forFeature([Plan, PlanOrder]), PaymentsModule, UsersModule],
  controllers: [PlansController, PlansAdminController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
