import { Body, Controller, Get, Module, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { randomBytes } from 'crypto';
import { IsEmail } from 'class-validator';
import { Response } from 'express';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Repository } from 'typeorm';
import { JwtAuthGuard, Roles, RolesGuard, RequirePerm } from '../auth/guards';
import { MailService } from '../mail/mail.service';

@Entity('newsletter_subscribers')
export class Subscriber {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) email: string;
  /** pending = waiting for the confirmation click (double opt-in) */
  @Column({ type: 'varchar', default: 'pending' }) status: 'pending' | 'confirmed' | 'unsubscribed';
  @Column() token: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) confirmedAt: Date | null;
}

class SubscribeDto { @IsEmail() email: string }

@Controller('newsletter')
export class NewsletterController {
  constructor(
    @InjectRepository(Subscriber) private readonly repo: Repository<Subscriber>,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  private get site() { return this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200'; }
  private get api() { return this.config.get<string>('API_PUBLIC_URL') ?? this.site; }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('subscribe')
  async subscribe(@Body() dto: SubscribeDto) {
    const email = dto.email.toLowerCase();
    let sub = await this.repo.findOne({ where: { email } });
    if (sub?.status === 'confirmed') return { ok: true }; // do not reveal whether an address is already subscribed
    if (!sub) sub = this.repo.create({ email, status: 'pending', token: randomBytes(24).toString('hex'), confirmedAt: null });
    else sub.status = 'pending';
    await this.repo.save(sub);
    const link = `${this.api}/api/newsletter/confirm?token=${sub.token}`;
    await this.mail.send({
      to: email,
      subject: 'Please confirm your Paniquill subscription',
      html: `<p>Hi! Please confirm that you would like gentle reminders and new blog posts from Paniquill.</p><p><a href="${link}">Yes, subscribe me</a></p><p>If this was not you, just ignore this email.</p>`,
      text: `Please confirm your Paniquill subscription: ${link}`,
    });
    return { ok: true };
  }

  @Get('confirm')
  async confirm(@Query('token') token: string, @Res() res: Response) {
    const sub = token ? await this.repo.findOne({ where: { token } }) : null;
    if (sub) { sub.status = 'confirmed'; sub.confirmedAt = new Date(); await this.repo.save(sub); }
    res.redirect(`${this.site}/newsletter/${sub ? 'confirmed' : 'invalid'}`);
  }

  /** One-click unsubscribe (linked from every newsletter email). */
  @Get('unsubscribe')
  async unsubscribe(@Query('token') token: string, @Res() res: Response) {
    const sub = token ? await this.repo.findOne({ where: { token } }) : null;
    if (sub) { sub.status = 'unsubscribed'; await this.repo.save(sub); }
    res.redirect(`${this.site}/newsletter/${sub ? 'unsubscribed' : 'invalid'}`);
  }
}

/** Admin view of subscribers. Only people who confirmed (double opt-in) are exported; unsubscribed addresses are never included. */
@Controller('admin/newsletter')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
@RequirePerm('support')
export class NewsletterAdminController {
  constructor(@InjectRepository(Subscriber) private readonly repo: Repository<Subscriber>) {}

  @Get()
  async summary() {
    const all = await this.repo.find({ order: { createdAt: 'DESC' } });
    const count = (s: string) => all.filter((x) => x.status === s).length;
    return {
      confirmed: count('confirmed'), pending: count('pending'), unsubscribed: count('unsubscribed'),
      recent: all.slice(0, 200).map((x) => ({ id: x.id, email: x.email, status: x.status, createdAt: x.createdAt, confirmedAt: x.confirmedAt })),
    };
  }

  @Get('export.csv')
  async exportCsv(@Res() res: Response) {
    const rows = await this.repo.find({ where: { status: 'confirmed' }, order: { confirmedAt: 'ASC' } });
    // Guard against spreadsheet formula injection from a hostile address
    const safe = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v);
    const csv = ['email,confirmed_at', ...rows.map((r) => `${safe(r.email)},${r.confirmedAt ? r.confirmedAt.toISOString() : ''}`)].join('\n') + '\n';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="paniquill-subscribers.csv"');
    res.send(csv);
  }
}

@Module({ imports: [TypeOrmModule.forFeature([Subscriber])], controllers: [NewsletterController, NewsletterAdminController], exports: [TypeOrmModule] })
export class NewsletterModule {}
