import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { CartService } from '../cart.service';
import { Product } from '../models';
import { SITE, hasDiscount, productImage, rupees } from '../site';

/** Shop (Figma Final Version "Shop" 2790:155; phones follow Redesign v2 "Shop / Mobile"). Prices always come from the API. */
@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (error()) { <p class="error center load-err">We could not load the shop right now. Please try again.</p> }

    <!-- 01 Two featured products, side by side -->
    <section class="hero" [class.single]="!box()">
      <div class="hero-head">
        <p class="eyebrow">Choose what you need today</p>
        <h1>Your Healing. Your Way</h1>
      </div>
      @for (h of heroes(); track h.p.id) {
        <article class="half" [class]="'half ' + h.kind">
          <a [routerLink]="['/shop', h.p.slug]" class="half-link" [attr.aria-label]="h.p.name"></a>
          <div class="half-info">
            <h2>{{ h.p.name }}</h2>
            <p class="ptag">{{ h.p.tagline }}</p>
            <p class="price">{{ rupees(h.p.pricePaise) }}
              @if (hasDiscount(h.p.mrpPaise, h.p.pricePaise)) {
                <s class="was">{{ rupees(h.p.mrpPaise) }}</s>
                <span class="pill">{{ h.kind === 'journal' ? discount(h.p) + '% Off' : 'Save ' + rupees(h.p.mrpPaise - h.p.pricePaise) }}</span>
              }
            </p>
            <button class="btn" type="button" (click)="buyNow(h.p)" [disabled]="h.p.stock < 1">{{ h.p.stock < 1 ? 'Out of stock' : 'Buy Now' }}</button>
          </div>
        </article>
      }
    </section>

    <!-- 02 Promise bar (only claims that are true today; more need the owner's confirmation) -->
    <ul class="promise">
      <li><img src="/images/shop/f-thought.svg" alt="" width="46" height="46">Thoughtfully Designed</li>
      <li><img src="/images/shop/f-delivery.svg" alt="" width="42" height="42">Pan India Delivery</li>
    </ul>

    <!-- Real, approved customer reviews only (hidden until there are some) -->
    @if (quotes().length) {
      <section class="section quotes">
        <div class="container">
          <h2 class="center">What Our Customers Say</h2>
          <ul>@for (q of quotes(); track q.id) { <li><span class="stars" [attr.aria-label]="q.rating + ' out of 5 stars'">{{ '★'.repeat(q.rating) }}{{ '☆'.repeat(5 - q.rating) }}</span><p>“{{ q.text }}”</p><strong>{{ q.name }}</strong></li> }</ul>
        </div>
      </section>
    }

    <!-- 03 Bundle -->
    @if (bundle(); as b) {
      <section class="section bundle-sec">
        <div class="container">
          <article class="bundle">
            <div class="b-img" role="img" aria-label="The Anxiety Management Journal together with the Care in a Box"></div>
            <div class="b-text">
              <h2>{{ b.name }}</h2>
              <p class="b-tag">{{ b.tagline }}</p>
              <p class="b-sub">The perfect combination for your healing journey</p>
              <p class="price big">{{ rupees(b.pricePaise) }}
                @if (hasDiscount(b.mrpPaise, b.pricePaise)) { <s class="was">{{ rupees(b.mrpPaise) }}</s><span class="pill">Save {{ rupees(b.mrpPaise - b.pricePaise) }}</span> }
              </p>
              <div class="b-actions">
                <button class="btn" type="button" (click)="buyNow(b)" [disabled]="b.stock < 1">SHOP BUNDLE</button>
                <button class="btn btn--ghost" type="button" (click)="add(b)">{{ added() === b.id ? 'Added ✓' : 'Add to Cart' }}</button>
              </div>
            </div>
          </article>
        </div>
      </section>
    }

    <!-- 04 Any other products the owner adds in Admin -->
    @if (others().length) {
      <section class="section">
        <div class="container">
          <h2 class="center">More from Paniquill</h2>
          <div class="grid grid--3">
            @for (p of others(); track p.id) {
              <article class="card stack">
                <a [routerLink]="['/shop', p.slug]" class="pimg"><img [src]="img(p)" [alt]="p.name" loading="lazy"></a>
                <h3>{{ p.name }}</h3>
                <p class="muted">{{ p.tagline }}</p>
                <p class="price">{{ rupees(p.pricePaise) }}</p>
                <div class="row"><button class="btn" type="button" (click)="buyNow(p)">Buy Now</button><button class="btn btn--ghost" type="button" (click)="add(p)">{{ added() === p.id ? 'Added ✓' : 'Add to Cart' }}</button></div>
              </article>
            }
          </div>
        </div>
      </section>
    }
  `,
  styles: [`
    :host { display: block; }
    .load-err { padding: 40px 16px 0; }
    .hero { position: relative; display: grid; grid-template-columns: 1fr 1fr; margin-top: calc(var(--header-h) * -1); }
    .hero.single { grid-template-columns: 1fr; }
    .hero-head { position: absolute; left: 50%; top: calc(var(--header-h) + 40px); transform: translateX(-50%); text-align: center; z-index: 2; width: min(578px, 90%); pointer-events: none; }
    .eyebrow { margin: 0 0 6px; font-weight: 500; font-size: 1rem; text-transform: uppercase; color: var(--navy); }
    .hero-head h1 { margin: 0; font-size: clamp(2rem, 2.9vw, 2.625rem); }
    .half { position: relative; min-height: clamp(640px, 60.5vw, 871px); display: flex; align-items: flex-end; justify-content: center; padding-bottom: 15px; }
    .half.journal { background: #f0dfd1 url('/images/shop/hero-journal.webp') 50.6% 99% / 189% auto no-repeat; }
    .half.box { background: #e5dad2 url('/images/shop/hero-box.webp') center bottom / 100% auto no-repeat; }
    .half-link { position: absolute; inset: 0; z-index: 0; }
    .half-info { position: relative; z-index: 1; display: grid; justify-items: center; gap: 6px; text-align: center; }
    .half-info h2 { margin: 0; font-size: 1.625rem; }
    .ptag { margin: 0; font-size: .75rem; color: var(--navy); text-transform: capitalize; }
    .price { margin: 10px 0 8px; display: flex; align-items: center; gap: 14px; font-weight: 500; font-size: 1.625rem; color: #000; }
    .was { font-weight: 400; font-size: 1.125rem; }
    .pill { background: #f7e3d2; border-radius: 999px; padding: 4px 14px; font-weight: 400; font-size: 1rem; }
    .half-info .btn { min-width: 195px; }

    .promise { list-style: none; margin: 0; padding: 22px var(--gutter); background: #f8ede5; border: 2px solid #d19f96; display: flex; justify-content: space-around; gap: 24px; flex-wrap: wrap; }
    .promise li { display: flex; align-items: center; gap: 14px; font-weight: 500; font-size: 1.125rem; color: #000; }

    .quotes h2 { margin: 0 0 32px; font-size: clamp(2rem, 2.9vw, 2.625rem); }
    .quotes ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: clamp(20px, 3.9vw, 56px); }
    .quotes li { background: #f8ede5; border-radius: 12px; padding: 28px; display: grid; gap: 12px; align-content: start; min-height: 220px; }
    .quotes p { margin: 0; font-weight: 500; font-size: 1.05rem; color: #000; }
    .stars { color: #e4954a; letter-spacing: 2px; font-size: 1.2rem; }
    .bundle-sec { padding-block: clamp(56px, 7vw, 100px); }
    .bundle { display: grid; grid-template-columns: 1fr 1fr; background: #f3eee7; border-radius: 12px; overflow: hidden; min-height: 427px; max-width: 1290px; margin-inline: auto; }
    .b-img { background: rgba(217,217,217,.2) url('/images/shop/hero-combo.webp') 37.5% 49.6% / 112% auto no-repeat; margin: 13px 14px; }
    .b-text { padding: 48px clamp(24px, 4.4vw, 64px); display: grid; align-content: center; justify-items: start; gap: 10px; }
    .b-text h2 { margin: 0; font-size: clamp(1.8rem, 2.5vw, 2.25rem); }
    .b-tag { margin: 0; font-size: 1.5rem; color: var(--navy); }
    .b-sub { margin: 0; font-size: 1.125rem; color: var(--navy); }
    .price.big { font-size: 2.25rem; margin: 16px 0; } .price.big .was { font-size: 1.5rem; } .price.big .pill { font-size: 1.25rem; padding: 6px 18px; }
    .b-actions { display: flex; gap: 14px; flex-wrap: wrap; } .b-actions .btn:first-child { min-width: 240px; }

    .pimg { display: block; background: var(--cream); border-radius: var(--radius-sm); overflow: hidden; } .pimg img { width: 100%; aspect-ratio: 1; object-fit: cover; }

    @media (max-width: 860px) {
      .hero { grid-template-columns: minmax(0, 1fr); margin-top: 0; }
      .hero-head { position: static; transform: none; width: auto; padding: 32px 16px 20px; }
      .half { min-height: 520px; }
      .half.journal { background-size: cover; background-position: 50% 60%; }
      .half.box { background-size: cover; background-position: center 70%; }
      .half-info { background: rgba(255,255,255,.88); border-radius: 20px; padding: 16px 20px; margin: 0 16px; }
      .promise { flex-direction: column; align-items: flex-start; gap: 12px; }
      .bundle { grid-template-columns: minmax(0, 1fr); }
      .b-img { min-height: 280px; background-size: cover; background-position: center; }
      .b-text { padding: 24px 20px 28px; }
      .b-actions { width: 100%; } .b-actions .btn { flex: 1; min-width: 0 !important; }
    }
  `],
})
export class ShopPage {
  private readonly cart = inject(CartService);
  readonly products = signal<Product[]>([]);
  readonly error = signal(false);
  readonly added = signal<string | null>(null);
  readonly quotes = signal<{ id: string; rating: number; text: string; name: string }[]>([]);
  readonly rupees = rupees;
  readonly hasDiscount = hasDiscount;
  img = productImage;

  readonly journal = computed(() => this.products().find((p) => p.slug.includes('journal') && !p.slug.includes('bundle')));
  readonly box = computed(() => this.products().find((p) => p.slug.includes('box') && !p.slug.includes('bundle')));
  readonly bundle = computed(() => this.products().find((p) => p.slug.includes('bundle')));
  readonly heroes = computed(() => [
    ...(this.journal() ? [{ p: this.journal()!, kind: 'journal' }] : []),
    ...(this.box() ? [{ p: this.box()!, kind: 'box' }] : []),
  ]);
  readonly others = computed(() => this.products().filter((p) => p !== this.journal() && p !== this.box() && p !== this.bundle()));

  constructor() {
    inject(HttpClient)
      .get<Product[]>(`${SITE.apiBase}/products`)
      .subscribe({ next: (p) => this.products.set(p), error: () => this.error.set(true) });
    inject(HttpClient).get<any[]>(`${SITE.apiBase}/reviews/latest`).subscribe({ next: (r) => this.quotes.set(r.slice(0, 3)), error: () => this.quotes.set([]) });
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
