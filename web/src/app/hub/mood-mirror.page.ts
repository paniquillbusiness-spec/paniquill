import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { HubApi, apiMessage } from './hub-api';
import { HubHero, HubNext } from './hub-frame';

interface Mood { id: string; createdAt: string; mood: string; intensity: number; note: string }

/** Colours for each mood, from the Figma Mood Mirror frame. */
const MOOD_COLOURS: Record<string, string> = {
  calm: '#d6d2b0', happy: '#f3cfa0', hopeful: '#f6e2a8', tired: '#cbd8e8', anxious: '#e6cfd8', sad: '#b9cbe2', angry: '#eab5a3', overwhelmed: '#dcc7ea',
};

/** Mood Mirror (Figma Final Version "Mood Mirror" 2957:957). */
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, HubHero, HubNext],
  template: `
    <pq-hub-hero eyebrow="Check in" title="Name what you are feeling" text="Choose a mood, set how strong it is, and watch your week take shape." [chips]="['30 seconds', 'Private']" />

    <section class="container tool">
      <div class="card-w">
        <h2 id="feel">How are you feeling right now?</h2>
        <div class="moods" role="radiogroup" aria-labelledby="feel">
          @for (m of moods(); track m) {
            <button type="button" role="radio" class="mood" [class.on]="mood() === m" [attr.aria-checked]="mood() === m" (click)="mood.set(m)">
              <span class="dot" [style.background]="colour(m)" aria-hidden="true"></span><span class="cap">{{ m }}</span>
            </button>
          }
        </div>
        <h3 id="strong">How strong is it?</h3>
        <div class="levels" role="radiogroup" aria-labelledby="strong">
          @for (i of [1,2,3,4,5]; track i) { <button type="button" role="radio" class="lvl" [class.on]="intensity() === i" [attr.aria-checked]="intensity() === i" (click)="intensity.set(i)">{{ i }}</button> }
          <span class="scale">1 = mild · 5 = intense</span>
        </div>
        <label class="sr-only" for="mnote">A line about your day (optional)</label>
        <input id="mnote" class="note" [(ngModel)]="note" name="note" maxlength="500" placeholder="Add a line about your day (optional)">
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        <button class="btn save" type="button" (click)="save()" [disabled]="!mood() || !intensity() || busy()" [class.is-loading]="busy()">Save check-in</button>
        @if (saved()) { <p class="ok" role="status">Saved. Thank you for checking in.</p> }
      </div>

      <div class="week">
        <h2>Your last 7 days</h2>
        @if (!week().length) { <p class="empty">No check-ins yet. Your week will take shape here.</p> }
        @else {
          <div class="bars" role="img" [attr.aria-label]="chartLabel()">
            @for (d of days(); track d.key) {
              <div class="col"><span class="b" [class.today]="d.today" [class.none]="!d.v" [style.height.%]="d.v ? d.v * 20 : 6" [style.background]="d.today || !d.v ? null : colour(d.mood)"></span><small>{{ d.label }}</small></div>
            }
          </div>
          @if (summary()) { <p class="sum">{{ summary() }}</p> }
        }
        @if (suggestion(); as s) {
          <div class="sugg">
            <p class="eyebrow-s">Based on today's mood</p>
            <h3>{{ s.prompt }}</h3>
            <a routerLink="/hub/reflection-prompts" [queryParams]="{ category: s.category }" class="btn btn--ghost">Open Reflection Prompts</a>
          </div>
        }
      </div>
    </section>

    <pq-hub-next current="mood" />
  `,
  styles: [`
    .tool { padding-block: clamp(36px, 4.4vw, 63px) 0; display: grid; gap: clamp(40px, 4.4vw, 63px); }
    .card-w { background: #fff; border: 1px solid var(--rose); border-radius: 20px; box-shadow: 0 6px 20px rgba(0,0,0,.06); padding: clamp(22px, 2.6vw, 38px) clamp(20px, 3.4vw, 48px); display: grid; gap: 14px; }
    .card-w h2 { margin: 0 0 8px; font-size: 1.5rem; } h3 { margin: 6px 0 0; font: 600 1rem var(--font-body); color: var(--navy); }
    .moods { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 12px; }
    .mood { all: unset; cursor: pointer; display: grid; justify-items: center; gap: 8px; font-size: .8rem; color: var(--navy); border-radius: 12px; padding: 4px 0; }
    .mood .dot { width: clamp(52px, 5.2vw, 75px); aspect-ratio: 1; border-radius: 50%; border: 2px solid transparent; transition: transform .15s; }
    .mood:hover .dot { transform: scale(1.06); }
    .mood.on .dot { border-color: var(--navy); box-shadow: 0 0 0 3px #fff inset; }
    .mood:focus-visible { outline: 3px solid #2f6fd0; }
    .levels { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .lvl { all: unset; cursor: pointer; width: 44px; height: 44px; border-radius: 50%; background: var(--peach); display: grid; place-items: center; font-size: .9rem; color: var(--navy); }
    .lvl.on { background: var(--navy); color: #fff; } .lvl:focus-visible { outline: 3px solid #2f6fd0; }
    .scale { font-size: .75rem; color: var(--navy); }
    .note { border: 1px solid var(--rose); background: #fff; border-radius: 12px; min-height: 64px; padding: 0 18px; font-size: .9rem; margin-top: 8px; }
    .save { justify-self: start; } .ok { margin: 0; color: var(--ok); font-size: .9rem; }
    .week { background: var(--peach); border-radius: 20px; padding: clamp(22px, 2.6vw, 38px) clamp(20px, 3.4vw, 48px); display: grid; gap: 14px; }
    .week h2 { margin: 0; font-size: 1.5rem; }
    .bars { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; height: 180px; }
    .col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 6px; }
    .b { width: 100%; max-width: 56px; border-radius: 10px; background: #f3cfa0; transition: height .3s; }
    .b.today { background: var(--navy); } .b.none { background: rgba(0,51,102,.08); }
    .col small { font-size: .75rem; color: var(--navy); }
    .sum { margin: 0; font-style: italic; color: var(--navy); }
    .empty { margin: 0; color: var(--muted); }
    .sugg { background: #fff; border-radius: 16px; padding: 18px 22px; display: grid; gap: 8px; justify-items: start; }
    .sugg h3 { font: 700 1.25rem var(--font-head); margin: 0; }
    .eyebrow-s { margin: 0; font-weight: 500; font-size: .7rem; text-transform: uppercase; color: var(--navy); }
    @media (max-width: 860px) { .moods { grid-template-columns: repeat(4, minmax(0, 1fr)); } .mood { font-size: .7rem; } .mood span:last-child { max-width: 100%; overflow-wrap: anywhere; text-align: center; } }
  `],
})
export class MoodMirrorPage {
  private readonly api = inject(HubApi);
  readonly moods = signal<string[]>([]); readonly mood = signal(''); readonly intensity = signal(0); readonly week = signal<Mood[]>([]);
  readonly busy = signal(false); readonly error = signal(''); readonly saved = signal(false);
  readonly suggestion = signal<{ category: string; prompt: string } | null>(null);
  note = '';

