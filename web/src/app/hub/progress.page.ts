import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { HubApi, apiMessage } from './hub-api';
import { HubNext } from './hub-frame';

interface MeterRow { id: string; createdAt: string; score: number; band: string }
interface MoodRow { id: string; createdAt: string; mood: string; intensity: number }
interface EntryRow { id: string; createdAt: string }

/** My progress (Figma Final Version "My progress" 3004:262). Everything here is private to the person; admins never see it. */
@Component({
  standalone: true,
  imports: [RouterLink, DatePipe, HubNext],
  template: `
    <section class="container prog">
      <p class="top"><a routerLink="/hub">← Journal Hub</a></p>
      <h1>My progress</h1>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <div class="cards">
        <article class="c mood">
          <h2>Mood, last 7 days</h2>
          @if (hasMoods()) {
            <div class="chart" role="img" [attr.aria-label]="chartLabel()">
              @for (d of days(); track d.label) { <div class="col"><span class="b" [style.height.%]="d.v * 20" [class.empty]="!d.v"></span><small>{{ d.label }}</small></div> }
            </div>
            <p class="note">Bar height shows how strong your feelings were (1 to 5). Private to you.</p>
          } @else {
            <p class="note">No check-ins this week yet.</p>
            <a routerLink="/hub/mood-mirror" class="btn btn--ghost btn--sm">Open Mood Mirror</a>
          }
        </article>
        <article class="c meter">
          <h2>Anxiety Meter</h2>
          @if (meter()[0]; as m) {
            <p>Last check: {{ m.createdAt | date: 'MMM d, y' }}</p>
            <p>Result: <span class="cap">{{ m.band }}</span> ({{ m.score }} of 21)</p>
          } @else { <p>No check yet.</p> }
          <p>This is a self-check, not a diagnosis.</p>
          <a routerLink="/hub/anxiety-meter" class="btn btn--ghost btn--sm">{{ meter().length ? 'Retake test' : 'Take the test' }}</a>
        </article>
        <article class="c journ">
          <h2>Journaling</h2>
          <p>{{ streak() }}-day streak</p>
          <p>{{ entries().length }} prompt{{ entries().length === 1 ? '' : 's' }} saved</p>
          <a routerLink="/hub/reflection-prompts" class="btn btn--ghost btn--sm">Write today</a>
        </article>
      </div>

      @if (meter().length) {
        <h2 class="hist-h">Anxiety Meter over time</h2>
        <div class="trend" role="img" [attr.aria-label]="'Your last ' + meter().length + ' Anxiety Meter scores'">
          @for (m of meterAsc(); track m.id) { <div class="col"><span class="b" [style.height.%]="m.score / 21 * 100 || 3"></span><small>{{ m.createdAt | date: 'd MMM' }}</small></div> }
        </div>
        <ul class="hist">
          @for (m of meter(); track m.id) {
            <li><span>{{ m.createdAt | date: 'MMM d, y, h:mm a' }}</span><span><strong>{{ m.score }}</strong> of 21 · <span class="cap">{{ m.band }}</span></span>
              <button type="button" class="link-btn" (click)="del(m)" [disabled]="busy() === m.id" [attr.aria-label]="'Delete the result from ' + (m.createdAt | date: 'MMM d, y')">{{ busy() === m.id ? 'Deleting…' : 'Delete' }}</button></li>
          }
        </ul>
      }
    </section>
    <pq-hub-next current="progress" />
  `,
  styles: [`
    .prog { padding-block: clamp(28px, 3.5vw, 50px) 10px; }
    .top { margin: 0 0 8px; font-size: .85rem; } .top a { min-height: 44px; display: inline-flex; align-items: center; }
    h1 { margin: 0 0 24px; font-size: clamp(2rem, 2.5vw, 2.25rem); }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; max-width: 1200px; }
    .c { border-radius: 20px; padding: 24px 28px; display: grid; gap: 8px; align-content: start; justify-items: start; }
    .c h2 { margin: 0 0 6px; font-size: 1.3rem; } .c p { margin: 0; color: var(--navy); font-size: .9rem; }
    .mood { background: var(--peach); } .meter { background: #f2e9e4; } .journ { background: #f2cd9e; }
    .c .btn { margin-top: 10px; }
    .chart, .trend { display: flex; align-items: flex-end; gap: 10px; height: 120px; width: 100%; }
    .col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; }
    .b { display: block; width: 100%; max-width: 34px; background: var(--navy); border-radius: 6px; min-height: 4px; transition: height .3s; }
    .b.empty { background: var(--rose); }
    .col small { font-size: .7rem; color: var(--muted); }
    .note { font-size: .75rem !important; color: var(--muted) !important; }
    .hist-h { margin: 48px 0 16px; font-size: 1.5rem; }
    .trend { max-width: 800px; height: 160px; }
    .hist { list-style: none; padding: 0; margin: 20px 0 0; max-width: 800px; display: grid; gap: 8px; }
    .hist li { display: grid; grid-template-columns: 1fr auto auto; gap: 18px; align-items: center; background: var(--peach); border-radius: 12px; padding: 4px 18px; font-size: .9rem; }
    @media (max-width: 860px) { .cards { grid-template-columns: minmax(0, 1fr); } .hist li { grid-template-columns: 1fr auto; } .hist li > span:first-child { grid-column: 1 / -1; padding-top: 8px; } }
  `],
})
export class ProgressPage {
  private readonly api = inject(HubApi);
  readonly meter = signal<MeterRow[]>([]);
  readonly moods = signal<MoodRow[]>([]);
  readonly entries = signal<EntryRow[]>([]);
  readonly busy = signal(''); readonly error = signal('');

  readonly meterAsc = computed(() => [...this.meter()].reverse());
  readonly hasMoods = computed(() => this.days().some((d) => d.v > 0));
  /** Strongest feeling logged on each of the last 7 days. */
  readonly days = computed(() => {
    const out: { label: string; v: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      const key = d.toDateString();
      const v = Math.max(0, ...this.moods().filter((m) => new Date(m.createdAt).toDateString() === key).map((m) => m.intensity));
      out.push({ label: d.toLocaleDateString('en-IN', { weekday: 'short' }), v });
    }
    return out;
  });
  /** Days in a row (ending today or yesterday) with at least one saved reflection. */
  readonly streak = computed(() => {
    const days = new Set(this.entries().map((e) => new Date(e.createdAt).toDateString()));
    const d = new Date(); if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    let n = 0; while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  });

  constructor() {
    const fail = (e: HttpErrorResponse) => { if (e.status !== 402) this.error.set(apiMessage(e)); };
    this.api.get<MeterRow[]>('meter/history').subscribe({ next: (r) => this.meter.set(r), error: fail });
    this.api.get<MoodRow[]>('mood/week').subscribe({ next: (r) => this.moods.set(r), error: fail });
    this.api.get<EntryRow[]>('prompts/entries').subscribe({ next: (r) => this.entries.set(r), error: fail });
  }
  chartLabel() { return 'Mood strength over the last 7 days: ' + this.days().map((d) => `${d.label} ${d.v || 'no check-in'}`).join(', '); }
  del(m: MeterRow) {
    if (!confirm('Delete this Anxiety Meter result? This cannot be undone.')) return;
    this.busy.set(m.id);
    this.api.delete(`meter/${m.id}`).subscribe({
      next: () => { this.meter.set(this.meter().filter((x) => x.id !== m.id)); this.busy.set(''); },
      error: (e: HttpErrorResponse) => { this.error.set(apiMessage(e)); this.busy.set(''); },
    });
  }
}
