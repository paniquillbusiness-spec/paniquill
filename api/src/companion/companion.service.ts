import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { CryptoService } from '../common/crypto.service';
import { MoodEntry, PromptEntry } from '../hub/hub.entities';
import { User } from '../users/user.entity';
import { FALLBACK_REPLY, SAFETY_REPLY, SYSTEM_PROMPT, keywordCrisis } from './companion.content';
import { ChatMessage, MemoryItem, MonthlyUsage, SafetyEvent } from './companion.entities';

export interface ChatReply { reply: string; emotion: string; safety: boolean; limit?: 'daily' | 'monthly' }
type Turn = { role: 'user' | 'assistant'; content: string };

@Injectable()
export class CompanionService {
  private readonly log = new Logger('Companion');
  constructor(
    @InjectRepository(ChatMessage) private readonly msgs: Repository<ChatMessage>,
    @InjectRepository(MemoryItem) private readonly memory: Repository<MemoryItem>,
    @InjectRepository(SafetyEvent) private readonly safety: Repository<SafetyEvent>,
    @InjectRepository(MonthlyUsage) private readonly usage: Repository<MonthlyUsage>,
    @InjectRepository(MoodEntry) private readonly moods: Repository<MoodEntry>,
    @InjectRepository(PromptEntry) private readonly prompts: Repository<PromptEntry>,
    private readonly crypto: CryptoService,
    private readonly config: ConfigService,
  ) {}

  private get dailyCap() { return Number(this.config.get('COMPANION_DAILY_MESSAGES') ?? 30); }
  private get monthlyTokenCap() { return Number(this.config.get('COMPANION_MONTHLY_TOKEN_CAP') ?? 2_000_000); }
  get available() { return !!this.config.get<string>('ANTHROPIC_API_KEY'); }

