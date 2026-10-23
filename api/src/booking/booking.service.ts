import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, MoreThan, Repository } from 'typeorm';
import { Therapist } from '../cms/therapist.entity';
import { MailService } from '../mail/mail.service';
import { PaymentsService } from '../payments/payments.service';
import { User } from '../users/user.entity';
import { Availability, Booking, BookingType, DayOff } from './booking.entities';

const HOUR = 3_600_000;
const IST_OFFSET = 330 * 60_000; // India has no daylight saving, so a fixed offset is exact
const HOLD_MINUTES = 15; // an unpaid booking holds its slot this long
const HORIZON_DAYS = 30;
const MIN_NOTICE_HOURS = 2;
const DISCOVERY_MINUTES = 15;
export const ACTIVE = ['pending', 'confirmed', 'completed'] as const;

/** "2026-10-23" + "10:00" in IST -> the exact moment. */
export function istMoment(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET);
}
/** A moment -> its IST calendar date, weekday (0 = Sunday) and clock time. */
export function istParts(d: Date) {
  const t = new Date(d.getTime() + IST_OFFSET);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`, weekday: t.getUTCDay(), time: `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}` };
}
export const fmtIst = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'short' }) + ' IST';

@Injectable()
export class BookingService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Booking');
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Booking) readonly bookings: Repository<Booking>,
    @InjectRepository(Availability) readonly avail: Repository<Availability>,
    @InjectRepository(DayOff) readonly daysOff: Repository<DayOff>,
    @InjectRepository(Therapist) readonly therapists: Repository<Therapist>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly payments: PaymentsService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    if (this.config.get('NODE_ENV') === 'test') return;
    this.timer = setInterval(() => this.sendReminders().catch((e) => this.log.error(`reminders: ${e.message}`)), 5 * 60_000);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  // ---------- slots ----------
  private async releaseStale() {
    await this.bookings.createQueryBuilder().update(Booking).set({ status: 'cancelled', cancelledAt: new Date() }).where(`"status" = 'pending' AND "amountPaise" > 0 AND "createdAt" < :t`, { t: new Date(Date.now() - HOLD_MINUTES * 60_000) }).execute();
  }

  async openSlots(t: Therapist, days = HORIZON_DAYS) {
    await this.releaseStale();
    const now = Date.now();
    const from = new Date(now);
    const to = new Date(now + (days + 1) * 24 * HOUR);
    const [av, off, busy] = await Promise.all([
      this.avail.find({ where: { therapistId: t.id } }),
      this.daysOff.find({ where: { therapistId: t.id } }),
      this.bookings.find({ where: { therapistId: t.id, status: In([...ACTIVE]), startsAt: MoreThan(from) } }),
    ]);
    const byDay = new Map(av.map((a) => [a.weekday, a.times]));
    const offSet = new Set(off.map((o) => o.date));
    const busySet = new Set(busy.map((b) => b.startsAt.getTime()));
    const out: { date: string; times: { time: string; startsAt: string }[] }[] = [];
    for (let i = 0; i <= days; i++) {
      const probe = new Date(now + i * 24 * HOUR);
      const { date, weekday } = istParts(probe);
      if (offSet.has(date)) continue;
      const times = (byDay.get(weekday) ?? [])
        .slice().sort()
        .map((time) => ({ time, at: istMoment(date, time) }))
        .filter((x) => x.at.getTime() >= now + MIN_NOTICE_HOURS * HOUR && x.at < to && !busySet.has(x.at.getTime()))
        .map((x) => ({ time: x.time, startsAt: x.at.toISOString() }));
      if (times.length && !out.some((d) => d.date === date)) out.push({ date, times });
    }
    return out;
  }

  private async assertSlotFree(t: Therapist, startsAt: Date) {
    const { date, time } = istParts(startsAt);
    const slots = await this.openSlots(t);
    if (!slots.some((d) => d.date === date && d.times.some((x) => x.time === time))) throw new BadRequestException('That time is no longer available. Please choose another.');
  }

  // ---------- booking ----------
  async create(user: User, therapistId: string, type: BookingType, startsAtIso: string) {
    const t = await this.therapists.findOne({ where: { id: therapistId, active: true } });
    if (!t) throw new NotFoundException('Therapist not found');
    if (t.userId && t.userId === user.id) throw new BadRequestException('You cannot book your own session');
    const startsAt = new Date(startsAtIso);
    if (isNaN(startsAt.getTime())) throw new BadRequestException('Choose a time');
    if (type === 'discovery') {
      if (!t.discoveryEnabled) throw new BadRequestException('This therapist is not offering discovery calls right now');
      const used = await this.bookings.count({ where: { user: { id: user.id }, therapistId: t.id, type: 'discovery', status: In([...ACTIVE]) } });
      if (used) throw new BadRequestException('You have already booked a free discovery call with this therapist');
    } else if (!t.feePaise || t.feePaise < 100) {
      throw new BadRequestException('Paid sessions with this therapist are not open for booking yet');
    }
    await this.assertSlotFree(t, startsAt);
    const minutes = type === 'discovery' ? DISCOVERY_MINUTES : t.sessionMinutes ?? 50;
    let b = this.bookings.create({
      user, therapistId: t.id, type, startsAt, endsAt: new Date(startsAt.getTime() + minutes * 60_000),
      status: type === 'discovery' ? 'confirmed' : 'pending', amountPaise: type === 'discovery' ? 0 : t.feePaise!,
      remind24Sent: startsAt.getTime() - Date.now() <= 24 * HOUR,
    });
    try { b = await this.bookings.save(b); } catch { throw new BadRequestException('That time was just taken. Please choose another.'); }
    if (type === 'discovery') { await this.notifyBooked(b, t); return { booking: await this.view(b, t) }; }
    try {
      const g = await this.payments.createOrder(b.amountPaise, `bk-${b.id}`);
      b.gatewayOrderId = g.id;
      await this.bookings.save(b);
      return { keyId: this.payments.keyId, gatewayOrderId: g.id, amountPaise: b.amountPaise, bookingId: b.id };
    } catch (e) {
      await this.bookings.update(b.id, { status: 'cancelled', cancelledAt: new Date() }); // free the slot again
      throw e;
    }
  }

  async verify(user: User, id: string, gOrder: string, payId: string, sig: string) {
    const b = await this.bookings.findOne({ where: { id, user: { id: user.id } } });
    if (!b || b.gatewayOrderId !== gOrder || !this.payments.verifyCheckout(gOrder, payId, sig)) throw new BadRequestException('We could not verify this payment');
    await this.markPaid(b, payId);
    return { ok: true };
  }

  /** Called by the webhook. Returns true if this gateway order belonged to a booking. */
  async markPaidByGatewayOrder(gatewayOrderId: string, paymentId: string) {
    const b = await this.bookings.findOne({ where: { gatewayOrderId } });
    if (!b) return false;
    await this.markPaid(b, paymentId);
    return true;
  }

  /** Safe to call twice (browser check + webhook). */
  private async markPaid(b: Booking, paymentId: string) {
    const res = await this.bookings.createQueryBuilder().update(Booking).set({ status: 'confirmed', paymentRef: paymentId, paidAt: new Date() }).where("id = :id AND status = 'pending'", { id: b.id }).execute();
    let confirmed = !!res.affected;
    if (!confirmed) {
      const cur = await this.bookings.findOneBy({ id: b.id });
      if (cur && cur.status === 'cancelled' && !cur.paymentRef) {
        // The payment arrived after the 15-minute hold ended. Try to take the slot back; if it was taken, refund in full.
        try { await this.bookings.update(b.id, { status: 'confirmed', paymentRef: paymentId, paidAt: new Date(), cancelledAt: null }); confirmed = true; }
        catch {
          await this.bookings.update(b.id, { paymentRef: paymentId, paidAt: new Date() });
          try { const r = await this.payments.refund(paymentId, b.amountPaise); await this.bookings.update(b.id, { refundedPaise: b.amountPaise, refundRef: r }); } catch (e) { this.log.error(`auto-refund failed for booking ${b.id}`); }
          return;
        }
      }
    }
    if (confirmed) {
      const full = await this.bookings.findOneOrFail({ where: { id: b.id }, relations: { user: true } });
      const t = await this.therapists.findOneByOrFail({ id: full.therapistId });
      await this.notifyBooked(full, t);
    }
  }

  async view(b: Booking, t?: Therapist) {
    t = t ?? (await this.therapists.findOneByOrFail({ id: b.therapistId }));
    const hours = (b.startsAt.getTime() - Date.now()) / HOUR;
    return {
      id: b.id, type: b.type, status: b.status, startsAt: b.startsAt, endsAt: b.endsAt, amountPaise: b.amountPaise, refundedPaise: b.refundedPaise,
      therapist: { id: t.id, name: t.name, slug: t.slug, photoUrl: t.photoUrl },
      meetingLink: b.status === 'confirmed' ? b.meetingLink || t.meetingLink : null,
      canCancel: ['pending', 'confirmed'].includes(b.status) && b.endsAt.getTime() > Date.now(),
      freeCancel: hours >= 24, canReschedule: b.status === 'confirmed' && b.rescheduleCount < 1 && hours >= 24,
    };
  }

  async mine(user: User) {
    await this.releaseStale();
    const rows = await this.bookings.find({ where: { user: { id: user.id } }, order: { startsAt: 'DESC' }, take: 100 });
    const ts = new Map((await this.therapists.find({ where: { id: In([...new Set(rows.map((r) => r.therapistId))]) } })).map((t) => [t.id, t]));
    return Promise.all(rows.filter((r) => !(r.status === 'cancelled' && r.amountPaise > 0 && !r.paymentRef)).map((r) => this.view(r, ts.get(r.therapistId))));
  }

  async discoveryUsed(user: User, therapistId: string) {
    return { used: (await this.bookings.count({ where: { user: { id: user.id }, therapistId, type: 'discovery', status: In([...ACTIVE]) } })) > 0 };
  }

  private async own(user: User, id: string) {
    const b = await this.bookings.findOne({ where: { id, user: { id: user.id } }, relations: { user: true } });
    if (!b) throw new NotFoundException('Booking not found');
    return b;
  }

  async cancelByUser(user: User, id: string) { return this.cancel(await this.own(user, id), 'user'); }

  /** Free cancellation (with automatic refund) up to 24 hours before. Therapist cancellations always refund; admin may choose. */
  async cancel(b: Booking, by: 'user' | 'therapist' | 'admin', adminRefund?: boolean) {
    if (!['pending', 'confirmed'].includes(b.status)) throw new BadRequestException('This booking can no longer be cancelled');
    const wasPending = b.status === 'pending'; // an unpaid hold being released: nothing to tell anyone
    const hours = (b.startsAt.getTime() - Date.now()) / HOUR;
    const refundOk = by === 'therapist' ? true : by === 'admin' ? adminRefund ?? hours >= 24 : hours >= 24;
    let refunded = 0; let refundRef: string | null = null;
    if (b.paymentRef && b.amountPaise > 0 && refundOk) { refundRef = await this.payments.refund(b.paymentRef, b.amountPaise); refunded = b.amountPaise; }
    await this.bookings.update(b.id, { status: 'cancelled', cancelledAt: new Date(), cancelledBy: by, refundedPaise: refunded, refundRef });
    const full = await this.bookings.findOneOrFail({ where: { id: b.id }, relations: { user: true } });
    const t = await this.therapists.findOneByOrFail({ id: b.therapistId });
    if (!wasPending) await this.notifyCancelled(full, t, by, refunded);
    return this.view(full, t);
  }

  async reschedule(user: User, id: string, startsAtIso: string) {
    const b = await this.own(user, id);
    const t = await this.therapists.findOneByOrFail({ id: b.therapistId });
    if (b.status !== 'confirmed') throw new BadRequestException('Only confirmed bookings can be moved');
    if (b.rescheduleCount >= 1) throw new BadRequestException('A booking can be rescheduled once. Please cancel and book again if you need another change.');
    if (b.startsAt.getTime() - Date.now() < 24 * HOUR) throw new BadRequestException('Rescheduling closes 24 hours before the session');
    const startsAt = new Date(startsAtIso);
    if (isNaN(startsAt.getTime())) throw new BadRequestException('Choose a time');
    await this.assertSlotFree(t, startsAt);
    const minutes = (b.endsAt.getTime() - b.startsAt.getTime()) / 60_000;
    try {
      await this.bookings.update(b.id, { startsAt, endsAt: new Date(startsAt.getTime() + minutes * 60_000), rescheduleCount: b.rescheduleCount + 1, remind24Sent: startsAt.getTime() - Date.now() <= 24 * HOUR, remind1Sent: false });
    } catch { throw new BadRequestException('That time was just taken. Please choose another.'); }
    const full = await this.bookings.findOneOrFail({ where: { id: b.id }, relations: { user: true } });
    await this.notifyBooked(full, t, true);
    return this.view(full, t);
  }

  // ---------- emails ----------
  private async therapistEmail(t: Therapist) { return t.userId ? (await this.users.findOneBy({ id: t.userId }))?.email ?? null : null; }
  private linkLine(b: Booking, t: Therapist) {
    const l = b.meetingLink || t.meetingLink;
    return l ? `<p>Video call link: <a href="${l}">${l}</a></p>` : '<p>Your therapist will share the video call link before the session. You will also see it under My sessions.</p>';
  }
  private async notifyBooked(b: Booking, t: Therapist, moved = false) {
    const what = b.type === 'discovery' ? 'free 15-minute discovery call' : 'therapy session';
    await this.mail.send({ to: b.user.email, subject: moved ? 'Your Paniquill session was rescheduled' : 'Your Paniquill booking is confirmed',
      html: `<p>Hi ${b.user.name},</p><p>Your ${what} with ${t.name} is ${moved ? 'moved to' : 'booked for'}:</p><p><strong>${fmtIst(b.startsAt)}</strong></p>${this.linkLine(b, t)}<p>You can cancel free of charge up to 24 hours before, under My sessions.</p>` }).catch(() => false);
    const te = await this.therapistEmail(t);
    if (te) await this.mail.send({ to: te, subject: moved ? 'A session was rescheduled' : 'New booking', html: `<p>A ${what} is ${moved ? 'now' : 'booked'} for <strong>${fmtIst(b.startsAt)}</strong> with ${b.user.name.split(' ')[0]}.</p>` }).catch(() => false);
    const admin = this.config.get<string>('ADMIN_EMAIL');
    if (admin && !moved) await this.mail.send({ to: admin, subject: 'New therapy booking', html: `<p>New ${what}: ${t.name}, ${fmtIst(b.startsAt)}. Amount: Rs ${b.amountPaise / 100}.</p>` }).catch(() => false);
  }
  private async notifyCancelled(b: Booking, t: Therapist, by: string, refunded: number) {
    const refundLine = refunded ? `<p>Rs ${(refunded / 100).toLocaleString('en-IN')} is being refunded to your original payment method.</p>` : b.amountPaise ? '<p>As this was within 24 hours of the session, it is not refundable.</p>' : '';
    await this.mail.send({ to: b.user.email, subject: 'Your Paniquill booking was cancelled', html: `<p>Hi ${b.user.name},</p><p>Your booking with ${t.name} on ${fmtIst(b.startsAt)} was cancelled${by === 'user' ? '' : ' by ' + (by === 'therapist' ? 'the therapist' : 'our team')}.</p>${refundLine}` }).catch(() => false);
    const te = await this.therapistEmail(t);
    if (te && by !== 'therapist') await this.mail.send({ to: te, subject: 'A booking was cancelled', html: `<p>The booking on ${fmtIst(b.startsAt)} was cancelled.</p>` }).catch(() => false);
    const admin = this.config.get<string>('ADMIN_EMAIL');
    if (admin) await this.mail.send({ to: admin, subject: 'Therapy booking cancelled', html: `<p>${t.name}, ${fmtIst(b.startsAt)} cancelled by ${by}. Refunded: Rs ${refunded / 100}.</p>` }).catch(() => false);
  }

  /** Runs every 5 minutes: 24-hour and 1-hour reminders to the client and the therapist. */
  async sendReminders() {
    const now = new Date();
    const due = await this.bookings.find({ where: { status: 'confirmed', startsAt: LessThan(new Date(now.getTime() + 24 * HOUR)), endsAt: MoreThan(now) }, relations: { user: true } });
    for (const b of due) {
      const left = b.startsAt.getTime() - now.getTime();
      const kind = left <= HOUR && !b.remind1Sent ? '1' : left > HOUR && !b.remind24Sent ? '24' : null;
      if (!kind) continue;
      const t = await this.therapists.findOneBy({ id: b.therapistId });
      if (!t) continue;
      const when = kind === '1' ? 'in about an hour' : 'tomorrow';
      await this.mail.send({ to: b.user.email, subject: `Reminder: your session is ${when}`, html: `<p>Hi ${b.user.name},</p><p>A reminder that your ${b.type === 'discovery' ? 'discovery call' : 'session'} with ${t.name} is ${when}: <strong>${fmtIst(b.startsAt)}</strong>.</p>${this.linkLine(b, t)}` }).catch(() => false);
      const te = await this.therapistEmail(t);
      if (te) await this.mail.send({ to: te, subject: `Reminder: a session is ${when}`, html: `<p>A session is ${when}: <strong>${fmtIst(b.startsAt)}</strong> with ${b.user.name.split(' ')[0]}.</p>` }).catch(() => false);
      await this.bookings.update(b.id, kind === '1' ? { remind1Sent: true, remind24Sent: true } : { remind24Sent: true });
    }
  }

  // ---------- therapist side ----------
  async therapistFor(user: User) {
    const t = await this.therapists.findOne({ where: { userId: user.id } });
    if (!t) throw new ForbiddenException('No therapist profile is linked to this account yet');
    return t;
  }
  /** Therapists see first name, time, type and status only. Never an email, notes or any journal data. */
  async therapistBookings(t: Therapist, scope: 'today' | 'upcoming' | 'past') {
    await this.releaseStale();
    const now = new Date();
    const today = istParts(now).date;
    const dayStart = istMoment(today, '00:00'); const dayEnd = new Date(dayStart.getTime() + 24 * HOUR);
    let rows = await this.bookings.find({ where: { therapistId: t.id }, relations: { user: true }, order: { startsAt: scope === 'past' ? 'DESC' : 'ASC' }, take: 300 });
    rows = rows.filter((b) => !(b.status === 'pending') && !(b.status === 'cancelled' && !b.paymentRef && b.amountPaise > 0));
    if (scope === 'today') rows = rows.filter((b) => b.startsAt >= dayStart && b.startsAt < dayEnd && b.status !== 'cancelled');
    if (scope === 'upcoming') rows = rows.filter((b) => b.endsAt > now && b.status === 'confirmed');
    if (scope === 'past') rows = rows.filter((b) => b.endsAt <= now || ['completed', 'cancelled'].includes(b.status));
    return rows.map((b) => ({ id: b.id, type: b.type, status: b.status, startsAt: b.startsAt, endsAt: b.endsAt, minutes: Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000), clientFirstName: (b.user?.name ?? '').split(' ')[0], paid: !!b.paymentRef, meetingLink: b.meetingLink || t.meetingLink }));
  }
  async therapistSummary(t: Therapist) {
    const today = await this.therapistBookings(t, 'today');
    const upcoming = await this.therapistBookings(t, 'upcoming');
    const weekEnd = Date.now() + 7 * 24 * HOUR;
    return { sessionsToday: today.length, discoveryThisWeek: upcoming.filter((b) => b.type === 'discovery' && b.startsAt.getTime() < weekEnd).length, next: upcoming[0]?.startsAt ?? null };
  }
  async therapistUpdateBooking(t: Therapist, id: string, patch: { meetingLink?: string | null; completed?: boolean }) {
    const b = await this.bookings.findOne({ where: { id, therapistId: t.id } });
    if (!b) throw new NotFoundException('Booking not found');
    if (patch.meetingLink !== undefined) b.meetingLink = patch.meetingLink || null;
    if (patch.completed) {
      if (b.status !== 'confirmed') throw new BadRequestException('Only confirmed sessions can be marked done');
      if (b.startsAt > new Date()) throw new BadRequestException('You can mark a session done once it has started');
      b.status = 'completed';
    }
    await this.bookings.save(b);
    return { ok: true };
  }
  async therapistCancel(t: Therapist, id: string) {
    const b = await this.bookings.findOne({ where: { id, therapistId: t.id }, relations: { user: true } });
    if (!b) throw new NotFoundException('Booking not found');
    return this.cancel(b, 'therapist');
  }

  async getAvailability(t: Therapist) {
    const rows = await this.avail.find({ where: { therapistId: t.id } });
    return Array.from({ length: 7 }, (_, weekday) => ({ weekday, times: rows.find((r) => r.weekday === weekday)?.times ?? [] }));
  }
  async setAvailability(t: Therapist, days: { weekday: number; times: string[] }[]) {
    for (const d of days) {
      const times = [...new Set(d.times)].sort();
      const ex = await this.avail.findOneBy({ therapistId: t.id, weekday: d.weekday });
      if (ex) { ex.times = times; await this.avail.save(ex); } else await this.avail.save(this.avail.create({ therapistId: t.id, weekday: d.weekday, times }));
    }
    return this.getAvailability(t);
  }
  listDaysOff(t: Therapist) { return this.daysOff.find({ where: { therapistId: t.id }, order: { date: 'ASC' } }); }
  async addDayOff(t: Therapist, date: string) {
    if (!(await this.daysOff.findOneBy({ therapistId: t.id, date }))) await this.daysOff.save(this.daysOff.create({ therapistId: t.id, date }));
    return this.listDaysOff(t);
  }
  async removeDayOff(t: Therapist, id: string) { await this.daysOff.delete({ id, therapistId: t.id }); return this.listDaysOff(t); }

  // ---------- admin ----------
  async adminList() {
    const rows = await this.bookings.find({ relations: { user: true }, order: { startsAt: 'DESC' }, take: 300 });
    const ts = new Map((await this.therapists.find()).map((t) => [t.id, t]));
    return rows.filter((b) => !(b.status === 'cancelled' && !b.paymentRef && b.amountPaise > 0)).map((b) => ({
      id: b.id, type: b.type, status: b.status, startsAt: b.startsAt, therapist: ts.get(b.therapistId)?.name ?? '—', client: b.user?.name ?? '—',
      amountPaise: b.amountPaise, refundedPaise: b.refundedPaise, paid: !!b.paymentRef,
    }));
  }
  async adminCancel(id: string, refund?: boolean) {
    const b = await this.bookings.findOne({ where: { id }, relations: { user: true } });
    if (!b) throw new NotFoundException('Booking not found');
    return this.cancel(b, 'admin', refund);
  }
  /** Simple payout report: what each therapist earned from completed paid sessions in a month (IST), so you can pay them yourself. */
  async payouts(month: string) {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException('Month must look like 2026-10');
    const start = istMoment(`${month}-01`, '00:00');
    const [y, m] = month.split('-').map(Number);
    const end = istMoment(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, '00:00');
    const rows = await this.bookings.find({ where: { startsAt: MoreThan(new Date(start.getTime() - 1)), status: In(['completed', 'confirmed']) } });
    const inMonth = rows.filter((b) => b.startsAt < end && b.type === 'session' && b.paymentRef);
    const ts = new Map((await this.therapists.find()).map((t) => [t.id, t]));
    const agg = new Map<string, { therapistId: string; therapist: string; completed: number; completedPaise: number; upcoming: number; upcomingPaise: number }>();
    for (const b of inMonth) {
      const a = agg.get(b.therapistId) ?? { therapistId: b.therapistId, therapist: ts.get(b.therapistId)?.name ?? '—', completed: 0, completedPaise: 0, upcoming: 0, upcomingPaise: 0 };
      if (b.status === 'completed') { a.completed++; a.completedPaise += b.amountPaise; } else { a.upcoming++; a.upcomingPaise += b.amountPaise; }
      agg.set(b.therapistId, a);
    }
    return { month, rows: [...agg.values()] };
  }
}
