import { BadRequestException, Body, CallHandler, Controller, Delete, ExecutionContext, Get, Injectable, Module, NestInterceptor, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsEmail, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Repository } from 'typeorm';
import { Observable, tap } from 'rxjs';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/guards';
import { STAFF_ROLES, StaffRole } from '../common/perms';
import { MailService } from '../mail/mail.service';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { UsersService } from '../users/users.service';

/** One line per change made in the admin area: who, when, what (never the content of the change). */
@Entity('audit_log')
export class AuditEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @CreateDateColumn({ type: 'timestamptz' }) at: Date;
  @Column({ type: 'varchar', nullable: true }) actorId: string | null;
  @Column({ type: 'varchar' }) actorEmail: string;
  @Column({ type: 'varchar' }) actorRole: string;
  @Column({ type: 'varchar', length: 8 }) method: string;
  @Column({ type: 'varchar', length: 300 }) path: string;
  @Column({ type: 'int' }) status: number;
}

const WATCHED = /^\/api\/(admin|products|uploads|settings\/admin)(\/|$)/;

/** Records every change (not page views) made by the owner or staff in the admin area. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(@InjectRepository(AuditEntry) private readonly repo: Repository<AuditEntry>) {}
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest();
    const user: User | undefined = req?.user;
    const path: string = (req?.originalUrl ?? req?.url ?? '').split('?')[0];
    if (!req || req.method === 'GET' || !user || (user.role !== 'admin' && user.role !== 'staff') || !WATCHED.test(path)) return next.handle();
    const save = (status: number) => this.repo.save(this.repo.create({ actorId: user.id, actorEmail: user.email, actorRole: user.role === 'staff' ? `staff (${user.staffRole})` : 'owner', method: req.method, path: path.slice(0, 300), status })).catch(() => undefined);
    return next.handle().pipe(tap({ next: () => void save(ctx.switchToHttp().getResponse()?.statusCode ?? 200), error: (e) => void save(e?.status ?? 500) }));
  }
}

class StaffDto {
  @IsEmail() email: string;
  @IsOptional() @IsString() @Length(2, 80) name?: string;
  @IsIn(STAFF_ROLES) staffRole: StaffRole;
}
class StaffRoleDto { @IsIn(STAFF_ROLES) staffRole: StaffRole }

/** Owner only (no @RequirePerm): add, change and remove staff, and read the action log. */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class StaffController {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    @InjectRepository(AuditEntry) private readonly audit: Repository<AuditEntry>,
    private readonly users: UsersService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  @Get('staff') async list() {
    const rows = await this.repo.find({ where: [{ role: 'staff' }, { role: 'admin' }], order: { createdAt: 'ASC' } });
    return rows.map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, staffRole: u.staffRole, twoFactor: u.totpEnabled, createdAt: u.createdAt }));
  }

  /** Makes an existing customer account staff, or creates a new account and emails an invitation to set a password. */
  @Post('staff') async add(@Body() d: StaffDto) {
    const email = d.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (existing.role !== 'user') throw new BadRequestException(`This account is already ${existing.role === 'admin' ? 'the owner' : existing.role === 'staff' ? 'staff' : 'a therapist'}`);
      await this.repo.update(existing.id, { role: 'staff', staffRole: d.staffRole });
      await this.mail.send({ to: email, subject: 'You were added to the Paniquill team', html: `<p>Hi ${existing.name},</p><p>You now have access to the Paniquill admin area. Log in as usual and open Admin from the account menu. Please turn on 2-step verification in My profile.</p>`, text: 'You now have access to the Paniquill admin area.' }).catch(() => false);
      return { ok: true, invited: false };
    }
    if (!d.name) throw new BadRequestException('Please add their name');
    const user = await this.users.create({ email, name: d.name.trim(), passwordHash: await bcrypt.hash(randomBytes(24).toString('hex'), 12), role: 'staff', staffRole: d.staffRole });
    const token = randomBytes(32).toString('hex');
    await this.users.setResetToken(user.id, createHash('sha256').update(token).digest('hex'), new Date(Date.now() + 7 * 24 * 3_600_000));
    const link = `${this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200'}/reset-password?token=${token}`;
    await this.mail.send({ to: email, subject: 'Your Paniquill team account', html: `<p>Hi ${user.name},</p><p>An account was created for you on the Paniquill team. Choose your password here (the link works for 7 days), then turn on 2-step verification in My profile:</p><p><a href="${link}">Set my password</a></p>`, text: `Set your Paniquill password: ${link}` }).catch(() => false);
    return { ok: true, invited: true };
  }

  @Patch('staff/:id') async change(@Param('id', ParseUUIDPipe) id: string, @Body() d: StaffRoleDto) {
    const u = await this.repo.findOne({ where: { id, role: 'staff' } });
    if (!u) throw new NotFoundException('Staff member not found');
    await this.repo.update(id, { staffRole: d.staffRole });
    return { ok: true };
  }

  /** Removes admin access; the person keeps an ordinary customer account. */
  @Delete('staff/:id') async remove(@Param('id', ParseUUIDPipe) id: string) {
    const u = await this.repo.findOne({ where: { id, role: 'staff' } });
    if (!u) throw new NotFoundException('Staff member not found');
    await this.repo.update(id, { role: 'user', staffRole: null });
    return { ok: true };
  }

  @Get('audit') async log(@Query('page') page = '1') {
    const p = Math.max(1, Number(page) || 1);
    const [items, total] = await this.audit.findAndCount({ order: { at: 'DESC' }, take: 50, skip: (p - 1) * 50 });
    return { items, total, page: p, pages: Math.max(1, Math.ceil(total / 50)) };
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User, AuditEntry]), UsersModule],
  controllers: [StaffController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
})
export class StaffModule {}
