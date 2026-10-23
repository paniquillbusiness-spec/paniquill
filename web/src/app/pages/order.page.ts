import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { PayService } from '../pay.service';
import { InvoiceService } from '../invoice.service';
import { Order, Product } from '../models';
import { SITE, productImage, rupees } from '../site';

/** Order result (Figma Final Version "Order confirmation" 2998:474, Redesign v2 "Payment Failed" 3060:2306). */
@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="res">
      <div class="container in">
        @if (!order()) { <p class="muted center">{{ missing() ? 'We could not find that order.' : 'Loading…' }}</p> }
        @else {
          @let o = order()!;
          @if (o.status === 'pending') {
            <div class="msg fail" role="status">
              <span class="ic" aria-hidden="true">!</span>
              <h1>{{ result === 'cancelled' ? 'Payment cancelled' : 'Your payment did not go through' }}</h1>
              <p>{{ result === 'cancelled' ? 'You closed the payment window. Your order is saved, so you can pay whenever you are ready.' : 'No money was taken. You can try again, or choose another way to pay in the payment window.' }}</p>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              <div class="row c"><button class="btn" type="button" (click)="retry()" [disabled]="busy()" [class.is-loading]="busy()">Try again</button><a routerLink="/contact" [queryParams]="{ topic: 'orders' }" class="btn btn--ghost">Contact us</a></div>
            </div>
          } @else {
            @if (o.status === 'cancelled') {
              <h1 class="ttl">Order cancelled</h1>
              <p class="sub">@if (o.refundedPaise) { A refund of {{ rupees(o.refundedPaise) }} has been sent to your original payment method. } @else { This order was cancelled. }</p>
            } @else {
              <span class="tick" aria-hidden="true">✓</span>
              <h1 class="ttl">Thank you, your order is placed</h1>
              <p class="sub">Order #{{ o.id.slice(0, 8).toUpperCase() }}. A confirmation has been sent to your email.</p>
            }
            <article class="sum">
              @for (i of o.items; track i.productId) {
                <div class="item"><img [src]="img(i.productId)" alt="" width="64" height="64"><span><strong>{{ i.name }}</strong><small>Qty: {{ i.qty }}</small></span><span class="amt">{{ rupees(i.unitPaise * i.qty) }}</span></div>
              }
              @if (o.discountPaise) { <p class="line"><span>Discount ({{ o.couponCode }})</span><span>−{{ rupees(o.discountPaise!) }}</span></p> }
              @if (o.gstPaise) { <p class="line"><span>GST included</span><span>{{ rupees(o.gstPaise!) }}</span></p> }
              <p class="line total"><span>Total</span><span>{{ rupees(o.totalPaise) }}</span></p>
              <div class="cols">
                <div><p class="lbl">Delivering to</p>
                  @if (o.gift?.recipient; as g) { <p>{{ g.name }}, {{ g.line1 }}, {{ g.city }}, {{ g.state }} {{ g.pincode }}<br><span class="muted">A gift@if (o.gift?.message) { with your note }</span></p> }
                  @else { <p>{{ o.address.name }}, {{ o.address.line1 }}, {{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}</p> }</div>
                <div><p class="lbl">Payment</p><p>{{ o.status === 'cancelled' ? 'Cancelled' : 'Paid online with Razorpay' }}</p></div>
                <div><p class="lbl">Status</p><p class="cap">{{ statusText(o.status) }}</p>
                  @if (o.trackingId) { <p>{{ o.carrier || 'Courier' }} · <strong>{{ o.trackingId }}</strong></p> }</div>
              </div>
            </article>
            @if (o.status === 'paid' || o.status === 'shipped') {
              <div class="next">
                <h2>What happens next</h2>
                <ol>
                  <li [class.done]="true"><strong>We pack your order</strong><span>Carefully, by hand.</span></li>
                  <li [class.done]="o.status === 'shipped'"><strong>It ships</strong><span>You get the courier and tracking number by email.</span></li>
                  <li><strong>It arrives</strong><span>Free delivery across India.</span></li>
                </ol>
              </div>
            }
            <div class="row c">
              <a routerLink="/account/orders" class="btn">Track order</a>
              <a routerLink="/shop" class="btn btn--ghost">Continue shopping</a>
              <a routerLink="/hub" class="btn btn--ghost">Open Journal Hub</a>
              @if (o.status !== 'cancelled') { <button type="button" class="link-btn" (click)="inv.download(o.id)" [disabled]="inv.busy() === o.id">{{ inv.busy() === o.id ? 'Preparing…' : 'Download invoice' }}</button> }
            </div>
            @if (inv.error()) { <p class="error center" role="alert">{{ inv.error() }}</p> }
          }
        }
      </div>
    </section>
  `,
  styles: [`
    .res { padding-block: clamp(40px, 5vw, 70px); }
    .in { display: grid; justify-items: center; gap: 16px; text-align: center; max-width: 820px; }
    .tick { width: 76px; height: 76px; border-radius: 50%; background: var(--navy); color: #fff; display: grid; place-items: center; font-size: 1.8rem; }
    .ttl { margin: 0; font-size: clamp(1.9rem, 3vw, 2.6rem); } .sub { margin: 0; color: var(--muted); }
    .sum { width: 100%; border: 1px solid var(--rose); border-radius: 16px; padding: 20px 22px; display: grid; gap: 12px; text-align: left; }
    .item { display: grid; grid-template-columns: 64px 1fr auto; gap: 14px; align-items: center; }
    .item img { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; }
    .item strong { display: block; font-family: var(--font-head); font-size: 1.1rem; color: var(--navy); } .item small { color: var(--muted); }
    .amt { font-weight: 600; font-size: 1.05rem; }
    .line { display: flex; justify-content: space-between; margin: 0; font-size: .95rem; } .total { font-weight: 600; border-top: 1px solid var(--rose); padding-top: 10px; }
    .cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; border-top: 1px solid var(--rose); padding-top: 14px; }
    .cols p { margin: 0; font-size: .9rem; } .lbl { font-size: .7rem !important; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); margin-bottom: 4px !important; }
    .row.c { justify-content: center; align-items: center; }
    .next { width: 100%; text-align: left; } .next h2 { font-size: 1.4rem; margin: 6px 0 12px; }
    .next ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; counter-reset: s; }
    .next li { counter-increment: s; background: var(--peach); border-radius: 14px; padding: 12px 16px 12px 58px; position: relative; display: grid; }
    .next li::before { content: counter(s); position: absolute; left: 16px; top: 50%; transform: translateY(-50%); width: 30px; height: 30px; border-radius: 50%; background: #fff; color: var(--navy); display: grid; place-items: center; font-weight: 600; }
    .next li.done::before { content: '✓'; background: var(--navy); color: #fff; }
    .next strong { font-family: var(--font-head); color: var(--navy); } .next span { font-size: .85rem; color: var(--muted); }
    .msg { background: #fbe6e1; border-radius: 24px; padding: clamp(28px, 3vw, 40px); display: grid; gap: 12px; justify-items: center; width: 100%; max-width: 640px; }
    .msg h1 { margin: 0; font-size: 1.8rem; } .msg p { margin: 0; color: var(--navy); }
    .ic { width: 56px; height: 56px; border-radius: 50%; background: #fff; display: grid; place-items: center; color: #d4533b; font-weight: 700; font-size: 1.5rem; }
    @media (max-width: 600px) { .cols { grid-template-columns: minmax(0, 1fr); } .row.c .btn { width: 100%; } }
  `],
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
  private readonly products = signal<Product[]>([]);
  private readonly slugs = computed(() => new Map(this.products().map((p) => [p.id, p])));
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly result = this.route.snapshot.queryParamMap.get('result');
  constructor() {
    this.load();
    this.http.get<Product[]>(`${SITE.apiBase}/products`).subscribe({ next: (p) => this.products.set(p), error: () => undefined });
  }
  img(productId: string) { const p = this.slugs().get(productId); return p ? productImage(p) : '/images/home/journal.webp'; }
  statusText(s: string) { return ({ paid: 'Preparing your order', shipped: 'On its way', delivered: 'Delivered', cancelled: 'Cancelled' } as Record<string, string>)[s] ?? s; }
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
