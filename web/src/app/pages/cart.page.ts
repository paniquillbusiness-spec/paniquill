import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../cart.service';
import { hasDiscount, productImage, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section">
      <div class="container stack stack--lg">
        <h1>Your bag</h1>
        @if (cart.lines().length === 0) {
          <div class="card center stack" style="justify-items:center"><h3>Your bag is empty</h3><p>Looks like you have not added anything yet.</p><a routerLink="/shop" class="btn">Go to the shop</a></div>
        } @else {
          <div class="cols">
            <div class="stack">
              @for (l of cart.lines(); track l.productId) {
                <article class="card card--white line">
                  <img [src]="img(l)" [alt]="l.name" loading="lazy">
                  <div class="stack">
                    <h3><a [routerLink]="['/shop', l.slug]">{{ l.name }}</a></h3>
                    <p class="price m0">{{ rupees(l.unitPaise) }} <span class="was" [hidden]="!hasDiscount(l.mrpPaise, l.unitPaise)">{{ rupees(l.mrpPaise) }}</span></p>
                    <div class="row">
                      <button class="btn btn--ghost btn--sm" type="button" (click)="cart.setQty(l.productId, l.qty - 1)" aria-label="Decrease quantity">−</button>
                      <strong aria-live="polite">{{ l.qty }}</strong>
                      <button class="btn btn--ghost btn--sm" type="button" (click)="cart.setQty(l.productId, l.qty + 1)" aria-label="Increase quantity">+</button>
                      <button class="link-btn rm" type="button" (click)="cart.remove(l.productId)">Remove</button>
                    </div>
                  </div>
                </article>
              }
            </div>
            <aside class="card summary stack">
              <h3>Order summary</h3>
              @if (cart.mrpTotal() > cart.total()) {
                <p class="sum"><span>Total MRP</span><span>{{ rupees(cart.mrpTotal()) }}</span></p>
                <p class="sum"><span>Discount</span><span>−{{ rupees(cart.mrpTotal() - cart.total()) }}</span></p>
              }
              <p class="sum"><span>Shipping</span><span>Free</span></p>
              <p class="sum total"><span>Total</span><span>{{ rupees(cart.total()) }}</span></p>
              <a routerLink="/checkout" class="btn btn--block">Proceed to checkout</a>
              <a routerLink="/shop" class="center small">Continue shopping</a>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .rm { color: #d4533b; }
    .cols { display: grid; grid-template-columns: 1.6fr 1fr; gap: 28px; align-items: start; }
    .line { display: grid; grid-template-columns: 110px 1fr; gap: 16px; align-items: center; } .line img { width: 110px; aspect-ratio: 1; object-fit: cover; border-radius: 12px; background: var(--cream); }
    .line h3 { font-size: 1.2rem; margin: 0; } .line a { text-decoration: none; } .m0 { margin: 0; }
    .summary { position: sticky; top: 90px; } .sum { display: flex; justify-content: space-between; margin: 0; }
    .total { font-weight: 500; font-size: 1.1rem; border-top: 1px solid var(--rose); padding-top: 10px; } .small { font-size: .9rem; }
    @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } .summary { position: static; } }
    @media (max-width: 480px) { .line { grid-template-columns: 80px 1fr; } .line img { width: 80px; } }
  `],
})
export class CartPage {
  readonly cart = inject(CartService);
  readonly rupees = rupees; readonly hasDiscount = hasDiscount;
  img(l: { slug: string }) { return productImage(l); }
}
