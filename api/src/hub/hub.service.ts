import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac } from 'crypto';
import { MoreThan, Repository } from 'typeorm';
import { CryptoService } from '../common/crypto.service';
import { MailService } from '../mail/mail.service';
import { User } from '../users/user.entity';
import { BAND_TEXT, Band, GAD7_QUESTIONS, MOODS, MOOD_TO_CATEGORY, PROMPTS, PROMPT_CATEGORIES, gad7Band } from './hub.content';
import { HubPrompt, MoodEntry, MeterResult, PromptEntry, Reminder } from './hub.entities';

@Injectable()
export class HubService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Hub');
  private timer?: NodeJS.Timeout;
  constructor(
    @InjectRepository(MeterResult) private readonly meter: Repository<MeterResult>,
    @InjectRepository(PromptEntry) private readonly prompts: Repository<PromptEntry>,
    @InjectRepository(MoodEntry) private readonly moods: Repository<MoodEntry>,
    @InjectRepository(Reminder) private readonly reminders: Repository<Reminder>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(HubPrompt) readonly hubPrompts: Repository<HubPrompt>,
    private readonly crypto: CryptoService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  // ---------- Anxiety Meter (GAD-7). The score is plain arithmetic. ----------
  async submitMeter(user: User, answers: number[]) {
    if (!Array.isArray(answers) || answers.length !== GAD7_QUESTIONS.length || answers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) {
      throw new BadRequestException('Please answer all 7 questions');
    }
    const score = answers.reduce((a, b) => a + b, 0);
    const band = gad7Band(score);
    await this.meter.save(this.meter.create({ user, enc: this.crypto.encrypt({ answers, score, band }) }));
    return { score, band, max: 21, explanation: BAND_TEXT[band], suggestTherapy: band === 'moderate' || band === 'severe', disclaimer: 'This is a self-check, not a diagnosis.' };
  }
  async meterHistory(user: User) {
    const rows = await this.meter.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 20 });
    return rows.map((r) => { const d = this.crypto.decrypt<{ score: number; band: Band }>(r.enc); return { id: r.id, createdAt: r.createdAt, score: d.score, band: d.band }; });
  }
  async deleteMeter(user: User, id: string) {
    const r = await this.meter.delete({ id, user: { id: user.id } });
    if (!r.affected) throw new NotFoundException('Result not found');
    return { ok: true };
  }

  // ---------- Reflection prompts ----------
  // Approved prompts per category, kept in memory and refreshed whenever an admin changes one.
  private approved = new Map<string, string[]>();
  async refreshPrompts() {
    const rows = await this.hubPrompts.find({ where: { status: 'approved' }, order: { sortOrder: 'ASC', createdAt: 'ASC' } });
    const m = new Map<string, string[]>();
    for (const r of rows) m.set(r.category, [...(m.get(r.category) ?? []), r.text]);
    this.approved = m;
  }
  /** First run only: the drafted prompts go into the database as DRAFTS (never shown until approved). */
  private async seedDrafts() {
    if (await this.hubPrompts.count()) return;
    let i = 0;
    for (const [category, list] of Object.entries(PROMPTS)) for (const text of list) await this.hubPrompts.save(this.hubPrompts.create({ category, text, status: 'draft', sortOrder: i++ }));
  }
  /** Same prompt for everyone on a given day; null when no prompt in that category has been approved yet. */
  private pick(category: string, offset = 0): string | null {
    const list = this.approved.get(category) ?? [];
    if (!list.length) return null;
    const day = Math.floor(Date.now() / 86_400_000);
    return list[(day + offset) % list.length];
  }
  categories() { return PROMPT_CATEGORIES.filter((c) => (this.approved.get(c) ?? []).length); }
  today(category: string, offset: number) {
    const cats = this.categories();
    const cat = cats.includes(category as any) ? category : (cats[0] ?? category);
    return { category: cat, prompt: this.pick(cat, Math.max(0, Math.min(50, offset))) };
  }
  async saveEntry(user: User, category: string, prompt: string, text: string) {
    const e = await this.prompts.save(this.prompts.create({ user, enc: this.crypto.encrypt({ category, prompt, text }) }));
    return { id: e.id, createdAt: e.createdAt };
  }
  async listEntries(user: User) {
    const rows = await this.prompts.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((r) => ({ id: r.id, createdAt: r.createdAt, ...this.crypto.decrypt<{ category: string; prompt: string; text: string }>(r.enc) }));
  }
  async deleteEntry(user: User, id: string) {
    const r = await this.prompts.delete({ id, user: { id: user.id } });
    if (!r.affected) throw new NotFoundException('Entry not found');
    return { ok: true };
  }

  // ---------- Mood Mirror ----------
  async saveMood(user: User, mood: string, intensity: number, note: string) {
    if (!(MOODS as readonly string[]).includes(mood)) throw new BadRequestException('Unknown mood');
    if (!Number.isInteger(intensity) || intensity < 1 || intensity > 5) throw new BadRequestException('Intensity must be 1 to 5');
    await this.moods.save(this.moods.create({ user, enc: this.crypto.encrypt({ mood, intensity, note: (note ?? '').slice(0, 500) }) }));
    const category = MOOD_TO_CATEGORY[mood] ?? 'Mindfulness';
    const prompt = this.pick(category);
    return { ok: true, suggestion: prompt ? { category, prompt } : null };
  }
  async moodWeek(user: User) {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const rows = await this.moods.find({ where: { user: { id: user.id }, createdAt: MoreThan(since) }, order: { createdAt: 'ASC' } });
    return rows.map((r) => ({ id: r.id, createdAt: r.createdAt, ...this.crypto.decrypt<{ mood: string; intensity: number; note: string }>(r.enc) }));
  }

  // ---------- Reminders ----------
  async getReminder(user: User) {
    const r = await this.reminders.findOne({ where: { user: { id: user.id } } });
    return { enabled: r?.enabled ?? false, time: r?.time ?? '20:00', timezone: r?.timezone ?? 'Asia/Kolkata' };
  }
  async setReminder(user: User, enabled: boolean, time: string, timezone: string) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new BadRequestException('Time must look like 20:30');
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { throw new BadRequestException('Unknown time zone'); }
    let r = await this.reminders.findOne({ where: { user: { id: user.id } } });
    if (!r) r = this.reminders.create({ user, lastSentOn: null });
    Object.assign(r, { enabled, time, timezone });
    await this.reminders.save(r);
    return this.getReminder(user);
  }
  unsubToken(userId: string) { return createHmac('sha256', this.config.get<string>('JWT_SECRET') ?? 'dev').update(`reminder:${userId}`).digest('hex').slice(0, 32); }
  async unsubscribe(userId: string, token: string) {
    if (token !== this.unsubToken(userId)) return false;
    await this.reminders.update({ user: { id: userId } }, { enabled: false });
    return true;
  }

  onModuleInit() { this.seedDrafts().then(() => this.refreshPrompts()).catch((e) => this.log.error(e.message)); this.timer = setInterval(() => this.sendDue().catch((e) => this.log.error(e.message)), 60_000); }
  onModuleDestroy() { clearInterval(this.timer); }

  /** Runs every minute: emails people whose chosen time has arrived (once per day). The email never contains anything private. */
  async sendDue() {
    const due = await this.reminders.find({ where: { enabled: true }, relations: { user: true } });
    for (const r of due) {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: r.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
      const day = `${get('year')}-${get('month')}-${get('day')}`;
      const now = `${get('hour')}:${get('minute')}`;
      if (r.lastSentOn === day || now < r.time) continue;
      await this.reminders.update(r.id, { lastSentOn: day });
      const api = this.config.get<string>('API_PUBLIC_URL') ?? 'http://localhost:3000';
      const site = this.config.get<string>('PUBLIC_URL') ?? 'http://localhost:4200';
      const off = `${api}/api/hub/reminder/unsubscribe?u=${r.user.id}&t=${this.unsubToken(r.user.id)}`;
      await this.mail.send({
        to: r.user.email,
        subject: 'A gentle moment for yourself',
        html: `<p>Hi ${r.user.name},</p><p>This is your reminder to take a few quiet minutes for your journal today.</p><p><a href="${site}/hub">Open Journal Hub</a></p><p style="font-size:12px;color:#666"><a href="${off}">Turn off these reminders</a></p>`,
        text: `Hi ${r.user.name}, a gentle reminder to take a few quiet minutes for your journal today: ${site}/hub . Turn off reminders: ${off}`,
      });
    }
  }
}
