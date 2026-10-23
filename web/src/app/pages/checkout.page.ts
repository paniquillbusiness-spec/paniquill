import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { PayService } from '../pay.service';
import { Address, Order } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="section">
      <div class="container stack stack--lg">
        <h1>Checkout</h1>
        <ol class="steps" aria-label="Checkout steps"><li class="on">1. Address</li><li class="on">2. Payment</li><li>3. Confirmation</li></ol>
        @if (cart.lines().length === 0) {
          <div class="card center stack" style="justify-items:center"><p>Your bag is empty.</p><a routerLink="/shop" class="btn">Go to the shop</a></div>
        } @else {
          <div class="cols">
            <form class="card card--white form-grid" (ngSubmit)="submit()" #f="ngForm">
              <h2 class="full">Delivery address</h2>
              <label class="field full"><span>Full name</span><input name="name" autocomplete="name" [(ngModel)]="a.name" required minlength="2"></label>
              <label class="field"><span>Phone</span><input type="tel" name="phone" autocomplete="tel" [(ngModel)]="a.phone" required pattern="[0-9+\\s-]{10,15}"></label>
              <label class="field"><span>Pincode</span><input name="pincode" inputmode="numeric" autocomplete="postal-code" [(ngModel)]="a.pincode" required pattern="[1-9][0-9]{5}"></label>
              <label class="field full"><span>Address</span><input name="line1" autocomplete="address-line1" [(ngModel)]="a.line1" required minlength="3"></label>
              <label class="field"><span>City</span><input name="city" autocomplete="address-level2" [(ngModel)]="a.city" required></label>
              <label class="field"><span>State</span><input name="state" autocomplete="address-level1" [(ngModel)]="a.state" required></label>
              <div class="full stack">
                @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
                @if (pendingId()) { <p class="notice">Your order is saved. <a [routerLink]="['/order', pendingId()]">View it</a></p> }
                <button class="btn" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">Pay {{ rupees(q().totalPaise) }}</button>
                <p class="small muted">Payments are processed securely by Razorpay. By paying you agree to our <a routerLink="/terms">Terms</a> and <a routerLink="/privacy">Privacy Policy</a>.</p>
              </div>
            </form>
            <aside class="card card--white stack sum">
              <h3>Order summary</h3>
              @for (l of cart.lines(); track l.productId) { <p class="row2"><span>{{ l.qty }} × {{ l.name }}</span><span>{{ rupees(l.unitPaise * l.qty) }}</span></p> }
              <form class="code" (submit)="$event.preventDefault(); applyCode(cd.value)">
                <label class="field"><span>Discount code</span>
                  <span class="row"><input #cd name="code" autocomplete="off" autocapitalize="characters" maxlength="30" [value]="code()"><button class="btn btn--sm btn--ghost" type="submit" [disabled]="checking()">{{ checking() ? 'Checking…' : 'Apply' }}</button></span></label>
                @if (codeError()) { <p class="error" role="alert">{{ codeError() }}</p> }
                @if (code() && !codeError()) { <p class="small muted">Code {{ code() }} applied. <button type="button" class="linkbtn" (click)="clearCode()">Remove</button></p> }
              </form>
              <p class="row2"><span>Shipping</span><span>Free</span></p>
              @if (q().discountPaise) { <p class="row2"><span>Discount</span><span>−{{ rupees(q().discountPaise) }}</span></p> }
              @if (q().gstPaise) { <p class="row2"><span>GST ({{ q().gstPercent }}%)</span><span>{{ rupees(q().gstPaise) }}</span></p> }
              <p class="row2 total"><span>Total</span><span>{{ rupees(q().totalPaise) }}</span></p>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .steps { list-style: none; display: flex; gap: 8px; padding: 0; margin: 0; flex-wrap: wrap; } .steps li { background: var(--peach); border-radius: 999px; padding: 6px 16px; font-size: .85rem; } .steps li.on { background: var(--navy); color: #fff; }
    .cols { display: grid; grid-template-columns: 1.6fr 1fr; gap: 28px; align-items: start; } .sum { position: sticky; top: 90px; }
 .code { display: grid; gap: 6px; } .code .row { flex-wrap: nowrap; } .code input { flex: 1; min-width: 0; text-transform: uppercase; }
    .linkbtn { background: none; border: 0; padding: 0; min-height: 44px; color: var(--navy); text-decoration: underline; cursor: pointer; font: inherit; }
    .row2 { display: flex; justify-content: space-between; gap: 12px; margin: 0; } .total { font-weight: 500; border-top: 1px solid var(--rose); padding-top: 10px; } .small { font-size: .85rem; margin: 0; } h2 { font-size: 1.5rem; margin: 0; }
    @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } .sum { position: static; order: -1; } }
  `],
})
export class CheckoutPage {
  readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly pay = inject(PayService);
  private readonly router = inject(Router);
  readonly rupees = rupees;
  a: Address = { name: '', phone: '', line1: '', city: '', state: '', pincode: '' };
  readonly busy = signal(false); readonly error = signal(''); readonly pendingId = signal('');

  readonly code = signal(''); readonly codeError = signal(''); readonly checking = signal(false);
  readonly q = signal({ subtotalPaise: 0, discountPaise: 0, gstPaise: 0, gstPercent: 0, totalPaise: this.cart.total() });

  private refresh(code: string) {
    this.checking.set(true);
    this.http.post<any>(`${SITE.apiBase}/settings/quote`, { code, subtotalPaise: this.cart.total() }).subscribe({
      next: (r) => { this.q.set(r); this.code.set(r.couponCode ?? ''); this.codeError.set(''); this.checking.set(false); },
      error: (e: HttpErrorResponse) => {
        this.codeError.set(code ? (e.error?.message || 'That discount code is not valid') : '');
        this.checking.set(false);
        if (code) this.refreshPlain();
      },
    });
  }
  private refreshPlain() { this.http.post<any>(`${SITE.apiBase}/settings/quote`, { subtotalPaise: this.cart.total() }).subscribe((r) => this.q.set(r)); }
  applyCode(v: string) { const c = v.trim(); if (!c) { this.clearCode(); return; } this.refresh(c); }
  clearCode() { this.code.set(''); this.codeError.set(''); this.refresh(''); }

  constructor() { this.refresh(''); this.auth.ensureUser().subscribe((u) => { if (u && !this.a.name) this.a.name = u.name; }); }

  submit() {
    this.busy.set(true); this.error.set('');
    const items = this.cart.lines().map((l) => ({ productId: l.productId, qty: l.qty }));
    const go = async (order: Order) => {
      this.pendingId.set(order.id);
      try {
        const who = { name: this.a.name, phone: this.a.phone, email: this.auth.user()?.email ?? '' };
        const r = await this.pay.pay(order.id, who);
        if (r === 'paid') { this.cart.clear(); this.router.navigate(['/order', order.id]); }
        else this.router.navigate(['/order', order.id], { queryParams: { result: r } });
      } catch (e) { this.error.set((e as Error).message); this.busy.set(false); }
    };
    this.http.post<Order>(`${SITE.apiBase}/orders`, { items, address: this.a, couponCode: this.code() || undefined }).subscribe({
      next: (o) => go(o),
      error: (e: HttpErrorResponse) => { const m = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message; this.error.set(m || 'Something went wrong. Please try again.'); this.busy.set(false); },
    });
  }
}
