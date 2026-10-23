import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi } from './admin-api';
import { HttpClient } from '@angular/common/http';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head"><h2>Orders</h2></div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Ship to</th><th>Status &amp; shipping</th></tr></thead>
        <tbody>
        @for (o of orders(); track o.id) {
          <tr>
            <td>{{ o.createdAt | date: 'medium' }}</td>
            <td>{{ o.user?.name }}<br><span class="muted">{{ o.user?.email }}</span></td>
            <td>@for (i of o.items; track i.productId) { {{ i.qty }} × {{ i.name }}<br> }</td>
            <td>{{ rupees(o.totalPaise) }}
              @if (o.discountPaise) { <br><span class="muted">discount {{ rupees(o.discountPaise) }} ({{ o.couponCode }})</span> }
              @if (o.gstPaise) { <br><span class="muted">incl. GST {{ rupees(o.gstPaise) }}</span> }</td>
            <td>
              @if (o.gift) {
                <strong>Gift</strong>@if (o.gift.hidePrices) { <span class="muted"> · no prices on slip</span> }<br>
                @if (o.gift.recipient; as g) { {{ g.name }}, {{ g.line1 }}, {{ g.city }}, {{ g.state }} {{ g.pincode }}@if (g.country && g.country !== 'IN') { , {{ g.country }} }<br>{{ g.phone }}<br><span class="muted">Bought by {{ o.address.name }}</span> }
                @else { {{ o.address.name }}, {{ o.address.line1 }}, {{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}<br>{{ o.address.phone }} }
                @if (o.gift.message) { <br><em>“{{ o.gift.message }}”</em> }
              } @else {
                {{ o.address.name }}, {{ o.address.line1 }}, {{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}@if (o.address.country && o.address.country !== 'IN') { , {{ o.address.country }} }<br>{{ o.address.phone }}
              }
              <br><button type="button" class="btn btn--sm btn--ghost slip" (click)="slip(o)">Packing slip (PDF)</button>
            </td>
            <td>
              <label class="field"><span>Status</span>
                <select #st [value]="o.status">
                  @for (s of statuses; track s) { <option [value]="s" [selected]="s === o.status">{{ s }}</option> }
                </select></label>
              <label class="field"><span>Courier</span><input #car [value]="o.carrier ?? ''" maxlength="60"></label>
              <label class="field"><span>Tracking number</span><input #trk [value]="o.trackingId ?? ''" maxlength="80"></label>
              <button type="button" class="btn btn--sm" [disabled]="busy() === o.id" (click)="save(o, st.value, car.value, trk.value)">{{ busy() === o.id ? 'Saving…' : 'Save' }}</button>
              @if (o.refundedAt) {
                <p class="muted">Refunded {{ rupees(o.refundedPaise) }} on {{ o.refundedAt | date: 'mediumDate' }}.</p>
              } @else if (['paid', 'shipped', 'delivered'].includes(o.status) && o.paymentRef) {
                @if (confirming() === o.id) {
                  <p class="muted">Refund {{ rupees(o.totalPaise) }} to the customer and cancel this order? This cannot be undone.</p>
                  <button type="button" class="btn btn--sm" [disabled]="busy() === o.id" (click)="refund(o)">Yes, refund now</button>
                  <button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set('')">Keep order</button>
                } @else {
                  <button type="button" class="btn btn--sm btn--ghost" (click)="confirming.set(o.id)">Refund order…</button>
                }
              }
            </td>
          </tr>
        } @empty { <tr><td colspan="6" class="muted">No orders yet.</td></tr> }
        </tbody>
      </table>
    </div>
    <p class="muted">Saving an order as "shipped" emails the customer the courier and tracking details. Mark it "delivered" when it arrives: that starts the 7-day returns window and lets the customer write a review.</p>
  `,
})
export class OrdersAdmin {
  private readonly api = inject(AdminApi);
  private readonly http = inject(HttpClient);
  readonly orders = signal<any[]>([]);
  readonly busy = signal('');
  readonly confirming = signal('');
  readonly rupees = rupees;
  readonly statuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  constructor() { this.api.get<any[]>('orders').subscribe({ next: (r) => this.orders.set(r), error: (e) => this.api.fail(e) }); }
  save(o: any, status: string, carrier: string, trackingId: string) {
    this.busy.set(o.id);
    this.api.patch<any>(`orders/${o.id}/status`, { status, carrier: carrier.trim(), trackingId: trackingId.trim() }).subscribe({
      next: (r) => { this.orders.update((l) => l.map((x) => (x.id === o.id ? { ...x, ...r, user: x.user } : x))); this.busy.set(''); this.api.ok('Order saved.'); },
      error: (e) => { this.busy.set(''); this.api.fail(e); },
    });
  }
  slip(o: any) {
    this.http.get(`${SITE.apiBase}/admin/orders/${o.id}/packing-slip`, { responseType: 'blob' }).subscribe({
      next: (b) => { const url = URL.createObjectURL(b); const a = document.createElement('a'); a.href = url; a.download = `packing-slip-${o.id.slice(0, 8)}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); },
      error: (e) => this.api.fail(e),
    });
  }
  refund(o: any) {
    this.busy.set(o.id);
    this.api.post<any>(`orders/${o.id}/refund`, {}).subscribe({
      next: (r) => { this.orders.update((l) => l.map((x) => (x.id === o.id ? { ...x, ...r, user: x.user } : x))); this.busy.set(''); this.confirming.set(''); this.api.ok('Refund sent. The items are back in stock.'); },
      error: (e) => { this.busy.set(''); this.api.fail(e); },
    });
  }
}