  /** Calls the Claude API. Only ever runs on the server, the key never reaches the browser. */
  protected async callModel(system: string, turns: Turn[]): Promise<{ text: string; tokens: number }> {
    const key = this.config.get<string>('ANTHROPIC_API_KEY');
    if (!key) throw new Error('ANTHROPIC_API_KEY not set');
    const res = await fetch(this.config.get<string>('ANTHROPIC_API_URL') ?? 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.config.get('COMPANION_MODEL') ?? 'claude-haiku-4-5-20251001', max_tokens: 400, system, messages: turns }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}`);
    const j = (await res.json()) as { content: { type: string; text?: string }[]; usage?: { input_tokens: number; output_tokens: number } };
    return { text: j.content.filter((c) => c.type === 'text').map((c) => c.text).join(''), tokens: (j.usage?.input_tokens ?? 0) + (j.usage?.output_tokens ?? 0) };
  }

  private month() { return new Date().toISOString().slice(0, 7); }
  private async addTokens(n: number) {
    const m = this.month();
    await this.usage.query('INSERT INTO companion_usage (id, month, tokens) VALUES (gen_random_uuid(), $1, $2) ON CONFLICT (month) DO UPDATE SET tokens = companion_usage.tokens + EXCLUDED.tokens', [m, Math.round(n)]);
  }
  private async monthTokens() { return (await this.usage.findOne({ where: { month: this.month() } }))?.tokens ?? 0; }

  async history(user: User) {
    const rows = await this.msgs.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 40 });
    return rows.reverse().map((r) => ({ id: r.id, role: r.role, createdAt: r.createdAt, ...this.crypto.decrypt<{ text: string; emotion?: string }>(r.enc) }));
  }

  private async store(user: User, role: 'user' | 'assistant', text: string, emotion?: string) {
    await this.msgs.save(this.msgs.create({ user, role, enc: this.crypto.encrypt({ text, emotion }) }));
  }

  /** Recent mood check-ins, prompt answers and chat summaries, only what is recent and relevant. */
  private async context(user: User): Promise<string> {
    const [moods, prompts, mem] = await Promise.all([
      this.moods.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 5 }),
      this.prompts.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 2 }),
      this.memory.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' }, take: 3 }),
    ]);
    const lines: string[] = [];
    for (const m of moods) { const d = this.crypto.decrypt<{ mood: string; intensity: number }>(m.enc); lines.push(`Mood check-in ${m.createdAt.toISOString().slice(0, 10)}: ${d.mood}, intensity ${d.intensity}/5`); }
    for (const p of prompts) { const d = this.crypto.decrypt<{ category: string; text: string }>(p.enc); lines.push(`Journal reflection (${d.category}): ${d.text.slice(0, 200)}`); }
    for (const s of mem) lines.push(`Earlier conversation: ${this.crypto.decrypt<{ text: string }>(s.enc).text}`);
    return lines.length ? `\n\nPrivate context about ${user.name.split(' ')[0]} (use gently and only when relevant, never list it back):\n- ${lines.join('\n- ')}` : '';
  }

  async chat(user: User, text: string): Promise<ChatReply> {
    // 1. Safety first: keyword layer runs before any AI is called.
    if (keywordCrisis(text)) return this.safetyReply(user, 'keyword');

    // 2. Limits
    const since = new Date(); since.setHours(0, 0, 0, 0);
    const today = await this.msgs.count({ where: { user: { id: user.id }, role: 'user', createdAt: MoreThan(since) } });
    if (today >= this.dailyCap) return { reply: 'You have reached today\'s chat limit. Your companion will be here again tomorrow. In the meantime, your journal is always open for you.', emotion: 'neutral', safety: false, limit: 'daily' };
    if ((await this.monthTokens()) >= this.monthlyTokenCap) return { reply: 'The companion is resting for now. Please try again later. You can still use your journal and the Hub tools.', emotion: 'neutral', safety: false, limit: 'monthly' };

    // 3. Model
    const recent = (await this.history(user)).slice(-12);
    const turns: Turn[] = [...recent.map((r) => ({ role: r.role, content: r.text })), { role: 'user' as const, content: text }];
    while (turns.length && turns[0].role !== 'user') turns.shift();
    await this.store(user, 'user', text);
    try {
      const out = await this.callModel(SYSTEM_PROMPT + (await this.context(user)), turns);
      await this.addTokens(out.tokens);
      const parsed = this.parse(out.text);
      if (parsed.crisis) return this.safetyReply(user, 'model');
      await this.store(user, 'assistant', parsed.reply, parsed.emotion);
      return { reply: parsed.reply, emotion: parsed.emotion, safety: false };
    } catch (e) {
      this.log.error(`Model call failed: ${(e as Error).message}`);
      return { reply: FALLBACK_REPLY, emotion: 'neutral', safety: false };
    }
  }

  parse(raw: string): { reply: string; emotion: string; crisis: boolean } {
    try {
      const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      return { reply: String(j.reply ?? '').slice(0, 1200) || FALLBACK_REPLY, emotion: String(j.emotion ?? 'neutral').toLowerCase().slice(0, 20), crisis: j.crisis === true };
    } catch {
      return { reply: raw.trim().slice(0, 1200) || FALLBACK_REPLY, emotion: 'neutral', crisis: false };
    }
  }

  /** Stops the normal flow. We log THAT it happened (no message text), and answer with care. */
  private async safetyReply(user: User, source: 'keyword' | 'model'): Promise<ChatReply> {
    await this.safety.save(this.safety.create({ user, source }));
    await this.store(user, 'assistant', SAFETY_REPLY, 'safety');
    return { reply: SAFETY_REPLY, emotion: 'safety', safety: true };
  }

  /** Called when someone starts a new conversation: shrink the old one into a short private memory. */
  async endConversation(user: User) {
    const h = await this.history(user);
    if (h.length < 4 || !this.available || h.some((m) => m.emotion === 'safety')) return { ok: true };
    try {
      const transcript = h.slice(-16).map((m) => `${m.role === 'user' ? 'Person' : 'Companion'}: ${m.text}`).join('\n');
      const out = await this.callModel('Summarise this support conversation in ONE short sentence (max 30 words) noting the main worry and anything helpful. No names. Reply with the sentence only.', [{ role: 'user', content: transcript }]);
      await this.addTokens(out.tokens);
      await this.memory.save(this.memory.create({ user, kind: 'chat_summary', enc: this.crypto.encrypt({ text: out.text.trim().slice(0, 300) }) }));
    } catch (e) { this.log.error(`Summary failed: ${(e as Error).message}`); }
    await this.msgs.delete({ user: { id: user.id } });
    return { ok: true };
  }

  async listMemory(user: User) {
    const rows = await this.memory.find({ where: { user: { id: user.id } }, order: { createdAt: 'DESC' } });
    return rows.map((r) => ({ id: r.id, kind: r.kind, createdAt: r.createdAt, text: this.crypto.decrypt<{ text: string }>(r.enc).text }));
  }
  async deleteMemory(user: User, id?: string) {
    if (id) await this.memory.delete({ id, user: { id: user.id } }); else { await this.memory.delete({ user: { id: user.id } }); await this.msgs.delete({ user: { id: user.id } }); }
    return { ok: true };
  }
  safetyCount() { return this.safety.count(); }
}
