import { Component, inject, signal } from '@angular/core';
import { TherapistApi } from './tapi';
import { istLabel } from '../booking/slot-picker.component';

export interface TBooking { id: string; type: 'session' | 'discovery'; status: string; startsAt: string; endsAt: string; minutes: number; clientFirstName: string; paid: boolean; meetingLink: string | null }
const tm = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });

@Component({
  standalone: true,
  template: `
    <div><h1>Today</h1><p class="muted">Your day at a glance</p></div>
    @if (sum(); as s) {
      <div class="grid grid--3">
        <div class="card card--white"><p class="muted m0">Sessions today</p><h2 class="m0">{{ s.sessionsToday }}</h2></div>
        <div class="card card--white"><p class="muted m0">Discovery calls this week</p><h2 class="m0">{{ s.discoveryThisWeek }}</h2></div>
        <div class="card card--white"><p class="muted m0">Next session</p><h2 class="m0">{{ s.next ? label(s.next) : 'None booked' }}</h2></div>
      </div>
    }
    <div class="card card--white stack">
      <h2>Today's sessions</h2>
      @for (b of items(); track b.id) {
        <div class="row-s">
          <strong class="t">{{ tm(b.startsAt) }}</strong>
          <div class="grow"><strong>{{ b.clientFirstName }}</strong><br><span class="muted">{{ b.type === 'discovery' ? 'Free discovery call' : 'Paid session' }}, {{ b.minutes }} min</span></div>
          <span class="adm-pill" [class.adm-pill--warn]="b.type === 'discovery'">{{ b.type === 'discovery' ? 'Discovery' : 'Paid' }}</span>
          @if (b.meetingLink) { <a class="btn btn--sm" [href]="b.meetingLink" target="_blank" rel="noopener">Join call</a> }
          @else { <span class="muted small">Add a call link under Sessions</span> }
        </div>
      } @empty { <p class="muted">No sessions today.</p> }
      <p class="muted small m0">You see the client's first name, time and session type only. Journal, mood and chat data stay private to the client.</p>
    </div>
  `,
  styles: [`.m0 { margin: 0; } .small { font-size: .85rem; } .grow { flex: 1; min-width: 160px; } .t { min-width: 56px; font-family: var(--font-heading); }
    .row-s { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; background: var(--peach); border-radius: 14px; padding: 12px 16px; }`],
})
export class TodayPage {
  private readonly api = inject(TherapistApi);
  readonly items = signal<TBooking[]>([]);
  readonly sum = signal<{ sessionsToday: number; discoveryThisWeek: number; next: string | null } | null>(null);
  readonly label = istLabel; readonly tm = tm;
  constructor() {
    this.api.get<TBooking[]>('bookings?scope=today').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) });
    this.api.get<any>('summary').subscribe({ next: (r) => this.sum.set(r), error: (e) => this.api.fail(e) });
  }
}
