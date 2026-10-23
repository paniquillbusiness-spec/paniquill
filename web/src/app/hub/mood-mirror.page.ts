import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { HubApi, apiMessage } from './hub-api';

interface Mood { id: string; createdAt: string; mood: string; intensity: number; note: string }

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        <a routerLink="/hub" class="back small">← Journal Hub</a>
        <h1>Mood Mirror</h1>
        <div class="card card--white stack">
          <fieldset class="stack"><legend class="lg">How are you feeling?</legend>
            <div class="row">@for (m of moods(); track m) { <button type="button" class="chip" [class.active]="mood() === m" (click)="mood.set(m)" [attr.aria-pressed]="mood() === m">{{ m }}</button> }</div></fieldset>
          <fieldset class="stack"><legend class="lg">How strong is it? (1 = a little, 5 = very)</legend>
            <div class="row">@for (i of [1,2,3,4,5]; track i) { <button type="button" class="chip num" [class.active]="intensity() === i" (click)="intensity.set(i)" [attr.aria-pressed]="intensity() === i">{{ i }}</button> }</div></fieldset>
          <label class="field"><span>A note (optional)</span><textarea [(ngModel)]="note" name="note" rows="3" maxlength="500"></textarea></label>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="btn" type="button" style="justify-self:start" (click)="save()" [disabled]="!mood() || !intensity() || busy()" [class.is-loading]="busy()">Save check-in</button>
        </div>
        @if (suggestion(); as s) {
          <div class="notice" role="status"><strong>Thanks for checking in.</strong> A prompt that might help: <em>{{ s.prompt }}</em> <a routerLink="/hub/reflection-prompts">Write about it</a></div>
        }
      </div>
    </section>
    <section class="section">
      <div class="container container--narrow stack">
        <h2>Your last 7 days</h2>
        @if (!week().length) { <p class="muted">No check-ins yet. Your week will take shape here.</p> }
        @else {
          <svg class="chart" viewBox="0 0 700 220" role="img" [attr.aria-label]="'Mood intensity for the last 7 days, ' + week().length + ' check-ins'">
            @for (y of [1,2,3,4,5]; track y) { <line x1="40" x2="690" [attr.y1]="200 - y * 36" [attr.y2]="200 - y * 36" stroke="#e9cfc4"/><text x="28" [attr.y]="204 - y * 36" font-size="12" text-anchor="end" fill="#606060">{{ y }}</text> }
            @for (p of points(); track p.id) { <circle [attr.cx]="p.x" [attr.cy]="p.y" r="8" fill="#003366"/><text [attr.x]="p.x" y="216" font-size="11" text-anchor="middle" fill="#606060">{{ p.label }}</text> }
          </svg>
          <ul class="list">@for (m of week().slice().reverse(); track m.id) { <li><strong class="cap">{{ m.mood }}</strong> · intensity {{ m.intensity }} <span class="muted small">{{ m.createdAt.slice(0, 10) }}</span>@if (m.note) { <br><span class="small">{{ m.note }}</span> }</li> }</ul>
        }
      </div>
    </section>
  `,
  styles: [`.small { font-size: .9rem; } .lg { font-weight: 500; padding: 0; margin-bottom: 8px; } fieldset { border: 0; padding: 0; margin: 0; } .chip.num { min-width: 52px; justify-content: center; } .chart { width: 100%; height: auto; background: #fff; border: 1px solid var(--rose); border-radius: 12px; } .list { list-style: none; padding: 0; display: grid; gap: 10px; margin: 0; } .list li { background: var(--peach); border-radius: 12px; padding: 12px 16px; }`],
})
export class MoodMirrorPage {
  private readonly api = inject(HubApi);
  readonly moods = signal<string[]>([]); readonly mood = signal(''); readonly intensity = signal(0); readonly week = signal<Mood[]>([]);
  readonly busy = signal(false); readonly error = signal(''); readonly suggestion = signal<{ category: string; prompt: string } | null>(null);
  note = '';
  readonly points = computed(() => {
    const w = this.week(); const now = Date.now(); const span = 7 * 86_400_000;
    return w.map((m) => ({ id: m.id, x: 50 + ((new Date(m.createdAt).getTime() - (now - span)) / span) * 630, y: 200 - m.intensity * 36, label: new Date(m.createdAt).toLocaleDateString('en-IN', { weekday: 'short' }) }));
  });
  constructor() { this.api.get<string[]>('mood/moods').subscribe((m) => this.moods.set(m)); this.loadWeek(); }
  loadWeek() { this.api.get<Mood[]>('mood/week').subscribe((w) => this.week.set(w)); }
  save() {
    this.busy.set(true); this.error.set('');
    this.api.post<{ suggestion: { category: string; prompt: string } }>('mood', { mood: this.mood(), intensity: this.intensity(), note: this.note }).subscribe({
      next: (r) => { this.busy.set(false); this.suggestion.set(r.suggestion); this.note = ''; this.mood.set(''); this.intensity.set(0); this.loadWeek(); },
      error: (e: HttpErrorResponse) => { this.busy.set(false); this.error.set(apiMessage(e)); },
    });
  }
}
