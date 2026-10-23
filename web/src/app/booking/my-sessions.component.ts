import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { BookingView } from '../models';
import { SITE, rupees } from '../site';
import { SlotPicker, istLabel } from './slot-picker.component';

@Component({
  selector: 'pq-my-sessions',
  standalone: true,
  imports: [RouterLink, SlotPicker, NgTemplateOutlet],
  template: `
    <h2>My Sessions</h2>
    @if (msg()) { <p class="notice" role="status">{{ msg() }}</p> }
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (items() === null) { <p class="muted">Loading…</p> }
    @else if (!items()!.length) {
      <div class="card stack"><h3>No sessions yet</h3><p>Book a free 15-minute discovery call or a full session with one of our therapists.</p><a routerLink="/therapy" class="btn" style="justify-self:start">See therapists</a></div>
    } @else {
      @if (upcoming().length) { <h3>Upcoming</h3> }
      @for (b of upcoming(); track b.id) { <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ $implicit: b }" /> }
      @if (past().length) { <h3>Past and cancelled</h3> }
      @for (b of past(); track b.id) { <ng-container [ngTemplateOutlet]="card" [ngTemplateOutletContext]="{ $implicit: b }" /> }
    }

    <ng-template #card let-b>
      <article class="card card--white stack">
        <div class="row between"><strong>{{ b.therapist.name }}</strong><span class="tag">{{ b.status }}</span></div>
        <p class="m0">{{ b.type === 'discovery' ? 'Free 15-minute discovery call' : 'Therapy session' }}</p>
        <p class="m0"><strong>{{ label(b.startsAt) }}</strong></p>
        @if (b.status === 'cancelled' && b.refundedPaise) { <p class="small muted m0">Refunded {{ rupees(b.refundedPaise) }} to your original payment method.</p> }
        @if (b.status === 'confirmed') {
          @if (b.meetingLink) { <div><a class="btn btn--sm" [href]="b.meetingLink" target="_blank" rel="noopener">Join video call</a></div> }
          @else { <p class="small muted m0">Your therapist will add the video call link here before the session.</p> }
        }
        @if (b.canCancel && b.status !== 'pending') {
          @if (confirming() === b.id) {
            <div class="notice stack">
              @if (b.freeCancel) { <p class="m0">Cancel this booking? {{ b.amountPaise ? 'You will be refunded ' + rupees(b.amountPaise) + ' automatically.' : 'It is free to cancel.' }}</p> }
              @else { <p class="m0">This is within 24 hours of the session, so it is {{ b.amountPaise ? 'not refundable' : 'cancelled without a refund to give' }}. Cancel anyway?</p> }
              <div class="row"><button class="btn btn--sm btn--danger" type="button" (click)="cancel(b)" [disabled]="busy() === b.id">{{ busy() === b.id ? 'Cancelling…' : 'Yes, cancel' }}</button><button class="btn btn--sm btn--ghost" type="button" (click)="confirming.set('')">Keep it</button></div>
            </div>
          } @else if (moving() === b.id) {
            <div class="stack">
              <p class="m0"><strong>Choose a new time</strong> (you can reschedule once)</p>
              <pq-slot-picker [slug]="b.therapist.slug" (chosen)="newAt.set($event.startsAt)" />
              <div class="row"><button class="btn btn--sm" type="button" [disabled]="!newAt() || busy() === b.id" (click)="move(b)">{{ busy() === b.id ? 'Saving…' : 'Confirm new time' }}</button><button class="btn btn--sm btn--ghost" type="button" (click)="moving.set(''); newAt.set(null)">Never mind</button></div>
            </div>
          } @else {
            <div class="row">
              @if (b.canReschedule) { <button class="btn btn--sm btn--ghost" type="button" (click)="moving.set(b.id); confirming.set('')">Reschedule</button> }
              <button class="btn btn--sm btn--ghost" type="button" (click)="confirming.set(b.id); moving.set('')">Cancel</button>
            </div>
            @if (!b.canReschedule && b.status === 'confirmed') { <p class="small muted m0">Rescheduling is available once, up to 24 hours before.</p> }
          }
        }
      </article>
    </ng-template>
  `,
  styles: [`.m0 { margin: 0; } .small { font-size: .85rem; } .between { justify-content: space-between; }`],
})
export class MySessions {
  private readonly http = inject(HttpClient);
  readonly rupees = rupees; readonly label = istLabel;
  readonly items = signal<BookingView[] | null>(null);
  readonly msg = signal(''); readonly error = signal('');
  readonly confirming = signal(''); readonly moving = signal(''); readonly busy = signal('');
  readonly newAt = signal<string | null>(null);
  readonly upcoming = computed(() => (this.items() ?? []).filter((b) => ['confirmed', 'pending'].includes(b.status) && new Date(b.endsAt) > new Date()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
  readonly past = computed(() => (this.items() ?? []).filter((b) => !this.upcoming().includes(b)));
  constructor() { this.load(); }
  load() { this.http.get<BookingView[]>(`${SITE.apiBase}/bookings/mine`).subscribe({ next: (r) => this.items.set(r), error: () => this.items.set([]) }); }
  private fail(e: any) { const m = e.error?.message; this.error.set((Array.isArray(m) ? m.join(', ') : m) || 'Something went wrong. Please try again.'); this.busy.set(''); }
  cancel(b: BookingView) {
    this.busy.set(b.id); this.error.set('');
    this.http.post(`${SITE.apiBase}/bookings/${b.id}/cancel`, {}).subscribe({ next: () => { this.busy.set(''); this.confirming.set(''); this.msg.set('Your booking was cancelled. We have emailed you the details.'); this.load(); }, error: (e) => this.fail(e) });
  }
  move(b: BookingView) {
    this.busy.set(b.id); this.error.set('');
    this.http.post(`${SITE.apiBase}/bookings/${b.id}/reschedule`, { startsAt: this.newAt() }).subscribe({ next: () => { this.busy.set(''); this.moving.set(''); this.newAt.set(null); this.msg.set('Your session was moved. We have emailed you the new time.'); this.load(); }, error: (e) => this.fail(e) });
  }
}
