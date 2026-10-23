import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { istLabel } from '../booking/slot-picker.component';
import { rupees } from '../site';

@Component({
  standalone: true,
  template: `
    <div class="adm-head"><h2>Bookings</h2></div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>When (IST)</th><th>Therapist</th><th>Client</th><th>Type</th><th>Status</th><th>Amount</th><th></th></tr></thead>
        <tbody>
        @for (b of items(); track b.id) {
          <tr>
            <td>{{ label(b.startsAt) }}</td><td>{{ b.therapist }}</td><td>{{ b.client }}</td>
            <td>{{ b.type === 'discovery' ? 'Discovery' : 'Session' }}</td>
            <td><span class="adm-pill" [class.adm-pill--warn]="b.status === 'cancelled' || b.status === 'pending'">{{ b.status }}</span></td>
            <td>{{ b.type === 'discovery' ? 'Free' : rupees(b.amountPaise) }}@if (b.refundedPaise) { <br><span class="muted">refunded {{ rupees(b.refundedPaise) }}</span> }</td>
            <td>
              @if (b.status === 'confirmed' || b.status === 'pending') {
                @if (confirming() === b.id) {
                  <div class="row">
                    @if (b.paid) { <button type="button" class="btn btn--sm btn--danger" (click)="cancel(b, true)">Cancel and refund</button><button type="button" class="btn btn--sm btn--ghost" (click)="cancel(b, false)">Cancel, no refund</button> }
                    @else { <button type="button" class="btn btn--sm btn--danger" (click)="cancel(b, false)">Yes, cancel</button> }
                    <button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set('')">Keep</button>
                  </div>
                } @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set(b.id)">Cancel</button> }
              }
            </td>
          </tr>
        } @empty { <tr><td colspan="7" class="muted">No bookings yet.</td></tr> }
        </tbody>
      </table>
    </div>
    <p class="muted">You see times, people, status and amounts only. No notes or conversations are stored.</p>

    <div class="adm-head" style="margin-top:40px"><h2>Therapist payouts</h2></div>
    <p class="muted">Money comes into your Razorpay account; this report shows what each therapist has earned from paid sessions so you can pay them yourself. Agree each therapist's fee share with them first.</p>
    <form class="row" (submit)="$event.preventDefault(); loadPayouts(m.value)">
      <label class="field"><span>Month</span><input #m type="month" [value]="month()" required></label>
      <button class="btn btn--sm" type="submit" style="align-self:end">Show</button>
    </form>
    <div class="table-wrap" style="margin-top:12px">
      <table class="adm-table">
        <thead><tr><th>Therapist</th><th>Completed sessions</th><th>Earned (completed)</th><th>Booked, not yet done</th><th>Value of those</th></tr></thead>
        <tbody>
        @for (r of payouts(); track r.therapistId) {
          <tr><td>{{ r.therapist }}</td><td>{{ r.completed }}</td><td><strong>{{ rupees(r.completedPaise) }}</strong></td><td>{{ r.upcoming }}</td><td>{{ rupees(r.upcomingPaise) }}</td></tr>
        } @empty { <tr><td colspan="5" class="muted">No paid sessions in this month.</td></tr> }
        </tbody>
      </table>
    </div>
  `,
})
export class BookingsAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  readonly payouts = signal<any[]>([]);
  readonly confirming = signal('');
  readonly month = signal(new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 7));
  readonly label = istLabel; readonly rupees = rupees;
  constructor() { this.load(); this.loadPayouts(this.month()); }
  load() { this.api.get<any[]>('bookings').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  loadPayouts(m: string) { this.month.set(m); this.api.get<any>(`payouts?month=${m}`).subscribe({ next: (r) => this.payouts.set(r.rows), error: (e) => this.api.fail(e) }); }
  cancel(b: any, refund: boolean) {
    this.api.post(`bookings/${b.id}/cancel`, { refund }).subscribe({ next: () => { this.confirming.set(''); this.api.ok('Booking cancelled and everyone has been emailed.'); this.load(); }, error: (e) => { this.confirming.set(''); this.api.fail(e); } });
  }
}
