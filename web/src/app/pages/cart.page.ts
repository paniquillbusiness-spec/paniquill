import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { Address, Order } from '../models';
import { SITE, hasDiscount, rupees } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="section">
      <div class="container">
        <h1>Your bag</h1>

        @if (placed(); as o) {
          <div class="notice">
            <h3>Thank you, your order is saved</h3>
            <p>Order reference: <strong>{{ o.id }}</strong><br>Total: {{ rupees(o.totalPaise) }}.<br>
              Online payment is added in the next phase, so this order is waiting for payment. We will contact you to complete it.</p>
            <a routerLink="/shop" class="btn">Keep shopping</a>
          </div>
        } @else if (cart.lines().length === 0) {
          <p>Your bag is empty. <a routerLink="/shop">Go to the shop</a></p>
        } @else {
          <div class="grid cols">
            <div class="stack">
              @for (l of cart.lines(); track l.productId) {
                <article class="card line">
                  <div>
                    <h3>{{ l.name }}</h3>
                    <p class="price">{{ rupees(l.unitPaise) }} <span class="was" [hidden]="!hasDiscount(l.mrpPaise, l.unitPaise)">{{ rupees(l.mrpPaise) }}</span></p>
                  </div>
                  <div class="row">
                    <button class="btn btn--ghost btn--sm" type="button" (click)="cart.setQty(l.productId, l.qty - 1)" aria-label="Decrease">−</button>
                    <strong>{{ l.qty }}</strong>
                    <button class="btn btn--ghost btn--sm" type="button" (click)="cart.setQty(l.productId, l.qty + 1)" aria-label="Increase">+</button>
                    <button class="btn btn--ghost btn--sm" type="button" (click)="cart.remove(l.productId)">Remove</button>
                  </div>
                </article>
              }

              <h2>Delivery address</h2>
              @if (!auth.loggedIn()) {
                <p class="notice"><a routerLink="/login" [queryParams]="{ next: '/cart' }">Log in or create an account</a> to place your order.</p>
              }
              <form class="form-grid" (ngSubmit)="place()" #f="ngForm">
                <label>Full name <input name="name" [(ngModel)]="address.name" required minlength="2"></label>
                <label>Phone <input name="phone" [(ngModel)]="address.phone" required pattern="[0-9+\\s-]{10,15}"></label>
                <label class="full">Address <input name="line1" [(ngModel)]="address.line1" required minlength="3"></label>
                <label>City <input name="city" [(ngModel)]="address.city" required></label>
                <label>State <input name="state" [(ngModel)]="address.state" required></label>
                <label>Pincode <input name="pincode" [(ngModel)]="address.pincode" required pattern="[1-9][0-9]{5}"></label>
                <div class="full">
                  @if (error()) { <p class="error">{{ error() }}</p> }
                  <button class="btn" type="submit" [disabled]="busy() || f.invalid || !auth.loggedIn()">
                    {{ busy() ? 'Placing order...' : 'Place order' }}
                  </button>
                </div>
              </form>
            </div>

            <aside class="card card--white summary">
              <h3>Price details</h3>
              @if (cart.mrpTotal() > cart.total()) {
                <p class="sum"><span>Total MRP</span><span>{{ rupees(cart.mrpTotal()) }}</span></p>
                <p class="sum"><span>Discount</span><span>−{{ rupees(cart.mrpTotal() - cart.total()) }}</span></p>
              }
              <p class="sum"><span>Shipping</span><span>Free</span></p>
              <p class="sum total"><span>Total</span><span>{{ rupees(cart.total()) }}</span></p>
              <p class="muted small">By placing the order you agree to our <a routerLink="/privacy">Terms and Privacy Policy</a>.</p>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .cols { grid-template-columns: 1.6fr 1fr; align-items: start; }
    .line { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .summary { position: sticky; top: 90px; }
    .sum { display: flex; justify-content: space-between; margin: 0 0 8px; }
    .total { font-weight: 500; font-size: 1.1rem; border-top: 1px solid var(--rose); padding-top: 10px; }
    .small { font-size: .8rem; }
    @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } .summary { position: static; } }
  `],
})
export class CartPage {
  readonly cart = inject(CartService);
  readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  readonly rupees = rupees;
  readonly hasDiscount = hasDiscount;

  address: Address = { name: '', phone: '', line1: '', city: '', state: '', pincode: '' };
  readonly busy = signal(false);
  readonly error = signal('');
  readonly placed = signal<Order | null>(null);

  place() {
    this.busy.set(true);
    this.error.set('');
    const items = this.cart.lines().map((l) => ({ productId: l.productId, qty: l.qty }));
    this.http.post<Order>(`${SITE.apiBase}/orders`, { items, address: this.address }).subscribe({
      next: (order) => {
        this.cart.clear();
        this.placed.set(order);
        this.busy.set(false);
      },
      error: (e: HttpErrorResponse) => {
        const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
        this.error.set(msg || 'Something went wrong. Please try again.');
        this.busy.set(false);
      },
    });
  }
}
