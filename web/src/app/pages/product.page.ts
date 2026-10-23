import { SeoService } from '../seo.service';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../cart.service';
import { AuthService } from '../auth.service';
import { Product } from '../models';
import { SITE, hasDiscount, productImage, rupees } from '../site';

const P = '/images/product/';

/** Photos from the Figma design, used until the owner uploads product photos in Admin. */
const DEFAULT_GALLERY: Record<string, { src: string; alt: string }[]> = {
  journal: [
    { src: P + 'journal-main.webp', alt: 'The Anxiety Management Journal on a peach table' },
    { src: P + 'journal-t1.webp', alt: 'The journal inside its gift box with affirmation cards' },
    { src: P + 'journal-t2.webp', alt: 'The box lid reading: your mind, your calm, your pace, your pages' },
    { src: P + 'journal-t3.webp', alt: 'An open journal page with writing prompts' },
    { src: P + 'journal-t4.webp', alt: 'The journal open on an illustrated page' },
    { src: P + 'journal-t5.webp', alt: 'The journal open on a colourful worksheet page' },
  ],
  box: [
    { src: '/images/shop/hero-box.webp', alt: 'Care in a Box opened, with cards and keepsakes inside' },
    { src: '/images/home/care-box.webp', alt: 'Care in a Box on a table' },
  ],
};

