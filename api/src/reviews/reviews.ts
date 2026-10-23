import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Repository, Unique } from 'typeorm';
import { CurrentUser, JwtAuthGuard, RequirePerm, Roles, RolesGuard } from '../auth/guards';
import { Order } from '../orders/order.entity';
import { User } from '../users/user.entity';

/**
 * Verified-buyer reviews. Only people with a DELIVERED order containing the product can write one,
 * one review per person per product, and nothing is shown until the owner (or Content staff) approves it.
 */
@Entity('reviews')
@Unique(['user', 'productId'])
export class Review {
  @PrimaryGeneratedColumn('uuid') id: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) user: User;
  @Index() @Column({ type: 'uuid' }) productId: string;
  @Column({ type: 'uuid' }) orderId: string;
  @Column({ type: 'int' }) rating: number;
  @Column({ type: 'text' }) text: string;
  /** What is shown publicly: first name, plus city if they gave one. */
  @Column({ type: 'varchar', length: 120 }) displayName: string;
  @Index() @Column({ type: 'varchar', default: 'pending' }) status: 'pending' | 'approved' | 'rejected';
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) reviewedAt: Date | null;
}

export class ReviewDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @Length(10, 1000) text: string;
  @IsOptional() @IsString() @Length(0, 40) city?: string;
}
class ModerateDto { @IsIn(['approved', 'rejected', 'pending']) status: 'approved' | 'rejected' | 'pending' }

/** Reviews are plain text: strip anything that looks like markup. */
const clean = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/\s+\n/g, '\n').trim();

@Injectable()
export class ReviewsService {
  constructor(@InjectRepository(Review) readonly repo: Repository<Review>, @InjectRepository(Order) private readonly orders: Repository<Order>) {}

  /** The delivered order that lets this person review this product, if any. */
  private async deliveredOrder(user: User, productId: string) {
    const list = await this.orders.find({ where: { user: { id: user.id }, status: 'delivered' }, order: { createdAt: 'DESC' } });
    return list.find((o) => o.items.some((i) => i.productId === productId)) ?? null;
  }

  async publicFor(productId: string) {
    const rows = await this.repo.find({ where: { productId, status: 'approved' }, order: { createdAt: 'DESC' }, take: 50 });
    const count = rows.length; const average = count ? Math.round((rows.reduce((n, r) => n + r.rating, 0) / count) * 10) / 10 : 0;
    return { count, average, items: rows.map((r) => ({ id: r.id, rating: r.rating, text: r.text, name: r.displayName, createdAt: r.createdAt })) };
  }

  async latest(limit = 6) {
    const rows = await this.repo.find({ where: { status: 'approved' }, order: { createdAt: 'DESC' }, take: limit });
    return rows.map((r) => ({ id: r.id, productId: r.productId, rating: r.rating, text: r.text, name: r.displayName, createdAt: r.createdAt }));
  }

  async eligibility(user: User, productId: string) {
    const mine = await this.repo.findOne({ where: { user: { id: user.id }, productId } });
    if (mine) return { canReview: false, reason: mine.status === 'pending' ? 'Thank you! Your review is waiting to be approved.' : 'You have already reviewed this product.' };
    const order = await this.deliveredOrder(user, productId);
    return order ? { canReview: true } : { canReview: false, reason: 'You can review this product once your order has been delivered.' };
  }

  async create(user: User, d: ReviewDto) {
    const order = await this.deliveredOrder(user, d.productId);
    if (!order) throw new BadRequestException('You can review this product once your order has been delivered.');
    if (await this.repo.findOne({ where: { user: { id: user.id }, productId: d.productId } })) throw new BadRequestException('You have already reviewed this product.');
    const text = clean(d.text);
    if (text.length < 10) throw new BadRequestException('Please write at least a few words');
    const first = (user.name ?? '').trim().split(/\s+/)[0] || 'A customer';
    const city = clean(d.city ?? '');
    await this.repo.save(this.repo.create({ user, productId: d.productId, orderId: order.id, rating: d.rating, text, displayName: city ? `${first}, ${city}` : first }));
    return { ok: true, message: 'Thank you! Your review will appear once it has been approved.' };
  }
}

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly svc: ReviewsService) {}
  @Get('product/:id') forProduct(@Param('id', ParseUUIDPipe) id: string) { return this.svc.publicFor(id); }
  @Get('latest') latest() { return this.svc.latest(); }
  @UseGuards(JwtAuthGuard) @Get('eligible/:id') eligible(@CurrentUser() u: User, @Param('id', ParseUUIDPipe) id: string) { return this.svc.eligibility(u, id); }
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard) @Post() create(@CurrentUser() u: User, @Body() d: ReviewDto) { return this.svc.create(u, d); }
}

@Controller('admin/reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('content')
export class ReviewsAdminController {
  constructor(private readonly svc: ReviewsService) {}
  @Get() async list(@Query('status') status = 'pending') {
    const where = ['pending', 'approved', 'rejected'].includes(status) ? { status: status as Review['status'] } : {};
    const rows = await this.svc.repo.find({ where, order: { createdAt: 'DESC' }, take: 200 });
    return rows.map((r) => ({ id: r.id, productId: r.productId, rating: r.rating, text: r.text, name: r.displayName, status: r.status, createdAt: r.createdAt }));
  }
  @Patch(':id') async moderate(@Param('id', ParseUUIDPipe) id: string, @Body() d: ModerateDto) {
    const r = await this.svc.repo.findOne({ where: { id } }); if (!r) throw new NotFoundException('Review not found');
    await this.svc.repo.update(id, { status: d.status, reviewedAt: new Date() }); return { ok: true };
  }
  @Delete(':id') async remove(@Param('id', ParseUUIDPipe) id: string) { await this.svc.repo.delete(id); return { ok: true }; }
}

@Module({
  imports: [TypeOrmModule.forFeature([Review, Order])],
  controllers: [ReviewsController, ReviewsAdminController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
