import { Component, inject, signal } from '@angular/core';
import { TherapistApi } from './tapi';
import { TBooking } from './today';
import { istLabel } from '../booking/slot-picker.component';

@Component({
  standalone: true,
  template: `
    <div><h1>Sessions</h1><p class="muted">Upcoming and past bookings</p></div>
    <div class="row" role="group" aria-label="Which sessions">
      <button type="button" class="btn btn--sm" [class.btn--ghost]="scope() !== 'upcoming'" (click)="load('upcoming')">Upcoming</button>
      <button type="button" class="btn btn--sm" [class.btn--ghost]="scope() !== 'past'" (click)="load('past')">Past</button>
    </div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>When (IST)</th><th>Client</th><th>Type</th><th>Status</th><th>Call link</th><th></th></tr></thead>
        <tbody>
        @for (b of items(); track b.id) {
          <tr>
            <td>{{ label(b.startsAt) }}</td><td>{{ b.clientFirstName }}</td>
            <td>{{ b.type === 'discovery' ? 'Discovery (free)' : 'Paid session' }} · {{ b.minutes }} min</td>
            <td><span class="adm-pill" [class.adm-pill--warn]="b.status === 'cancelled'">{{ b.status }}</span></td>
            <td>
              @if (b.status === 'confirmed') {
                <div class="row"><label class="sr-only" [for]="'l' + b.id">Video call link for {{ b.clientFirstName }}</label>
                  <input [id]="'l' + b.id" #l type="url" placeholder="https://meet.google.com/…" [value]="b.meetingLink ?? ''" style="min-width:200px">
                  <button type="button" class="btn btn--sm btn--ghost" (click)="saveLink(b, l.value)">Save</button></div>
              }
            </td>
            <td>
              @if (b.status === 'confirmed') {
                <div class="row">
                  @if (started(b)) { <button type="button" class="btn btn--sm" (click)="done(b)">Mark done</button> }
                  @if (confirming() === b.id) {
                    <button type="button" class="btn btn--sm btn--danger" (click)="cancel(b)">Yes, cancel and refund</button><button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set('')">Keep</button>
                  } @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set(b.id)">Cancel</button> }
                </div>
              }
            </td>
          </tr>
        } @empty { <tr><td colspan="6" class="muted">Nothing here yet.</td></tr> }
        </tbody>
      </table>
    </div>
    <p class="muted small">If you cancel a paid session, the client is refunded in full automatically.</p>
  `,
  styles: [`.small { font-size: .85rem; }`],
})
export class SessionsPage {
  private readonly api = inject(TherapistApi);
  readonly items = signal<TBooking[]>([]);
  readonly scope = signal<'upcoming' | 'past'>('upcoming');
  readonly confirming = signal('');
  readonly label = istLabel;
  constructor() { this.load('upcoming'); }
  started(b: TBooking) { return new Date(b.startsAt) <= new Date(); }
  load(s: 'upcoming' | 'past') { this.scope.set(s); this.api.get<TBooking[]>(`bookings?scope=${s}`).subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  saveLink(b: TBooking, v: string) { this.api.patch(`bookings/${b.id}`, { meetingLink: v.trim() || null }).subscribe({ next: () => this.api.ok('Call link saved.'), error: (e) => this.api.fail(e) }); }
  done(b: TBooking) { this.api.patch(`bookings/${b.id}`, { completed: true }).subscribe({ next: () => { this.api.ok('Marked as done.'); this.load(this.scope()); }, error: (e) => this.api.fail(e) }); }
  cancel(b: TBooking) { this.api.post(`bookings/${b.id}/cancel`).subscribe({ next: () => { this.confirming.set(''); this.api.ok('Session cancelled and the client has been told.'); this.load(this.scope()); }, error: (e) => { this.confirming.set(''); this.api.fail(e); } }); }
}
