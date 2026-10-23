import { Component, OnDestroy, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { HubApi, apiMessage } from './hub-api';

interface Entry { id: string; createdAt: string; category: string; prompt: string; text: string }

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        <a routerLink="/hub" class="back small">← Journal Hub</a>
        <h1>Reflection Prompts</h1>
        <div class="row" role="group" aria-label="Prompt category">
          @for (c of cats(); track c) { <button type="button" class="chip" [class.active]="c === cat()" (click)="setCat(c)">{{ c }}</button> }
        </div>
        <div class="card card--white stack">
          <p class="eyebrow m0">Today's prompt</p>
          <h2 class="m0 pr">{{ prompt() }}</h2>
          <button class="btn btn--ghost btn--sm" type="button" style="justify-self:start" (click)="another()">New prompt</button>
        </div>
        <div class="card card--white stack">
          <label class="field"><span>Your private writing</span><textarea [(ngModel)]="text" name="text" rows="8" maxlength="8000" placeholder="Write freely. Only you can read this."></textarea></label>
          <div class="row">
            <span class="timer" aria-live="off">{{ clock() }}</span>
            <button class="btn btn--ghost btn--sm" type="button" (click)="toggleTimer()">{{ running() ? 'Pause' : 'Start timer' }}</button>
            <button class="btn btn--ghost btn--sm" type="button" (click)="resetTimer()">Reset</button>
          </div>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          @if (saved()) { <p class="success" role="status">Saved to your account.</p> }
          <div class="row">
            <button class="btn" type="button" (click)="save()" [disabled]="!text.trim() || busy()" [class.is-loading]="busy()">Save</button>
            <button class="btn btn--ghost" type="button" (click)="image()" [disabled]="!text.trim()">Save as image</button>
          </div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container container--narrow stack">
        <h2>Your saved reflections</h2>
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
  `,
  styles: [`.m0 { margin: 0; } .small { font-size: .9rem; } .pr { font-size: 1.5rem; } .timer { font: 700 1.6rem var(--font-head); min-width: 80px; } .txt { white-space: pre-wrap; overflow-wrap: anywhere; }`],
})
export class ReflectionPromptsPage implements OnDestroy {
  private readonly api = inject(HubApi);
  readonly cats = signal<string[]>([]); readonly cat = signal('Mindfulness'); readonly prompt = signal(''); readonly entries = signal<Entry[]>([]);
  readonly busy = signal(false); readonly saved = signal(false); readonly error = signal('');
  readonly secs = signal(0); readonly running = signal(false);
  text = ''; private n = 0; private tick?: ReturnType<typeof setInterval>;

  constructor() { this.load(); this.loadEntries(); }
  clock() { const s = this.secs(); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  load() { this.api.get<{ categories: string[]; category: string; prompt: string }>('prompts/today', { category: this.cat(), n: String(this.n) }).subscribe((r) => { this.cats.set(r.categories); this.prompt.set(r.prompt); }); }
  loadEntries() { this.api.get<Entry[]>('prompts/entries').subscribe((e) => this.entries.set(e)); }
  setCat(c: string) { this.cat.set(c); this.n = 0; this.load(); }
  another() { this.n++; this.load(); }
  toggleTimer() { if (this.running()) { clearInterval(this.tick); this.running.set(false); } else { this.running.set(true); this.tick = setInterval(() => this.secs.update((s) => s + 1), 1000); } }
  resetTimer() { clearInterval(this.tick); this.running.set(false); this.secs.set(0); }
  ngOnDestroy() { clearInterval(this.tick); }
  save() {
    this.busy.set(true); this.error.set(''); this.saved.set(false);
    this.api.post('prompts/entries', { category: this.cat(), prompt: this.prompt(), text: this.text }).subscribe({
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
