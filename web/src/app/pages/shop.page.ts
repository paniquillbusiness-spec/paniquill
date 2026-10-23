import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { CartService } from '../cart.service';
import { Product } from '../models';
import { SITE, hasDiscount, productImage, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  styles: [`.pimg { display: block; background: var(--cream); border-radius: var(--radius-sm); overflow: hidden; } .pimg img { width: 100%; aspect-ratio: 1; object-fit: cover; } .badge { background: var(--sand); border-radius: 999px; padding: 2px 10px; font-size: .8rem; margin-left: 8px; }`],
  template: `
    <section class="section">
      <div class="container">
        <p class="eyebrow center">Choose what you need today</p>
        <h1 class="center">Your Healing. Your Way</h1>

        @if (error()) { <p class="error center">We could not load the shop right now. Please try again.</p> }

        <div class="grid grid--3">
          @for (p of products(); track p.id) {
            <article class="card stack">
              <a [routerLink]="['/shop', p.slug]" class="pimg"><img [src]="img(p)" [alt]="p.name" loading="lazy"></a>
              <div>
                <h3>{{ p.name }}</h3>
                <p class="muted">{{ p.tagline }}</p>
                <p class="price">{{ rupees(p.pricePaise) }}
                  <span class="was" [hidden]="!hasDiscount(p.mrpPaise, p.pricePaise)">{{ rupees(p.mrpPaise) }}</span>
                  <span class="badge" [hidden]="!hasDiscount(p.mrpPaise, p.pricePaise)">{{ discount(p) }}% off</span></p>
              </div>
              <div class="row">
                <button class="btn" type="button" (click)="buyNow(p)">Buy Now</button>
                <button class="btn btn--ghost" type="button" (click)="add(p)">{{ added() === p.id ? 'Added ✓' : 'Add to Cart' }}</button>
              </div>
            </article>
          }
        </div>
      </div>
    </section>
  `,
})
export class ShopPage {
  private readonly cart = inject(CartService);
  readonly products = signal<Product[]>([]);
  readonly error = signal(false);
  readonly added = signal<string | null>(null);
  readonly rupees = rupees;
  img = productImage;
  readonly hasDiscount = hasDiscount;

  constructor() {
    inject(HttpClient)
      .get<Product[]>(`${SITE.apiBase}/products`)
      .subscribe({ next: (p) => this.products.set(p), error: () => this.error.set(true) });
  }

  discount(p: Product) {
    return p.mrpPaise > 0 ? Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100) : 0;
  }

  add(p: Product) {
    this.cart.add(p);
    this.added.set(p.id);
    setTimeout(() => this.added.set(null), 1500);
  }

  buyNow(p: Product) {
    this.cart.add(p);
    window.location.assign('/cart');
  }
}
