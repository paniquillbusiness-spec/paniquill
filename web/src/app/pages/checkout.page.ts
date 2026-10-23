import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { PayService } from '../pay.service';
import { Address, Order } from '../models';
import { SITE, productImage, rupees } from '../site';

/** Checkout (Figma Final Version "Checkout page" 2998:329). Prices are always worked out again on the server. */
@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="co">
      <div class="container">
        <h1 class="sr-only">Checkout</h1>
        <ol class="steps" aria-label="Checkout steps"><li><a routerLink="/cart">Bag</a></li><li class="on" aria-current="step">Address</li><li>Payment</li></ol>
        @if (cart.lines().length === 0) {
          <div class="empty"><p>Your bag is empty.</p><a routerLink="/shop" class="btn">Go to the shop</a></div>
        } @else {
          <form class="cols" (ngSubmit)="submit()" #f="ngForm">
            <div class="left">
              <fieldset class="box">
                <legend><h2>Delivery address</h2></legend>
                <div class="grid2">
                  <label class="field"><span>Full name</span><input name="name" autocomplete="name" [(ngModel)]="a.name" required minlength="2" placeholder="Your full name"></label>
                  <label class="field"><span>Phone</span><input type="tel" name="phone" autocomplete="tel" [(ngModel)]="a.phone" required pattern="[0-9+\\s-]{10,15}" placeholder="10-digit mobile number"></label>
                </div>
                <label class="field"><span>Address</span><input name="line1" autocomplete="address-line1" [(ngModel)]="a.line1" required minlength="3" placeholder="House no., street, area"></label>
                <div class="grid3">
                  <label class="field"><span>City</span><input name="city" autocomplete="address-level2" [(ngModel)]="a.city" required placeholder="City"></label>
                  <label class="field"><span>State</span><input name="state" autocomplete="address-level1" [(ngModel)]="a.state" required placeholder="State"></label>
                  <label class="field"><span>{{ a.country === 'IN' ? 'Pincode' : 'Postcode' }}</span><input name="pincode" autocomplete="postal-code" [attr.inputmode]="a.country === 'IN' ? 'numeric' : null" [(ngModel)]="a.pincode" required [pattern]="a.country === 'IN' ? '[1-9][0-9]{5}' : '[A-Za-z0-9 -]{2,10}'" [placeholder]="a.country === 'IN' ? '6-digit pincode' : 'Postcode'"></label>
                </div>
                @if (countries().length > 1) {
                  <label class="field"><span>Country</span><select name="country" autocomplete="country" [(ngModel)]="a.country">@for (c of countries(); track c.code) { <option [value]="c.code">{{ c.name }}</option> }</select></label>
                } @else { <p class="hint">We currently deliver within India only. Shipping is free.</p> }
              </fieldset>

              @if (giftable()) {
                <fieldset class="box gift" [class.on]="isGift">
                  <legend class="sr-only">Gift options</legend>
                  <label class="gift-h"><input type="checkbox" name="isGift" [(ngModel)]="isGift"><h2>Buying for a loved one?</h2></label>
                  <p class="hint">Add a gift message and a separate recipient address. You can hide prices on the packing slip.</p>
                  @if (isGift) {
                    <label class="field"><span>Gift message (optional)</span><textarea name="gmsg" rows="3" maxlength="300" [(ngModel)]="giftMessage" placeholder="Write a short note for the box"></textarea></label>
                    <label class="check"><input type="checkbox" name="hide" [(ngModel)]="hidePrices"> Hide prices on the packing slip</label>
                    <label class="check"><input type="checkbox" name="sendElse" [(ngModel)]="sendElsewhere"> Send it to someone else's address</label>
                    @if (sendElsewhere) {
                      <div class="grid2">
                        <label class="field"><span>Recipient's name</span><input name="rname" autocomplete="off" [(ngModel)]="r.name" required minlength="2"></label>
                        <label class="field"><span>Recipient's phone</span><input type="tel" name="rphone" autocomplete="off" [(ngModel)]="r.phone" required pattern="[0-9+\\s-]{10,15}"></label>
                      </div>
                      <label class="field"><span>Recipient's address</span><input name="rline1" autocomplete="off" [(ngModel)]="r.line1" required minlength="3"></label>
                      <div class="grid3">
                        <label class="field"><span>City</span><input name="rcity" autocomplete="off" [(ngModel)]="r.city" required></label>
                        <label class="field"><span>State</span><input name="rstate" autocomplete="off" [(ngModel)]="r.state" required></label>
                        <label class="field"><span>{{ r.country === 'IN' ? 'Pincode' : 'Postcode' }}</span><input name="rpin" autocomplete="off" [(ngModel)]="r.pincode" required [pattern]="r.country === 'IN' ? '[1-9][0-9]{5}' : '[A-Za-z0-9 -]{2,10}'"></label>
                      </div>
                      @if (countries().length > 1) {
                        <label class="field"><span>Country</span><select name="rcountry" [(ngModel)]="r.country">@for (c of countries(); track c.code) { <option [value]="c.code">{{ c.name }}</option> }</select></label>
                      }
                    }
                  }
                </fieldset>
              }

              <div class="box">
                <h2>Payment</h2>
                <p class="hint">Pay securely with Razorpay: UPI, cards, netbanking or wallets. You choose in the secure payment window. No cash on delivery.</p>
              </div>
            </div>

            <aside class="sum">
              <p class="sum-h">Price details ({{ cart.count() }} item{{ cart.count() === 1 ? '' : 's' }})</p>
              @for (l of cart.lines(); track l.productId) {
                <div class="line"><img [src]="img(l)" alt="" width="64" height="64"><span><strong>{{ l.name }}</strong><small>Qty: {{ l.qty }}</small></span><span>{{ rupees(l.unitPaise * l.qty) }}</span></div>
              }
              <div class="code">
                <label class="field"><span>Discount code</span>
                  <span class="row"><input #cd name="code" autocomplete="off" autocapitalize="characters" maxlength="30" [value]="code()" (keydown.enter)="$event.preventDefault(); applyCode(cd.value)"><button class="btn btn--sm btn--ghost" type="button" (click)="applyCode(cd.value)" [disabled]="checking()">{{ checking() ? 'Checking…' : 'Apply' }}</button></span></label>
                @if (codeError()) { <p class="error" role="alert">{{ codeError() }}</p> }
                @if (code() && !codeError()) { <p class="small">Code {{ code() }} applied. <button type="button" class="linkbtn" (click)="clearCode()">Remove</button></p> }
              </div>
              <p class="row2"><span>Total MRP</span><span>{{ rupees(cart.mrpTotal()) }}</span></p>
              @if (cart.mrpTotal() > cart.total()) { <p class="row2"><span>Discount on MRP</span><span>−{{ rupees(cart.mrpTotal() - cart.total()) }}</span></p> }
              @if (q().discountPaise) { <p class="row2"><span>Code discount</span><span>−{{ rupees(q().discountPaise) }}</span></p> }
              <p class="row2"><span>Shipping</span><span>Free</span></p>
              @if (q().gstPaise) { <p class="row2"><span>GST ({{ q().gstPercent }}%)</span><span>{{ rupees(q().gstPaise) }}</span></p> }
              <p class="row2 total"><span>Total Amount</span><span>{{ rupees(q().totalPaise) }}</span></p>
              @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
              @if (pendingId()) { <p class="small">Your order is saved. <a [routerLink]="['/order', pendingId()]">View it</a></p> }
              <button class="btn pay" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">PAY {{ rupees(q().totalPaise) }}</button>
              <p class="small muted">By placing the order, you agree to our <a routerLink="/terms">Terms of Use</a> and <a routerLink="/privacy">Privacy Policy</a>.</p>
            </aside>
          </form>
        }
      </div>
    </section>
  `,
  styles: [`
    .co { padding-block: 22px clamp(40px, 4vw, 60px); }
    .steps { list-style: none; display: flex; justify-content: center; gap: 0; padding: 0 0 16px; margin: 0 0 28px; border-bottom: 1px solid var(--rose); font-size: .8rem; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
    .steps li { display: flex; align-items: center; } .steps li + li::before { content: ''; width: clamp(40px, 8vw, 110px); border-top: 1.5px dashed #c9bfb8; margin: 0 14px; }
    .steps li.on { color: var(--navy); font-weight: 600; } .steps a { color: inherit; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } .steps a:hover { text-decoration: underline; }
    .cols { display: grid; grid-template-columns: minmax(0, 1.73fr) minmax(0, 1fr); gap: 30px; align-items: start; }
    .left { display: grid; gap: 22px; }
    .box { border: 1px solid var(--rose); border-radius: 20px; padding: 24px 26px; margin: 0; display: grid; gap: 14px; min-width: 0; }
    .box legend { padding: 0; float: left; width: 100%; } .box h2 { font-size: 1.6rem; margin: 0; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; } .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .field input, .field select, .field textarea { background: var(--grey); border: 0; }
    .hint { margin: 0; font-size: .85rem; color: var(--muted); }
    .gift { background: #fdf0ee; border-color: #f1c9c2; } .gift .field input, .gift .field textarea { background: #fff; }
    .gift-h { display: flex; gap: 12px; align-items: center; cursor: pointer; min-height: 44px; } .gift-h h2 { font-size: 1.3rem; } .gift-h input { width: 22px; height: 22px; }
    .check { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: .95rem; } .check input { width: 20px; height: 20px; }
    .sum { border: 1px solid var(--rose); border-radius: 20px; padding: 22px; display: grid; gap: 10px; position: sticky; top: 90px; }
    .sum-h { margin: 0; font-size: .75rem; font-weight: 600; text-transform: uppercase; color: var(--muted); }
    .line { display: grid; grid-template-columns: 64px 1fr auto; gap: 12px; align-items: center; } .line img { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; }
    .line strong { display: block; color: var(--navy); font-size: .95rem; } .line small { color: var(--muted); }
    .code { display: grid; gap: 6px; } .code .row { flex-wrap: nowrap; } .code input { flex: 1; min-width: 0; text-transform: uppercase; }
    .linkbtn { background: none; border: 0; padding: 0; min-height: 44px; color: var(--navy); text-decoration: underline; cursor: pointer; font: inherit; }
    .row2 { display: flex; justify-content: space-between; gap: 12px; margin: 0; font-size: .95rem; } .total { font-weight: 600; border-top: 1px solid var(--rose); padding-top: 10px; }
    .pay { background: #f3546f; border-color: #f3546f; width: 100%; font-weight: 600; } .pay:hover:not(:disabled) { background: #e2405c; }
    .small { font-size: .8rem; margin: 0; }
    .empty { display: grid; gap: 12px; justify-items: center; padding: 40px 0; }
    @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } .sum { position: static; } }
    @media (max-width: 600px) { .grid2, .grid3 { grid-template-columns: minmax(0, 1fr); } .box { padding: 20px 16px; } }
  `],
})
export class CheckoutPage {
  readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly pay = inject(PayService);
  private readonly router = inject(Router);
  readonly rupees = rupees;
  a: Address = { name: '', phone: '', line1: '', city: '', state: '', pincode: '', country: 'IN' };
  r: Address = { name: '', phone: '', line1: '', city: '', state: '', pincode: '', country: 'IN' };
  isGift = false; giftMessage = ''; hidePrices = false; sendElsewhere = false;
  readonly busy = signal(false); readonly error = signal(''); readonly pendingId = signal('');
  readonly countries = signal<{ code: string; name: string }[]>([{ code: 'IN', name: 'India' }]);
  /** Gift options are offered with Care in a Box (and the bundle that contains it). */
  readonly giftable = computed(() => this.cart.lines().some((l) => /box|bundle/.test(l.slug)));

  readonly code = signal(''); readonly codeError = signal(''); readonly checking = signal(false);
  readonly q = signal({ subtotalPaise: 0, discountPaise: 0, gstPaise: 0, gstPercent: 0, totalPaise: this.cart.total() });

  img(l: { slug: string }) { return productImage({ slug: l.slug }); }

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

  constructor() {
    this.refresh('');
    this.auth.ensureUser().subscribe((u) => { if (u && !this.a.name) this.a.name = u.name; });
    this.http.get<{ shipCountries?: { code: string; name: string }[] }>(`${SITE.apiBase}/settings/public`).subscribe((s) => { if (s.shipCountries?.length) this.countries.set(s.shipCountries); });
  }

  submit() {
    this.busy.set(true); this.error.set('');
    const items = this.cart.lines().map((l) => ({ productId: l.productId, qty: l.qty }));
    const gift = this.giftable() && this.isGift ? { message: this.giftMessage.trim() || undefined, hidePrices: this.hidePrices, recipient: this.sendElsewhere ? this.r : undefined } : undefined;
    const go = async (order: Order) => {
      this.pendingId.set(order.id);
      try {
        const who = { name: this.a.name, phone: this.a.phone, email: this.auth.user()?.email ?? '' };
        const r = await this.pay.pay(order.id, who);
        if (r === 'paid') { this.cart.clear(); this.router.navigate(['/order', order.id]); }
        else this.router.navigate(['/order', order.id], { queryParams: { result: r } });
      } catch (e) { this.error.set((e as Error).message); this.busy.set(false); }
    };
    this.http.post<Order>(`${SITE.apiBase}/orders`, { items, address: this.a, gift, couponCode: this.code() || undefined }).subscribe({
      next: (o) => go(o),
      error: (e: HttpErrorResponse) => { const m = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message; this.error.set(m || 'Something went wrong. Please try again.'); this.busy.set(false); },
    });
  }
}
