import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { PayService } from '../pay.service';
import { InvoiceService } from '../invoice.service';
import { Order } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        @if (!order()) { <p class="muted center">{{ missing() ? 'We could not find that order.' : 'Loading…' }}</p> }
        @else {
          @if (order()!.status === 'pending') {
            <h1>{{ result === 'cancelled' ? 'Payment cancelled' : 'Payment not completed' }}</h1>
            <p>{{ result === 'failed' ? 'Your payment did not go through. You have not been charged for a failed attempt.' : 'Your order is saved but not paid yet.' }}</p>
          } @else if (order()!.status === 'cancelled') { <h1>Order cancelled</h1> }
          @else { <h1>Thank you, your order is confirmed</h1><p>We have emailed your confirmation. We will email you again when it ships.</p> }
          <article class="card card--white stack">
            <div class="row between"><strong>Order {{ order()!.id.slice(0, 8) }}</strong><span class="tag">{{ order()!.status }}</span></div>
            @for (i of order()!.items; track i.productId) { <p class="m0">{{ i.qty }} × {{ i.name }}</p> }
            @if (order()!.discountPaise) { <p class="small muted m0">Discount ({{ order()!.couponCode }}): −{{ rupees(order()!.discountPaise!) }}</p> }
            @if (order()!.gstPaise) { <p class="small muted m0">GST included: {{ rupees(order()!.gstPaise!) }}</p> }
            @if (order()!.trackingId) { <p class="small m0">Courier: {{ order()!.carrier || 'see tracking' }} · Tracking number: <strong>{{ order()!.trackingId }}</strong></p> }
            <p class="price m0">{{ rupees(order()!.totalPaise) }}</p>
            <p class="small muted m0">Delivering to {{ order()!.address.name }}, {{ order()!.address.line1 }}, {{ order()!.address.city }} {{ order()!.address.pincode }}</p>
          </article>
          @if (order()!.status === 'pending') {
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <div class="row"><button class="btn" type="button" (click)="retry()" [disabled]="busy()" [class.is-loading]="busy()">Try payment again</button><a routerLink="/contact" [queryParams]="{ topic: 'orders' }" class="btn btn--ghost">Need help?</a></div>
          } @else { <div class="row"><a routerLink="/shop" class="btn">Keep shopping</a><a routerLink="/account/orders" class="btn btn--ghost">My orders</a>
            <button type="button" class="btn btn--ghost" (click)="inv.download(order()!.id)" [disabled]="inv.busy() === order()!.id">{{ inv.busy() === order()!.id ? 'Preparing…' : 'Download invoice' }}</button></div>
            @if (inv.error()) { <p class="error" role="alert">{{ inv.error() }}</p> } }
        }
      </div>
    </section>
  `,
  styles: [`.between { justify-content: space-between; } .m0 { margin: 0; } .small { font-size: .9rem; }`],
})
export class OrderPage {
  readonly inv = inject(InvoiceService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly pay = inject(PayService);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  readonly rupees = rupees;
  readonly order = signal<Order | null>(null); readonly missing = signal(false); readonly busy = signal(false); readonly error = signal('');
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly result = this.route.snapshot.queryParamMap.get('result');
  constructor() { this.load(); }
  load() {
    this.http.get<Order>(`${SITE.apiBase}/orders/${this.id}`).subscribe({
      next: (o) => { this.order.set(o); if (o.status !== 'pending') this.cart.clear(); },
      error: () => this.missing.set(true),
    });
  }
  async retry() {
    const o = this.order(); if (!o) return;
    this.busy.set(true); this.error.set('');
    try {
      const r = await this.pay.pay(o.id, { name: o.address.name, phone: o.address.phone, email: this.auth.user()?.email ?? '' });
      if (r === 'paid') this.load(); else this.error.set(r === 'failed' ? 'Payment failed. Please try again.' : '');
    } catch (e) { this.error.set((e as Error).message); }
    this.busy.set(false);
  }
}