  /** One bar per day: the strongest check-in of that day. */
  readonly days = computed(() => {
    const out: { key: string; label: string; v: number; mood: string; today: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const same = this.week().filter((m) => new Date(m.createdAt).toDateString() === d.toDateString());
      const top = same.sort((a, b) => b.intensity - a.intensity)[0];
      out.push({ key: d.toDateString(), label: d.toLocaleDateString('en-IN', { weekday: 'short' }), v: top?.intensity ?? 0, mood: top?.mood ?? '', today: i === 0 && !!top });
    }
    return out;
  });
  readonly summary = computed(() => {
    const logged = this.days().filter((d) => d.v);
    if (!logged.length) return '';
    const counts = new Map<string, number>();
    for (const d of logged) counts.set(d.mood, (counts.get(d.mood) ?? 0) + 1);
    const [mood, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return `You felt ${mood} on ${n} of 7 days.`;
  });

  constructor() { this.api.get<string[]>('mood/moods').subscribe((m) => this.moods.set(m)); this.loadWeek(); }
  colour(m: string) { return MOOD_COLOURS[m] ?? '#e9cfc4'; }
  chartLabel() { return 'Your last 7 days: ' + this.days().map((d) => `${d.label} ${d.v ? d.mood + ' ' + d.v : 'no check-in'}`).join(', '); }
  loadWeek() { this.api.get<Mood[]>('mood/week').subscribe((w) => this.week.set(w)); }
  save() {
    this.busy.set(true); this.error.set(''); this.saved.set(false);
    this.api.post<{ suggestion: { category: string; prompt: string } }>('mood', { mood: this.mood(), intensity: this.intensity(), note: this.note }).subscribe({
      next: (r) => { this.busy.set(false); this.saved.set(true); this.suggestion.set(r.suggestion); this.note = ''; this.mood.set(''); this.intensity.set(0); this.loadWeek(); },
      error: (e: HttpErrorResponse) => { this.busy.set(false); this.error.set(apiMessage(e)); },
    });
  }
}
