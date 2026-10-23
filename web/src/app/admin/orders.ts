import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AdminApi } from './admin-api';
import { SITE, rupees } from '../site';

/** Orders (Figma Redesign v2 "Admin / Orders" 3053:1355): filter, list, then edit one order at a time. */
@Component({
  standalone: true,
  imports: [DatePipe, FormsModule, TitleCasePipe],
  template: `
    <div class="adm-head"><div><h2>Orders</h2><p class="muted sub">Change status and add shipping details</p></div></div>
    <div class="row filters" role="group" aria-label="Filter orders">
      @for (f of filters; track f) { <button type="button" class="chip" [class.active]="filter() === f" (click)="filter.set(f)">{{ f === 'all' ? 'All' : f }} ({{ count(f) }})</button> }
    </div>

    <div class="panel">
      <h3>{{ filter() === 'all' ? 'All orders' : (filter() | titlecase) + ' orders' }}</h3>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th><span class="sr-only">Open</span></th></tr></thead>
          <tbody>
            @for (o of shown(); track o.id) {
              <tr [class.sel]="open()?.id === o.id">
                <td>#{{ o.id.slice(0, 8).toUpperCase() }}@if (o.gift) { <br><span class="gift">Gift</span> }</td>
                <td>{{ o.createdAt | date: 'd MMM, h:mm a' }}</td>
                <td>{{ o.user?.name || o.address.name }}<br><span class="muted">{{ o.user?.email }}</span></td>
                <td>@for (i of o.items; track i.productId) { {{ i.qty }} × {{ i.name }}<br> }</td>
                <td>{{ rupees(o.totalPaise) }}</td>
                <td><span [class]="'pill ' + o.status">{{ o.status }}</span></td>
                <td><button type="button" class="btn btn--sm btn--ghost" (click)="select(o)" [attr.aria-expanded]="open()?.id === o.id">{{ open()?.id === o.id ? 'Close' : 'Open' }}</button></td>
              </tr>
            } @empty { <tr><td colspan="7" class="muted">No orders here.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    @if (open(); as o) {
      <div class="panel editor" id="order-editor">
        <h3>Order #{{ o.id.slice(0, 8).toUpperCase() }}: status and shipping</h3>
        <div class="info">
          <div><p class="lbl">Ship to</p>
            @if (o.gift?.recipient; as g) { <p>{{ g.name }}, {{ g.line1 }}, {{ g.city }}, {{ g.state }} {{ g.pincode }}@if (g.country && g.country !== 'IN') { , {{ g.country }} }<br>{{ g.phone }}<br><span class="muted">Gift, bought by {{ o.address.name }}</span></p> }
            @else { <p>{{ o.address.name }}, {{ o.address.line1 }}, {{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}@if (o.address.country && o.address.country !== 'IN') { , {{ o.address.country }} }<br>{{ o.address.phone }}</p> }</div>
          @if (o.gift) { <div><p class="lbl">Gift</p><p>@if (o.gift.message) { “{{ o.gift.message }}” } @else { No message }<br>{{ o.gift.hidePrices ? 'No prices on the packing slip' : 'Prices shown on the slip' }}</p></div> }
          <div><p class="lbl">Money</p><p>{{ rupees(o.totalPaise) }}@if (o.discountPaise) { <br><span class="muted">discount {{ rupees(o.discountPaise) }} ({{ o.couponCode }})</span> }@if (o.gstPaise) { <br><span class="muted">incl. GST {{ rupees(o.gstPaise) }}</span> }</p></div>
        </div>
        <div class="fields">
          <label class="field"><span>Status</span><select [(ngModel)]="edit.status">@for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }</select></label>
          <label class="field"><span>Courier</span><input [(ngModel)]="edit.carrier" maxlength="60" placeholder="For example Delhivery"></label>
          <label class="field"><span>Tracking number</span><input [(ngModel)]="edit.trackingId" maxlength="80"></label>
        </div>
        <div class="row">
          <button type="button" class="btn" [disabled]="busy() === o.id" [class.is-loading]="busy() === o.id" (click)="save(o)">Save changes</button>
          @if (o.status === 'paid') { <button type="button" class="btn btn--ghost" (click)="markShipped(o)">Mark as shipped</button> }
          @if (o.status === 'shipped') { <button type="button" class="btn btn--ghost" (click)="markDelivered(o)">Mark as delivered</button> }
          <button type="button" class="btn btn--ghost" (click)="slip(o)">Packing slip (PDF)</button>
        </div>
        <p class="muted tiny">Saving as "shipped" emails the customer the courier and tracking details. Mark it "delivered" when it arrives: that starts the 7-day returns window and lets the customer write a review.</p>
        @if (o.refundedAt) {
          <p class="muted">Refunded {{ rupees(o.refundedPaise) }} on {{ o.refundedAt | date: 'mediumDate' }}.</p>
        } @else if (['paid', 'shipped', 'delivered'].includes(o.status) && o.paymentRef) {
          @if (confirming() === o.id) {
            <p>Refund {{ rupees(o.totalPaise) }} to the customer and cancel this order? This cannot be undone.</p>
            <div class="row"><button type="button" class="btn btn--danger" [disabled]="busy() === o.id" (click)="refund(o)">Yes, refund now</button><button type="button" class="btn btn--ghost" (click)="confirming.set('')">Keep order</button></div>
          } @else { <div><button type="button" class="link-btn" (click)="confirming.set(o.id)">Refund order…</button></div> }
        }
      </div>
    }
  `,
  styles: [`
    :host { display: grid; gap: 16px; }
    .sub { margin: 4px 0 0; font-size: .85rem; } .filters { margin: 4px 0 4px; } .filters .chip { text-transform: capitalize; }
    .panel { background: #fff; border: 1px solid var(--rose); border-radius: 14px; padding: 18px 20px; display: grid; gap: 12px; }
    .panel h3 { margin: 0; font-size: 1.15rem; }
    tr.sel td { background: var(--peach); }
    .pill { border-radius: 999px; padding: 2px 10px; font-size: .75rem; background: #eee; text-transform: capitalize; white-space: nowrap; }
    .pill.paid { background: #dcefe2; } .pill.shipped { background: #dde7f5; } .pill.delivered { background: #d8d5b0; } .pill.pending { background: #f6e3cf; } .pill.cancelled { background: #f6d7d2; }
    .gift { font-size: .7rem; background: #fbe6e1; border-radius: 999px; padding: 1px 8px; }
    .info { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
    .info p { margin: 0; font-size: .9rem; } .lbl { font-size: .7rem !important; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin-bottom: 4px !important; }
    .fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .tiny { font-size: .8rem; margin: 0; }
    @media (max-width: 700px) { .fields { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class OrdersAdmin {
  private readonly api = inject(AdminApi);
  private readonly http = inject(HttpClient);
  readonly orders = signal<any[]>([]);
  readonly busy = signal(''); readonly confirming = signal('');
  readonly rupees = rupees;
  readonly statuses = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  readonly filters = ['all', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  readonly filter = signal('all');
  readonly open = signal<any | null>(null);
  edit = { status: '', carrier: '', trackingId: '' };
  readonly shown = computed(() => this.orders().filter((o) => this.filter() === 'all' || o.status === this.filter()));
  constructor() { this.load(); }
  load() { this.api.get<any[]>('orders').subscribe({ next: (r) => { this.orders.set(r); const o = this.open(); if (o) this.open.set(r.find((x) => x.id === o.id) ?? null); }, error: (e) => this.api.fail(e) }); }
  count(f: string) { return f === 'all' ? this.orders().length : this.orders().filter((o) => o.status === f).length; }
  select(o: any) {
    if (this.open()?.id === o.id) { this.open.set(null); return; }
    this.open.set(o); this.confirming.set('');
    this.edit = { status: o.status, carrier: o.carrier ?? '', trackingId: o.trackingId ?? '' };
    setTimeout(() => document.getElementById('order-editor')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }
  markShipped(o: any) { this.edit.status = 'shipped'; this.save(o); }
  markDelivered(o: any) { this.edit.status = 'delivered'; this.save(o); }
  save(o: any) {
    this.busy.set(o.id);
    this.api.patch<any>(`orders/${o.id}/status`, { status: this.edit.status, carrier: this.edit.carrier.trim(), trackingId: this.edit.trackingId.trim() }).subscribe({
      next: (r) => { const merged = { ...o, ...r, user: o.user }; this.orders.update((l) => l.map((x) => (x.id === o.id ? merged : x))); this.open.set(merged); this.busy.set(''); this.api.ok('Order saved.'); },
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
      next: (r) => { const merged = { ...o, ...r, user: o.user }; this.orders.update((l) => l.map((x) => (x.id === o.id ? merged : x))); this.open.set(merged); this.busy.set(''); this.confirming.set(''); this.api.ok('Refund sent. The items are back in stock.'); },
      error: (e) => { this.busy.set(''); this.api.fail(e); },
    });
  }
}
