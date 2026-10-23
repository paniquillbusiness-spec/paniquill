import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SlotsResponse } from '../models';
import { SITE } from '../site';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayLabel = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MON[m - 1]}`; };
export const timeLabel = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
/** A real moment shown in India time, for example "Sat, 11 Oct, 11:00 AM IST". */
export const istLabel = (iso: string) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) + ' IST';

/** A date row and a row of time buttons, built from the therapist's real open times (shown in IST). */
@Component({
  selector: 'pq-slot-picker',
  standalone: true,
  template: `
    @if (loading()) { <p class="muted">Loading available times…</p> }
    @else if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @else if (!data()?.days?.length) { <p class="muted">There are no open times right now. Please check back soon.</p> }
    @else {
      <p class="muted small">Times shown in IST (India Standard Time)</p>
      <div class="dates" role="group" aria-label="Choose a day">
        @for (d of visibleDays(); track d.date) {
          <button type="button" class="chip" [class.on]="d.date === day()" [attr.aria-pressed]="d.date === day()" (click)="pickDay(d.date)">{{ label(d.date) }}</button>
        }
        @if (!showAll() && data()!.days.length > 10) { <button type="button" class="chip chip--more" (click)="showAll.set(true)">More dates</button> }
      </div>
      @if (day()) {
        <p class="when"><strong>Times on {{ label(day()!) }}</strong></p>
        <div class="times" role="group" aria-label="Choose a time">
          @for (t of timesForDay(); track t.startsAt) {
            <button type="button" class="chip chip--time" [class.on]="t.startsAt === picked()" [attr.aria-pressed]="t.startsAt === picked()" (click)="pickTime(t.startsAt)">{{ time(t.time) }}</button>
          }
        </div>
      }
    }
  `,
  styles: [`
    .dates, .times { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
    @media (max-width: 600px) { .dates { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 6px; scroll-snap-type: x proximity; } .dates > * { flex: none; scroll-snap-align: start; } }
    .chip { min-height: 44px; min-width: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid transparent; background: #fff; color: var(--navy); font: inherit; font-size: .9rem; cursor: pointer; transition: background .15s, color .15s, transform .1s; }
    .chip:hover { background: var(--sand); } .chip:active { transform: scale(.97); }
    .chip:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
    .chip.on { background: var(--navy); color: #fff; } .chip--more { background: transparent; border-color: var(--navy); }
    .when { margin: 8px 0 0; } .small { font-size: .85rem; margin: 0; }
  `],
})
export class SlotPicker {
  private readonly http = inject(HttpClient);
  readonly slug = input.required<string>();
  readonly selected = input<string | null>(null);
  readonly picked = signal<string | null>(null);
  readonly chosen = output<{ startsAt: string }>();
  readonly data = signal<SlotsResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly day = signal<string | null>(null);
  readonly showAll = signal(false);
  readonly label = dayLabel; readonly time = timeLabel;
  readonly visibleDays = computed(() => { const d = this.data()?.days ?? []; return this.showAll() ? d : d.slice(0, 10); });
  readonly timesForDay = computed(() => this.data()?.days.find((d) => d.date === this.day())?.times ?? []);

  constructor() {
    effect(() => {
      const slug = this.slug();
      this.loading.set(true); this.error.set('');
      this.http.get<SlotsResponse>(`${SITE.apiBase}/therapists/${slug}/slots`).subscribe({
        next: (r) => {
          this.data.set(r); this.loading.set(false);
          const sel = this.selected();
          const hit = sel ? r.days.find((d) => d.times.some((t) => t.startsAt === sel)) : null;
          this.day.set(hit?.date ?? r.days[0]?.date ?? null);
          this.picked.set(hit ? sel : null);
          if (hit && r.days.indexOf(hit) >= 10) this.showAll.set(true);
        },
        error: () => { this.loading.set(false); this.error.set('We could not load the available times. Please try again.'); },
      });
    });
  }
  pickDay(d: string) { this.day.set(d); this.picked.set(null); }
  pickTime(startsAt: string) { this.picked.set(startsAt); this.chosen.emit({ startsAt }); }
}
