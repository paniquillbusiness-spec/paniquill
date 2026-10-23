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
        <h1 [class.sr-only]="cart.lines().length === 0">Your bag</h1>
        @if (cart.lines().length === 0) {
          <div class="empty">
            <span class="eic" aria-hidden="true"><img src="/icons/bag.svg" alt="" width="30" height="30"></span>
            <h2>Your bag is empty</h2>
            <p>Nothing here yet. Have a look at the journal and the Care in a Box.</p>
            <div class="row"><a routerLink="/shop" class="btn">Go to shop</a><a routerLink="/hub/anxiety-meter" class="btn btn--ghost">Take the Anxiety Meter</a></div>
          </div>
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
    .empty { max-width: 640px; margin: 0 auto; background: var(--peach); border-radius: 24px; padding: clamp(28px, 3vw, 40px); display: grid; gap: 12px; justify-items: center; text-align: center; }
    .empty h2 { margin: 0; font-size: 1.8rem; } .empty p { margin: 0; color: var(--navy); } .empty .row { justify-content: center; }
    .eic { width: 64px; height: 64px; border-radius: 50%; background: #fff; display: grid; place-items: center; }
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
