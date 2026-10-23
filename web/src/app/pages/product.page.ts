import { SeoService } from '../seo.service';
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CartService } from '../cart.service';
import { Product } from '../models';
import { SITE, hasDiscount, productImage, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section">
      <div class="container">
        <p class="muted"><a routerLink="/shop">Shop</a> &rsaquo; {{ product()?.name ?? '...' }}</p>

        @if (product(); as p) {
          <div class="split top">
            <img class="big" [src]="img(p)" [alt]="p.name">
            <div class="stack">
              <h1>{{ p.name }}</h1>
              <p class="muted">{{ p.tagline }}</p>
              <p class="price">{{ rupees(p.pricePaise) }} <span class="was" [hidden]="!hasDiscount(p.mrpPaise, p.pricePaise)">{{ rupees(p.mrpPaise) }}</span></p>
              <label class="qty field"><span>Quantity</span>
                <input type="number" min="1" max="20" [value]="qty()" (input)="setQty($event)">
              </label>
              <div class="row">
                <button class="btn" type="button" (click)="buyNow(p)">Buy Now</button>
                <button class="btn btn--ghost" type="button" (click)="add(p)">{{ added() ? 'Added ✓' : 'Add to Cart' }}</button>
              </div>
              <h3>About the product</h3>
              <p>{{ p.description }}</p>
            </div>
          </div>
        } @else if (notFound()) {
          <p>We could not find that product. <a routerLink="/shop">Back to the shop</a></p>
        } @else {
          <p>Loading...</p>
        }
      </div>
    </section>
  `,
  styles: [`
    .top { align-items: start; }
    .big { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: var(--radius); background: var(--cream); }
    .qty { max-width: 140px; }
  `],
})
export class ProductPage {
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  readonly product = signal<Product | null>(null);
  readonly notFound = signal(false);
  readonly added = signal(false);
  readonly qty = signal(1);
  readonly rupees = rupees;
  img = productImage;
  readonly hasDiscount = hasDiscount;

  private readonly seo = inject(SeoService);
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug') ?? '';
    inject(HttpClient)
      .get<Product>(`${SITE.apiBase}/products/${encodeURIComponent(slug)}`)
      .subscribe({ next: (p) => { this.product.set(p); this.seo.set({ title: p.name, description: p.tagline || p.description, image: productImage(p), type: 'product' }); }, error: () => this.notFound.set(true) });
  }

  setQty(e: Event) {
    const n = Number((e.target as HTMLInputElement).value);
    this.qty.set(Number.isFinite(n) ? Math.min(20, Math.max(1, Math.floor(n))) : 1);
  }

  add(p: Product) {
    this.cart.add(p, this.qty());
    this.added.set(true);
    setTimeout(() => this.added.set(false), 1500);
  }

  buyNow(p: Product) {
    this.cart.add(p, this.qty());
    this.router.navigateByUrl('/cart');
  }
}
