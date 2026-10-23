import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { HubApi, apiMessage } from './hub-api';
import { HubHero, HubNext } from './hub-frame';

interface Entry { id: string; createdAt: string; category: string; prompt: string; text: string }

@Component({
  standalone: true,
  imports: [FormsModule, HubHero, HubNext],
  template: `
    <pq-hub-hero eyebrow="Daily habit" title="One question a day" text="Pick a category, get a gentle prompt, and write for five minutes. Your words are saved privately to your account." [chips]="['5 minutes', 'Private']" />

    <section class="container tool">
      <div class="cats" role="group" aria-label="Prompt category">
        @for (c of cats(); track c) { <button type="button" class="cat" [class.on]="c === cat()" [attr.aria-pressed]="c === cat()" (click)="setCat(c)">{{ c }}</button> }
      </div>
      @if (loadedPrompt() && !prompt()) {
        <div class="prompt-card"><p class="eyebrow-s">Today's prompt</p><h2>New prompts are being prepared</h2><p class="m0">Our reflection prompts are being reviewed before they go live. You can still write freely below and save it.</p></div>
      } @else {
      <div class="prompt-card" aria-live="polite">
        <p class="eyebrow-s">Today's prompt</p>
        <h2>{{ prompt() }}</h2>
        <div class="row"><button class="btn btn--light" type="button" (click)="another()">New prompt</button><button class="btn btn--light" type="button" (click)="image()">Save as image</button></div>
      </div>
      }
      <div class="write">
        <label for="ptext">Your space to write</label>
        <textarea id="ptext" [(ngModel)]="text" name="text" rows="6" maxlength="8000" placeholder="Write for 5 minutes. No one else will see this."></textarea>
        <div class="row">
          <span class="timer" [class.done]="secs() === 0 && started()" aria-live="off">{{ clock() }}</span>
          <button class="btn" type="button" (click)="toggleTimer()">{{ running() ? 'Pause' : started() ? 'Keep writing' : 'Start writing' }}</button>
          <button class="btn btn--ghost" type="button" (click)="clear()">Clear</button>
          <button class="btn" type="button" (click)="save()" [disabled]="!text.trim() || busy()" [class.is-loading]="busy()">Save</button>
        </div>
        @if (secs() === 0 && started()) { <p class="success" role="status">Five minutes done. Take a breath. You can keep writing if you like.</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (saved()) { <p class="success" role="status">Saved to your account.</p> }
      </div>

      @if (more().length) {
        <h2 class="sec-h">More prompts to try</h2>
        <div class="more">
          @for (m of more(); track m.prompt) {
            <button type="button" class="more-card" (click)="use(m)"><span class="pill">{{ m.category }}</span><span>{{ m.prompt }}</span></button>
          }
        </div>
      }
    </section>
    <section class="container saved">
      <div class="stack">
        <h2 class="sec-h">Your saved reflections</h2>
        @if (!entries().length) { <p class="muted">Nothing saved yet.</p> }
        @for (e of entries(); track e.id) {
          <article class="card card--white stack">
            <p class="muted small m0">{{ e.createdAt.slice(0, 10) }} · {{ e.category }}</p>
            <p class="m0"><strong>{{ e.prompt }}</strong></p>
            <p class="m0 txt">{{ e.text }}</p>
            <button class="link-btn" type="button" style="justify-self:start" (click)="remove(e)">Delete</button>
          </article>
        }
      </div>
    </section>
    <pq-hub-next current="prompts" />
  `,
  styles: [`
    .m0 { margin: 0; } .small { font-size: .9rem; } .txt { white-space: pre-wrap; overflow-wrap: anywhere; }
    .tool { padding-block: clamp(32px, 3.5vw, 50px) 0; display: grid; gap: 22px; }
    .cats { display: flex; gap: 10px; flex-wrap: wrap; }
    .cat { all: unset; cursor: pointer; border: 1.5px solid var(--navy); border-radius: 999px; padding: 0 16px; min-height: 44px; display: inline-flex; align-items: center; font-size: .85rem; color: var(--navy); }
    .cat.on { background: var(--navy); color: #fff; } .cat:focus-visible { outline: 3px solid #2f6fd0; }
    .prompt-card { background: var(--navy); color: #fff; border-radius: 20px; padding: clamp(24px, 2.6vw, 38px) clamp(20px, 3.4vw, 48px); display: grid; gap: 14px; }
    .prompt-card h2 { color: #fff; margin: 0; font-size: clamp(1.5rem, 2.2vw, 2rem); line-height: 1.35; }
    .eyebrow-s { margin: 0; font-weight: 500; font-size: .7rem; text-transform: uppercase; }
    .write { background: var(--peach); border-radius: 20px; padding: clamp(22px, 2.6vw, 34px) clamp(20px, 2.6vw, 36px); display: grid; gap: 14px; }
    .write label { font-weight: 500; color: var(--navy); }
    .write textarea { background: #fff; border: 0; border-radius: 12px; min-height: 180px; }
    .timer { border: 1.5px solid var(--navy); border-radius: 999px; padding: 0 16px; min-height: 44px; display: inline-flex; align-items: center; font-weight: 500; font-variant-numeric: tabular-nums; }
    .timer.done { background: var(--sage); }
    .sec-h { margin: 28px 0 4px; font-size: clamp(1.6rem, 2.2vw, 2rem); }
    .more { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; }
    .more-card { all: unset; cursor: pointer; background: var(--peach); border-radius: 12px; padding: 22px 26px; display: grid; gap: 12px; align-content: start; color: var(--navy); font-size: .95rem; transition: background .15s; }
    .more-card:hover { background: var(--rose); } .more-card:focus-visible { outline: 3px solid #2f6fd0; }
    .pill { justify-self: start; border: 1px solid var(--navy); border-radius: 999px; padding: 2px 12px; font-size: .75rem; background: #fff; }
    .saved { padding-top: 24px; }
    .saved .card--white { background: var(--peach); border: 0; box-shadow: none; }
    @media (max-width: 860px) { .more { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class ReflectionPromptsPage implements OnDestroy {
  private readonly api = inject(HubApi);
  readonly cats = signal<string[]>([]); readonly cat = signal('Mindfulness'); readonly prompt = signal(''); readonly entries = signal<Entry[]>([]);
  readonly busy = signal(false); readonly saved = signal(false); readonly error = signal('');
  readonly secs = signal(300); readonly running = signal(false); readonly started = signal(false);
  readonly loadedPrompt = signal(false);
  readonly more = signal<{ category: string; prompt: string }[]>([]);
  text = ''; private n = 0; private tick?: ReturnType<typeof setInterval>;

  constructor() {
    const c = inject(ActivatedRoute).snapshot.queryParamMap.get('category');
    if (c) this.cat.set(c);
    this.load(); this.loadEntries();
  }
  /** Two extra prompts from each category, for the "More prompts to try" cards. */
  private loadMore(cats: string[]) {
    if (this.more().length) return;
    const all: { category: string; prompt: string }[] = [];
    let left = cats.length * 2;
    for (const c of cats) for (const k of [1, 2]) {
      this.api.get<{ category: string; prompt: string }>('prompts/today', { category: c, n: String(k + 3) }).subscribe({
        next: (r) => { if (r.prompt) all.push({ category: r.category, prompt: r.prompt }); if (--left === 0) this.more.set(all.filter((x, i, a) => a.findIndex((y) => y.prompt === x.prompt) === i).slice(0, 6)); },
        error: () => { left--; },
      });
    }
  }
  use(m: { category: string; prompt: string }) { this.cat.set(m.category); this.prompt.set(m.prompt); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  clear() { this.text = ''; this.resetTimer(); this.saved.set(false); }
  clock() { const s = this.secs(); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  load() { this.api.get<{ categories: string[]; category: string; prompt: string }>('prompts/today', { category: this.cat(), n: String(this.n) }).subscribe((r) => { this.cats.set(r.categories); this.cat.set(r.category); this.prompt.set(r.prompt ?? ''); this.loadedPrompt.set(true); this.loadMore(r.categories); }); }
  loadEntries() { this.api.get<Entry[]>('prompts/entries').subscribe((e) => this.entries.set(e)); }
  setCat(c: string) { this.cat.set(c); this.n = 0; this.load(); }
  another() { this.n++; this.load(); }
  /** A gentle 5-minute countdown. */
  toggleTimer() {
    if (this.running()) { clearInterval(this.tick); this.running.set(false); return; }
    if (this.secs() === 0) this.secs.set(300);
    this.running.set(true); this.started.set(true);
    this.tick = setInterval(() => { this.secs.update((s) => Math.max(0, s - 1)); if (this.secs() === 0) { clearInterval(this.tick); this.running.set(false); } }, 1000);
  }
  resetTimer() { clearInterval(this.tick); this.running.set(false); this.started.set(false); this.secs.set(300); }
  ngOnDestroy() { clearInterval(this.tick); }
  save() {
    this.busy.set(true); this.error.set(''); this.saved.set(false);
    this.api.post('prompts/entries', { category: this.cat(), prompt: this.prompt() || 'Free writing', text: this.text }).subscribe({
      next: () => { this.busy.set(false); this.saved.set(true); this.text = ''; this.loadEntries(); },
      error: (e: HttpErrorResponse) => { this.busy.set(false); this.error.set(apiMessage(e)); },
    });
  }
  remove(e: Entry) { this.api.delete(`prompts/entries/${e.id}`).subscribe(() => this.entries.update((l) => l.filter((x) => x.id !== e.id))); }
  /** Draws the prompt and your words onto a picture, on your device only, and downloads it. */
  image() {
    const c = document.createElement('canvas'); c.width = 1080; const ctx = c.getContext('2d')!;
    const wrap = (t: string, w: number, font: string) => { ctx.font = font; const out: string[] = []; for (const para of t.split('\n')) { let line = ''; for (const word of para.split(' ')) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > w && line) { out.push(line); line = word; } else line = test; } out.push(line); } return out; };
    const p = wrap(this.prompt(), 920, '700 44px serif'), b = wrap(this.text.slice(0, 1500), 920, '32px sans-serif');
    c.height = Math.max(1080, 200 + p.length * 58 + b.length * 46 + 160);
    ctx.fillStyle = '#F8EDE4'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#003366';
    ctx.font = '700 44px serif'; let y = 130; p.forEach((l) => { ctx.fillText(l, 80, y); y += 58; });
    y += 30; ctx.font = '32px sans-serif'; b.forEach((l) => { ctx.fillText(l, 80, y); y += 46; });
    ctx.font = '700 30px serif'; ctx.fillText('PANIQUILL', 80, c.height - 70);
    const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'paniquill-reflection.png'; a.click();
  }
}
