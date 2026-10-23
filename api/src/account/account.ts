import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Injectable, Module, Patch, Post, UseGuards } from '@nestjs/common';
import { Review } from '../reviews/reviews';
import { JobApplication } from '../careers/careers';
import { Throttle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { IsString, Length, MaxLength, MinLength } from 'class-validator';
import { DataSource, In, MoreThan } from 'typeorm';
import { CurrentUser, JwtAuthGuard } from '../auth/guards';
import { Booking } from '../booking/booking.entities';
import { CryptoService } from '../common/crypto.service';
import { MemoryItem as CompanionMemory, ChatMessage as CompanionMessage } from '../companion/companion.entities';
import { MeterResult, MoodEntry, PromptEntry, Reminder } from '../hub/hub.entities';
import { MailService } from '../mail/mail.service';
import { Subscriber as NewsletterSubscriber } from '../newsletter/newsletter';
import { ContactMessage } from '../contact/contact-message.entity';
import { Order } from '../orders/order.entity';
import { PlanOrder } from '../plans/plans';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { UsersService } from '../users/users.service';

class ProfileDto { @IsString() @Length(2, 80) name: string }
class PasswordDto { @IsString() current: string; @IsString() @MinLength(8) @MaxLength(100) next: string }
class DeleteDto { @IsString() confirmEmail: string }

@Injectable()
export class AccountService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly users: UsersService,
    private readonly crypto: CryptoService,
    private readonly mail: MailService,
  ) {}

  async updateName(user: User, name: string) {
    await this.db.getRepository(User).update(user.id, { name: name.trim() });
    return this.users.toPublic({ ...user, name: name.trim() } as User);
  }

  async changePassword(user: User, current: string, next: string) {
    const full = await this.users.findByEmailWithHash(user.email);
    if (!full || !(await bcrypt.compare(current, full.passwordHash))) throw new BadRequestException('Your current password is not correct');
    await this.users.setPassword(user.id, await bcrypt.hash(next, 12));
    return { ok: true };
  }

  /** A full copy of everything we hold about this person, in plain readable form (the private parts are decrypted for them only). */
  async exportData(user: User) {
    const own = { where: { user: { id: user.id } } } as const;
    const dec = <T>(enc: string) => { try { return this.crypto.decrypt<T>(enc); } catch { return null; } };
    const [meter, prompts, moods, reminders, messages, memories, orders, plans, bookings, reviews] = await Promise.all([
      this.db.getRepository(MeterResult).find({ ...own, order: { createdAt: 'ASC' } }),
      this.db.getRepository(PromptEntry).find({ ...own, order: { createdAt: 'ASC' } }),
      this.db.getRepository(MoodEntry).find({ ...own, order: { createdAt: 'ASC' } }),
      this.db.getRepository(Reminder).find(own),
      this.db.getRepository(CompanionMessage).find({ ...own, order: { createdAt: 'ASC' } }),
      this.db.getRepository(CompanionMemory).find({ ...own, order: { createdAt: 'ASC' } }),
      this.db.getRepository(Order).find(own),
      this.db.getRepository(PlanOrder).find(own),
      this.db.getRepository(Booking).find(own),
      this.db.getRepository(Review).find(own),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      account: { name: user.name, email: user.email, role: user.role, createdAt: user.createdAt, consentAt: user.consentAt, trialEndsAt: user.trialEndsAt, planActiveUntil: user.planActiveUntil },
      anxietyMeterResults: meter.map((r) => ({ date: r.createdAt, ...dec<object>(r.enc) })),
      reflectionPromptAnswers: prompts.map((r) => ({ date: r.createdAt, ...dec<object>(r.enc) })),
      moodCheckIns: moods.map((r) => ({ date: r.createdAt, ...dec<object>(r.enc) })),
      reminderSettings: reminders.map((r) => ({ enabled: r.enabled, time: r.time, timezone: r.timezone })),
      companionChat: messages.map((r) => ({ date: r.createdAt, ...dec<object>(r.enc) })),
      companionMemory: memories.map((r) => ({ date: r.createdAt, ...dec<object>(r.enc) })),
      orders: orders.map((o) => ({ id: o.id, date: o.createdAt, status: o.status, items: o.items, totalPaise: o.totalPaise, address: o.address, couponCode: o.couponCode, carrier: o.carrier, trackingId: o.trackingId })),
      planPurchases: plans.map((p) => ({ date: p.createdAt, plan: p.planName, days: p.periodDays, amountPaise: p.amountPaise, status: p.status })),
      productReviews: reviews.map((r) => ({ date: r.createdAt, productId: r.productId, rating: r.rating, text: r.text, shownAs: r.displayName, status: r.status })),
      therapyBookings: bookings.map((b) => ({ id: b.id, type: b.type, status: b.status, startsAt: b.startsAt, endsAt: b.endsAt, amountPaise: b.amountPaise, refundedPaise: b.refundedPaise })),
    };
  }

  /**
   * Deletes the account and everything private (journal, moods, chat, memory, bookings, plan history) through the database's cascade rules.
   * Paid orders are kept for tax records but their contact details are wiped.
   */
  async deleteAccount(user: User, confirmEmail: string) {
    if (user.role !== 'user') throw new ForbiddenException('Staff accounts are removed by the Paniquill team. Please contact us.');
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) throw new BadRequestException('Please type your email address exactly to confirm');
    const upcoming = await this.db.getRepository(Booking).count({ where: { user: { id: user.id }, status: In(['pending', 'confirmed']), endsAt: MoreThan(new Date()) } });
    if (upcoming) throw new BadRequestException('You have upcoming therapy sessions. Please cancel them first (under My sessions) so any refund can be sent, then delete your account.');
    await this.db.transaction(async (m) => {
      await m.query(`UPDATE orders SET address = jsonb_build_object('name','[deleted]','phone','[deleted]','line1','[deleted]','city', address->>'city','state', address->>'state','pincode', address->>'pincode') WHERE "userId" = $1`, [user.id]);
      await m.getRepository(NewsletterSubscriber).delete({ email: user.email.toLowerCase() });
      await m.getRepository(ContactMessage).delete({ email: user.email.toLowerCase() });
      await m.getRepository(JobApplication).delete({ email: user.email.toLowerCase() });
      await m.getRepository(User).delete(user.id);
    });
    await this.mail.send({ to: user.email, subject: 'Your Paniquill account was deleted', html: `<p>Hi ${user.name},</p><p>As you asked, your Paniquill account and your private data (journal, moods, chats and memory) have been deleted. Thank you for being here.</p>` }).catch(() => false);
    return { ok: true };
  }
}

@Controller('account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly svc: AccountService) {}
  @Patch('profile') profile(@CurrentUser() u: User, @Body() d: ProfileDto) { return this.svc.updateName(u, d.name); }
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password') password(@CurrentUser() u: User, @Body() d: PasswordDto) { return this.svc.changePassword(u, d.current, d.next); }
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Get('export') export(@CurrentUser() u: User) { return this.svc.exportData(u); }
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Delete() remove(@CurrentUser() u: User, @Body() d: DeleteDto) { return this.svc.deleteAccount(u, d.confirmEmail); }
}

@Module({ imports: [UsersModule], controllers: [AccountController], providers: [AccountService] })
export class AccountModule {}