@Component({
  standalone: true,
  host: { ngSkipHydration: "true" },
  imports: [RouterLink, FormsModule],
  template: `
    <section class="prod">
      <div class="container">
        <nav class="crumbs" aria-label="Breadcrumb"><a routerLink="/shop">Shop</a><span aria-hidden="true">›</span><span>{{ product()?.name ?? '…' }}</span></nav>

        @if (product(); as p) {
          <div class="top">
            <div class="gallery">
              @if (gallery().length > 1) {
                <ul class="thumbs" aria-label="Product photos">
                  @for (g of gallery(); track g.src; let i = $index) {
                    <li><button type="button" [class.on]="i === shown()" (click)="shown.set(i)" [attr.aria-label]="'Show photo ' + (i + 1) + ': ' + g.alt" [attr.aria-pressed]="i === shown()"><img [src]="g.src" alt="" loading="lazy"></button></li>
                  }
                </ul>
              }
              <img class="main" [src]="gallery()[shown()].src" [alt]="gallery()[shown()].alt">
            </div>

            <div class="info">
              <h1>{{ p.name }}</h1>
              <p class="tagline">{{ p.tagline }}</p>
              @if (reviews().count) { <a href="#reviews" class="stars-row" (click)="toReviews($event)"><span class="stars" [attr.aria-label]="reviews().average + ' out of 5 stars'">{{ starText(reviews().average) }}</span> {{ reviews().average }} ({{ reviews().count }} review{{ reviews().count === 1 ? '' : 's' }})</a> }
              <p class="price">{{ rupees(p.pricePaise) }}
                @if (hasDiscount(p.mrpPaise, p.pricePaise)) { <s class="was">{{ rupees(p.mrpPaise) }}</s><span class="pill">{{ discount(p) }}% Off</span> }
              </p>
              <hr>
              <div class="qty-row">
                <span id="qty-l">Choose Quantity</span>
                <div class="stepper" role="group" aria-labelledby="qty-l">
                  <button type="button" (click)="setQty(qty() - 1)" [disabled]="qty() <= 1" aria-label="One less">−</button>
                  <output aria-live="polite">{{ qty() }}</output>
                  <button type="button" (click)="setQty(qty() + 1)" [disabled]="qty() >= maxQty(p)" aria-label="One more">+</button>
                </div>
              </div>
              <div class="actions">
                <button class="btn btn--sq" type="button" (click)="buyNow(p)" [disabled]="p.stock < 1">{{ p.stock < 1 ? 'Out of stock' : 'Buy Now' }}</button>
                <button class="btn btn--sq" type="button" (click)="add(p)" [disabled]="p.stock < 1">{{ added() ? 'Added ✓' : 'Add to Cart' }}</button>
                <button class="icon-btn" type="button" (click)="share(p)" aria-label="Share this product"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6.5 8.5 11m0 2 6.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="5" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="6.5" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="19" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
              </div>
              @if (shareMsg()) { <p class="small-note" role="status">{{ shareMsg() }}</p> }
              <form class="pin" (ngSubmit)="checkPin()" aria-label="Check delivery">
                <label class="sr-only" for="pin">Pincode</label>
                <input id="pin" name="pin" inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="Enter pincode" [(ngModel)]="pin">
                <button type="submit" class="link-btn">Check</button>
              </form>
              @if (pinMsg()) { <p class="small-note" [class.error]="pinErr()" role="status">{{ pinMsg() }}</p> }
              <hr>
              <h2 class="about-h">About The Product</h2>
              @if (kind() === 'journal') {
                <ul class="about">
                  <li><strong>Thoughtfully guided prompts</strong>Designed to gently lead you through your thoughts and emotions, these prompts help you understand your anxiety, find clarity, and build healthier mental habits—without feeling overwhelming.</li>
                  <li><strong>Mindfulness and grounding techniques</strong>Includes calming exercises like breath-work, body scans, and sensory check-ins to help you anchor yourself during anxious moments. Perfect for both beginners and those familiar with mindfulness.</li>
                </ul>
                @if (more()) { <p class="desc">{{ p.description }}</p> }
                <button type="button" class="read-more" (click)="more.set(!more())" [attr.aria-expanded]="more()">{{ more() ? 'Read Less' : 'Read More' }}</button>
              } @else {
                <p class="desc">{{ p.description }}</p>
              }
            </div>
          </div>
        } @else if (notFound()) {
          <p class="nf">We could not find that product. <a routerLink="/shop">Back to the shop</a></p>
        } @else {
          <p class="nf">Loading…</p>
        }
      </div>
    </section>

    @if (product() && kind() === 'journal') {
      <section class="section inside">
        <div class="container">
          <h2 class="center">Inside The Journal</h2>
          <ul class="icons">
            <li><img src="/images/product/i-prompts.svg" alt="" width="71" height="71">Daily<br>Prompts</li>
            <li><img src="/images/product/i-sheet.svg" alt="" width="60" height="60">Anxiety<br>Worksheets</li>
            <li><img src="/images/product/i-mind.svg" alt="" width="50" height="50">Mindfulness<br>Exercises</li>
            <li><img src="/images/product/i-pages.svg" alt="" width="76" height="76">Reflection<br>Pages</li>
          </ul>
        </div>
      </section>

      <section class="section peek">
        <div class="container">
          <h2>A Peek Inside</h2>
          <div class="peek-row">
            <button type="button" class="arrow" (click)="peekBy(-1)" aria-label="Previous pages"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
            <div class="peek-track">
              @for (g of peekImgs; track g.src) { <img [src]="g.src" [alt]="g.alt" loading="lazy"> }
            </div>
            <button type="button" class="arrow" (click)="peekBy(1)" aria-label="Next pages"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
          </div>
        </div>
      </section>

      <section class="section who">
        <div class="container">
          <h2 class="center">Who Is This For?</h2>
          <ul class="icons">
            <li><img src="/images/product/w-over.svg" alt="" width="52" height="64">Overthinkers</li>
            <li><img src="/images/product/w-pro.svg" alt="" width="54" height="62">Busy<br>Professionals</li>
            <li><img src="/images/product/w-student.svg" alt="" width="79" height="79">Students</li>
            <li><img src="/images/product/w-people.svg" alt="" width="72" height="72">People Experiencing<br>Anxiety</li>
          </ul>
        </div>
      </section>
    }

    @if (product(); as p) {
      <section class="section rev" id="reviews">
        <div class="container">
          <h2>What Our Customers Say</h2>
          @if (reviews().count) {
            <ul class="rev-list">
              @for (r of reviews().items; track r.id) {
                <li><span class="stars" [attr.aria-label]="r.rating + ' out of 5 stars'">{{ starText(r.rating) }}</span><p>“{{ r.text }}”</p><strong>{{ r.name }}</strong></li>
              }
            </ul>
          } @else { <p class="muted">No reviews yet. Reviews come only from customers whose order has been delivered.</p> }

          @if (auth.loggedIn() && elig(); as e) {
            @if (e.canReview && !sent()) {
              <form class="rev-form" (ngSubmit)="sendReview(p)" #rf="ngForm">
                <h3>Write a review</h3>
                <div class="rate" role="radiogroup" aria-label="Your rating">
                  @for (n of [1,2,3,4,5]; track n) { <button type="button" role="radio" [attr.aria-checked]="rating === n" [attr.aria-label]="n + ' star' + (n === 1 ? '' : 's')" [class.on]="rating >= n" (click)="rating = n">★</button> }
                </div>
                <label class="field"><span>Your review</span><textarea name="text" [(ngModel)]="revText" required minlength="10" maxlength="1000" rows="4"></textarea></label>
                <label class="field"><span>Your city (optional, shown with your first name)</span><input name="city" [(ngModel)]="city" maxlength="40" autocomplete="address-level2"></label>
                @if (revErr()) { <p class="error" role="alert">{{ revErr() }}</p> }
                <button class="btn" type="submit" [disabled]="!rating || rf.invalid || revBusy()" [class.is-loading]="revBusy()">Send review</button>
              </form>
            } @else if (sent()) { <p class="success" role="status">Thank you! Your review will appear once it has been approved.</p> }
            @else if (e.reason) { <p class="muted small-note">{{ e.reason }}</p> }
          }
        </div>
      </section>
    }

    @if (product()) {
      <div class="container promise-wrap">
        <ul class="promise">
          <li><img src="/images/shop/f-thought.svg" alt="" width="62" height="62">Thoughtfully<br>Designed</li>
          <li><img src="/images/shop/f-delivery.svg" alt="" width="62" height="62">Pan India<br>Delivery</li>
        </ul>
      </div>
    }
  `,
  styles: [`
    .prod { padding-block: 22px clamp(48px, 5vw, 72px); }
    .crumbs { display: flex; gap: 12px; align-items: center; font-size: 1.125rem; color: #000; margin-bottom: 18px; }
    .crumbs a { color: #000; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } .crumbs a:hover { text-decoration: underline; }
    .top { display: grid; grid-template-columns: minmax(0, 690px) minmax(0, 527px); gap: clamp(32px, 3.4vw, 49px); align-items: start; }
    .gallery { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 18px; align-items: start; }
    .thumbs { list-style: none; margin: 0; padding: 0; display: grid; gap: 11px; max-height: 718px; overflow-y: auto; }
    .thumbs button { all: unset; display: block; cursor: pointer; border-radius: 6px; overflow: hidden; outline-offset: 2px; }
    .thumbs button.on { outline: 2px solid var(--navy); }
    .thumbs button:focus-visible { outline: 3px solid #2f6fd0; }
    .thumbs img { width: 120px; height: 128px; object-fit: cover; display: block; }
    .gallery .main { width: 100%; aspect-ratio: 556/718; object-fit: cover; border-radius: 6px; grid-column: 2; }
    .gallery:not(:has(.thumbs)) .main { grid-column: 1 / -1; }
    .info h1 { font-size: 2.25rem; line-height: 1.5; margin: 0; }
    .tagline { margin: 4px 0 0; font-size: 1.125rem; color: #000; }
    .price { display: flex; align-items: center; gap: 16px; margin: 22px 0 18px; font-weight: 500; font-size: 2rem; color: #000; }
    .was { font-weight: 400; font-size: 1.125rem; }
    .pill { background: #f7e3d2; border-radius: 999px; padding: 4px 14px; font-weight: 400; font-size: 1rem; }
    hr { border: 0; border-top: 1px solid #b5b5b5; margin: 0; }
    .qty-row { display: flex; align-items: center; gap: 20px; margin: 18px 0 12px; color: var(--navy); font-size: 1.25rem; }
    .stepper { display: flex; align-items: center; gap: 4px; }
    .stepper button { all: unset; cursor: pointer; width: 44px; height: 44px; display: grid; place-items: center; color: var(--navy); font-size: 1.2rem; border-radius: 6px; }
    .stepper button:hover:not(:disabled) { background: var(--peach); } .stepper button:disabled { opacity: .35; cursor: default; }
    .stepper button:focus-visible { outline: 3px solid #2f6fd0; }
    .stepper output { min-width: 46px; height: 28px; border: 1px solid var(--navy); border-radius: 5px; display: grid; place-items: center; font-size: .9rem; }
    .actions { display: flex; align-items: center; gap: 15px; flex-wrap: wrap; }
    .btn--sq { border-radius: 5px; min-width: 153px; font-weight: 600; }
    .icon-btn { all: unset; cursor: pointer; width: 44px; height: 44px; display: grid; place-items: center; color: var(--navy); border-radius: 6px; }
    .icon-btn svg { border: 1px solid var(--navy); border-radius: 5px; width: 30px; height: 30px; padding: 5px; box-sizing: border-box; }
    .icon-btn:hover { background: var(--peach); } .icon-btn:focus-visible { outline: 3px solid #2f6fd0; }
    .pin { display: flex; align-items: center; gap: 14px; margin: 14px 0 6px; }
    .pin input { width: 240px; height: 44px; border: 1px solid var(--navy); border-radius: 5px; padding: 0 14px; font-size: .9rem; background: #fff; }
    .link-btn { min-height: 44px; }
    .small-note { margin: 0 0 12px; font-size: .9rem; color: var(--ok); } .small-note.error { color: var(--danger); }
    .info hr:last-of-type { margin-top: 12px; }
    .about-h { font: 400 1.25rem var(--font-body); color: var(--navy); margin: 20px 0 14px; }
    .about { margin: 0; padding-left: 19px; display: grid; gap: 24px; color: #7f7f7f; line-height: 1.5; }
    .about strong { display: block; font-weight: 400; }
    .desc { color: #7f7f7f; line-height: 1.5; margin: 14px 0 0; }
    .read-more { all: unset; cursor: pointer; color: #7f7f7f; border-bottom: 1px solid #7f7f7f; margin-top: 20px; display: inline-block; line-height: 1.6; }
    .read-more:focus-visible { outline: 3px solid #2f6fd0; }
    .nf { padding: 40px 0; }

    h2 { font-size: clamp(2rem, 2.9vw, 2.625rem); }
    .inside h2, .who h2 { margin: 0 0 40px; }
    .icons { list-style: none; margin: 0 auto; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; max-width: 1000px; }
    .icons li { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; font-weight: 500; font-size: 1.125rem; color: var(--navy); }
    .icons img { height: 76px; width: auto; }
    .who .icons li { font-size: 1.3rem; }
    .peek h2 { margin: 0 0 40px; }
    .peek-row { display: grid; grid-template-columns: 68px minmax(0, 1fr) 68px; align-items: center; gap: 30px; }
    .arrow { width: 68px; height: 68px; border-radius: 50%; border: 2px solid #000; background: #fff; display: grid; place-items: center; cursor: pointer; color: #000; }
    .arrow:hover { background: var(--peach); } .arrow:focus-visible { outline: 3px solid #2f6fd0; outline-offset: 3px; }
    .peek-track { display: grid; grid-auto-flow: column; grid-auto-columns: calc(50% - 25px); gap: 50px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
    .peek-track::-webkit-scrollbar { display: none; }
    .peek-track img { width: 100%; aspect-ratio: 515/341; object-fit: cover; scroll-snap-align: start; }
    .promise-wrap { padding-bottom: clamp(48px, 7vw, 100px); }
    .promise { list-style: none; margin: 0; padding: 30px 40px; background: #f8ede5; border: 2px solid #d19f96; border-radius: 12px; display: flex; justify-content: space-around; gap: 24px; flex-wrap: wrap; }
    .promise li { display: flex; align-items: center; gap: 22px; font-weight: 500; font-size: 1.125rem; color: #000; }

    .stars-row { display: inline-flex; gap: 10px; align-items: center; margin-top: 10px; color: #000; text-decoration: none; font-size: 1.05rem; min-height: 44px; }
    .stars { color: #e4954a; letter-spacing: 2px; font-size: 1.3rem; }
    .rev h2 { margin: 0 0 24px; }
    .rev-list { list-style: none; padding: 0; margin: 0 0 28px; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 24px; }
    .rev-list li { background: #f8ede5; border-radius: 12px; padding: 22px 26px; display: grid; gap: 8px; align-content: start; }
    .rev-list p { margin: 0; font-weight: 500; color: #000; }
    .rev-form { max-width: 600px; display: grid; gap: 14px; background: var(--peach); border-radius: 20px; padding: 24px; }
    .rev-form h3 { margin: 0; }
    .rate { display: flex; gap: 4px; }
    .rate button { all: unset; cursor: pointer; font-size: 1.8rem; color: #d8cfc8; width: 44px; height: 44px; display: grid; place-items: center; border-radius: 8px; }
    .rate button.on { color: #e4954a; } .rate button:focus-visible { outline: 3px solid #2f6fd0; }
    @media (max-width: 860px) {
      .top { grid-template-columns: minmax(0, 1fr); }
      .gallery { grid-template-columns: minmax(0, 1fr); }
      .gallery .main { grid-column: 1; grid-row: 1; aspect-ratio: 1; border-radius: 20px; }
      .thumbs { grid-row: 2; grid-auto-flow: column; grid-auto-columns: 72px; overflow-x: auto; max-height: none; padding-bottom: 4px; }
      .thumbs img { width: 72px; height: 76px; }
      .info h1 { font-size: 1.9rem; line-height: 1.25; }
      .actions .btn--sq { flex: 1 1 100%; min-width: 0; border-radius: 999px; }
      .pin input { flex: 1; width: auto; }
      .icons { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 32px; }
      .peek-row { grid-template-columns: minmax(0, 1fr); }
      .arrow { display: none; }
      .peek-track { grid-auto-columns: 85%; gap: 14px; }
      .promise { flex-direction: column; align-items: flex-start; padding: 20px; }
      .promise li img { width: 44px; height: 44px; }
    }
  `],
})
export class ProductPage {
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly reviews = signal<{ count: number; average: number; items: { id: string; rating: number; text: string; name: string }[] }>({ count: 0, average: 0, items: [] });
  readonly elig = signal<{ canReview: boolean; reason?: string } | null>(null);
  readonly revBusy = signal(false); readonly revErr = signal(''); readonly sent = signal(false);
  rating = 0; revText = ''; city = '';
  starText(n: number) { const r = Math.round(n); return '★'.repeat(r) + '☆'.repeat(5 - r); }
  toReviews(e: Event) { e.preventDefault(); document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }); }
  private loadReviews(p: Product) {
    this.http.get<any>(`${SITE.apiBase}/reviews/product/${p.id}`).subscribe((r) => this.reviews.set(r));
    if (this.auth.loggedIn()) this.http.get<{ canReview: boolean; reason?: string }>(`${SITE.apiBase}/reviews/eligible/${p.id}`).subscribe({ next: (r) => this.elig.set(r), error: () => this.elig.set(null) });
  }
  sendReview(p: Product) {
    this.revBusy.set(true); this.revErr.set('');
    this.http.post(`${SITE.apiBase}/reviews`, { productId: p.id, rating: this.rating, text: this.revText, city: this.city || undefined }).subscribe({
      next: () => { this.revBusy.set(false); this.sent.set(true); },
      error: (e) => { this.revBusy.set(false); const m = e.error?.message; this.revErr.set((Array.isArray(m) ? m.join(', ') : m) || 'Could not send your review. Please try again.'); },
    });
  }
  readonly product = signal<Product | null>(null);
  readonly notFound = signal(false);
  readonly added = signal(false);
  readonly qty = signal(1);
  readonly shown = signal(0);
  readonly more = signal(false);
  readonly shareMsg = signal('');
  readonly pinMsg = signal('');
  readonly pinErr = signal(false);
  pin = '';
  readonly rupees = rupees;
  readonly hasDiscount = hasDiscount;

  readonly kind = computed(() => {
    const s = this.product()?.slug ?? '';
    return s.includes('bundle') ? 'bundle' : s.includes('journal') ? 'journal' : s.includes('box') ? 'box' : 'other';
  });
  /** Admin-uploaded photos win; otherwise the design photos for that product. */
  readonly gallery = computed(() => {
    const p = this.product();
    if (!p) return [];
    if (p.images?.length) return p.images.map((src, i) => ({ src, alt: `${p.name}, photo ${i + 1}` }));
    return DEFAULT_GALLERY[this.kind()] ?? [{ src: productImage(p), alt: p.name }];
  });
  readonly peekImgs = [
    { src: P + 'journal-t4.webp', alt: 'An illustrated journal page with a calm green landscape' },
    { src: P + 'journal-peek2.webp', alt: 'The Mood Mosaic worksheet inside the journal' },
    { src: P + 'journal-t3.webp', alt: 'A prompt page with space to write' },
    { src: P + 'journal-t5.webp', alt: 'A colourful reflection page' },
  ];

  private readonly seo = inject(SeoService);
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug') ?? '';
    inject(HttpClient)
      .get<Product>(`${SITE.apiBase}/products/${encodeURIComponent(slug)}`)
      .subscribe({ next: (p) => { this.product.set(p); this.loadReviews(p); this.seo.set({ title: p.name, description: p.tagline || p.description, image: productImage(p), type: 'product' }); }, error: () => this.notFound.set(true) });
  }

  maxQty(p: Product) { return Math.max(1, Math.min(20, p.stock)); }
  setQty(n: number) { const p = this.product(); if (p) this.qty.set(Math.min(this.maxQty(p), Math.max(1, n))); }
  discount(p: Product) { return p.mrpPaise > 0 ? Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100) : 0; }

  add(p: Product) {
    this.cart.add(p, this.qty());
    this.added.set(true);
    setTimeout(() => this.added.set(false), 1500);
  }

  buyNow(p: Product) {
    this.cart.add(p, this.qty());
    this.router.navigateByUrl('/cart');
  }

  async share(p: Product) {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: p.name, text: p.tagline, url }); return; }
      await navigator.clipboard.writeText(url);
      this.shareMsg.set('Link copied.');
    } catch { this.shareMsg.set(''); }
    setTimeout(() => this.shareMsg.set(''), 2500);
  }

  /** Shipping is India-only and free; this only checks the pincode looks like a real Indian one. */
  checkPin() {
    const ok = /^[1-9]\d{5}$/.test(this.pin.trim());
    this.pinErr.set(!ok);
    this.pinMsg.set(ok ? 'Good news: we deliver to this pincode, and shipping is free across India.' : 'Please enter a valid 6-digit Indian pincode.');
  }

  peekBy(dir: number) {
    const el = document.querySelector<HTMLElement>('.peek-track');
    el?.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  }
}
