import { Component, inject, signal } from '@angular/core';
import { TherapistApi } from './tapi';
import { timeLabel } from '../booking/slot-picker.component';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const HOURS = Array.from({ length: 14 }, (_, i) => `${String(i + 7).padStart(2, '0')}:00`); // 07:00 .. 20:00

@Component({
  standalone: true,
  template: `
    <div><h1>Availability</h1><p class="muted">Times clients can book</p></div>
    <div class="card card--white stack">
      <h2>Weekly availability (IST)</h2>
      <p class="muted small m0">Each time you switch on is the start of one bookable slot. Booked times disappear automatically.</p>
      @for (d of order; track d) {
        <div class="day">
          <div class="head">
            <label class="switch"><input type="checkbox" [checked]="on(d)" (change)="toggleDay(d, $any($event.target).checked)" [attr.aria-label]="names[d] + ' available'"><span class="knob"></span></label>
            <strong>{{ names[d] }}</strong>
            @if (!on(d)) { <span class="muted">Unavailable</span> }
          </div>
          @if (on(d)) {
            <div class="chips" role="group" [attr.aria-label]="names[d] + ' start times'">
              @for (h of hours; track h) { <button type="button" class="chip" [class.on]="has(d, h)" [attr.aria-pressed]="has(d, h)" (click)="toggle(d, h)">{{ label(h) }}</button> }
            </div>
          }
        </div>
      }
    </div>
    <div class="card card--white stack">
      <h2>Discovery calls</h2>
      <label class="check"><input type="checkbox" [checked]="discovery()" (change)="setDiscovery($any($event.target).checked)"> <span>Offer free 15-minute discovery calls</span></label>
      <p class="muted small m0">Clients can book one free call per therapist. Cancel free up to 24 hours before.</p>
    </div>
    <div class="card card--white stack">
      <h2>Days off</h2>
      <form class="row" (submit)="$event.preventDefault(); addOff(d.value); d.value = ''">
        <label class="field"><span>Date</span><input #d type="date" required></label>
        <button class="btn btn--sm btn--ghost" type="submit" style="align-self:end">Add day off</button>
      </form>
      <ul class="off">@for (o of off(); track o.id) { <li>{{ o.date }} <button type="button" class="btn btn--sm btn--ghost" (click)="removeOff(o.id)" [attr.aria-label]="'Remove ' + o.date">Remove</button></li> } @empty { <li class="muted">No days off set.</li> }</ul>
    </div>
    <div><button class="btn" type="button" (click)="save()" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save availability' }}</button></div>
  `,
  styles: [`
    .m0 { margin: 0; } .small { font-size: .85rem; } .day { display: grid; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--rose); } .head { display: flex; align-items: center; gap: 14px; min-height: 44px; }
    .head strong { min-width: 40px; } .switch { position: relative; width: 52px; height: 44px; display: inline-flex; align-items: center; cursor: pointer; }
    .switch input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; width: 100%; height: 100%; }
    .knob { width: 48px; height: 26px; border-radius: 999px; background: #e6d9d1; position: relative; transition: background .2s; pointer-events: none; }
    .knob::after { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .2s; }
    .switch input:checked + .knob { background: var(--navy); } .switch input:checked + .knob::after { transform: translateX(22px); }
    .switch input:focus-visible + .knob { outline: 3px solid var(--navy); outline-offset: 2px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; } .chip { min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid transparent; background: var(--peach); color: var(--navy); font: inherit; font-size: .85rem; cursor: pointer; }
    .chip.on { background: var(--navy); color: #fff; } .chip:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
    .off { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; } .off li { display: flex; align-items: center; gap: 12px; }
  `],
})
export class AvailabilityPage {
  private readonly api = inject(TherapistApi);
  readonly names = DAYS; readonly order = ORDER; readonly hours = HOURS; readonly label = timeLabel;
  readonly week = signal<Record<number, string[]>>({});
  readonly off = signal<{ id: string; date: string }[]>([]);
  readonly discovery = signal(true);
  readonly saving = signal(false);
  constructor() {
    this.api.get<{ weekday: number; times: string[] }[]>('availability').subscribe({ next: (r) => this.week.set(Object.fromEntries(r.map((d) => [d.weekday, d.times]))), error: (e) => this.api.fail(e) });
    this.api.get<any>('me').subscribe((t) => this.discovery.set(!!t.discoveryEnabled));
    this.loadOff();
  }
  loadOff() { this.api.get<any[]>('days-off').subscribe((r) => this.off.set(r.filter((o) => o.date >= new Date().toISOString().slice(0, 10)))); }
  on(d: number) { return (this.week()[d]?.length ?? 0) > 0; }
  has(d: number, h: string) { return this.week()[d]?.includes(h) ?? false; }
  toggleDay(d: number, v: boolean) { if (v) { this.week.update((w) => ({ ...w, [d]: w[d]?.length ? w[d] : ['10:00', '11:00', '12:00', '16:00', '17:00'] })); } else { this.week.update((w) => ({ ...w, [d]: [] })); } }
  toggle(d: number, h: string) { this.week.update((w) => { const cur = w[d] ?? []; return { ...w, [d]: cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h].sort() }; }); }
  save() {
    this.saving.set(true);
    const days = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, times: this.week()[weekday] ?? [] }));
    this.api.put('availability', { days }).subscribe({ next: () => { this.saving.set(false); this.api.ok('Availability saved. Clients can now book these times.'); }, error: (e) => { this.saving.set(false); this.api.fail(e); } });
  }
  setDiscovery(v: boolean) { this.discovery.set(v); this.api.patch('me', { discoveryEnabled: v }).subscribe({ next: () => this.api.ok(v ? 'Discovery calls are on.' : 'Discovery calls are off.'), error: (e) => this.api.fail(e) }); }
  addOff(date: string) { if (!date) return; this.api.post<any[]>('days-off', { date }).subscribe({ next: () => { this.api.ok('Day off added.'); this.loadOff(); }, error: (e) => this.api.fail(e) }); }
  removeOff(id: string) { this.api.del('days-off/' + id).subscribe({ next: () => this.loadOff(), error: (e) => this.api.fail(e) }); }
}
