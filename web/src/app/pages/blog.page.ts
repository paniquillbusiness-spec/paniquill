import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BlogCard, BlogList } from '../models';
import { SITE } from '../site';

/** Blog list (Figma Final Version "Blogs" 2871:296). Every post, category and date comes from the API. */
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, DatePipe, NgTemplateOutlet],
  template: `
    <section class="hero">
      <div class="container hero-in">
        <h1>Healing thoughts, <br>shared with you</h1>
        <p>A safe space to pause, reflect, and grow. <br>Explore stories, tools, and gentle reminders <br>for your healing journey</p>
        <a href="#posts" class="scroll" (click)="jump($event)"><span aria-hidden="true">↓</span> Scroll</a>
      </div>
    </section>

    <div class="page" id="posts">
      <div class="container">
        <div class="filters">
          <div class="cats" role="group" aria-label="Categories">
            <button type="button" class="cat" [class.on]="!cat()" (click)="pick('')">All Posts</button>
            @for (c of cats(); track c.category) { <button type="button" class="cat" [class.on]="cat() === c.category" (click)="pick(c.category)">{{ c.category }}</button> }
          </div>
          <form class="search" (ngSubmit)="load(true)" role="search">
            <label class="sr-only" for="bq">Search articles</label>
            <input id="bq" name="q" type="search" [(ngModel)]="q" placeholder="Search articles..">
            <button type="submit" aria-label="Search"><img src="/icons/search.svg" alt="" width="26" height="26"></button>
          </form>
        </div>

        @if (loading() && !items().length) { <p class="muted center pad">Loading…</p> }
        @else if (!items().length) {
          <div class="empty">
            @if (q.trim() || cat()) {
              <h2>No articles match that yet</h2>
              <p>Try another word or category.</p>
              <button type="button" class="btn" (click)="clear()">Show all posts</button>
            } @else {
              <h2>New articles are on the way</h2>
              <p>We are writing our first stories. Subscribe below and we will let you know when they are ready.</p>
            }
          </div>
        } @else {
          <div class="row1" [class.solo]="!rest().length">
            @if (featured(); as f) {
              <article class="featured">
                <div class="f-text">
                  <span class="f-pill">FEATURED</span>
                  <h2><a [routerLink]="['/blog', f.slug]">{{ f.title }}</a></h2>
                  <p class="f-ex">{{ f.excerpt }}</p>
                  <div class="by"><span class="av" aria-hidden="true">{{ initial(f.authorName) }}</span><span><span class="who">By {{ f.authorName }}</span><span class="meta">{{ f.publishedAt | date: 'MMMM d, y' }}  .  {{ f.readMinutes }} min read</span></span></div>
                </div>
                @if (f.coverImage) { <img class="f-img" [src]="f.coverImage" [alt]="f.coverAlt || ''"> } @else { <div class="f-img ph" aria-hidden="true"></div> }
              </article>
            }
            @for (p of top2(); track p.id) { <ng-container *ngTemplateOutlet="card; context: { $implicit: p }" /> }
          </div>
          @if (rest().length) {
            <div class="grid3">
              @for (p of rest(); track p.id) { <ng-container *ngTemplateOutlet="card; context: { $implicit: p }" /> }
            </div>
          }
          @if (page() < pages()) { <p class="center"><button type="button" class="btn load" (click)="more()" [class.is-loading]="loading()">Load More</button></p> }
        }

        <ng-template #card let-p>
          <article class="post">
            @if (p.coverImage) { <img class="cover" [src]="p.coverImage" [alt]="p.coverAlt || ''" loading="lazy"> } @else { <div class="cover ph" aria-hidden="true"></div> }
            <div class="p-text">
              <p class="eyebrow-s">{{ p.category }}</p>
              <h3><a [routerLink]="['/blog', p.slug]">{{ p.title }}</a></h3>
              <p class="meta-s">{{ p.publishedAt | date: 'MMMM d, y' }}  .  {{ p.readMinutes }} min read</p>
              <span class="go" aria-hidden="true">→</span>
            </div>
          </article>
        </ng-template>

        <section class="news" aria-labelledby="news-h">
          <img src="/images/blog/brain.webp" alt="" width="315" height="265" loading="lazy">
          <div class="n-text"><p class="eyebrow-s">STAY INSPIRED</p><h2 id="news-h">Get gentle reminders and new blog posts to your inbox.</h2></div>
          <form class="n-form" (ngSubmit)="subscribe()">
            <label class="sr-only" for="bn">Your email address</label>
            <input id="bn" name="email" type="email" autocomplete="email" required placeholder="Your Email Address" [(ngModel)]="email">
            <button class="btn" type="submit" [disabled]="nBusy()" [class.is-loading]="nBusy()">SUBSCRIBE</button>
            <p class="n-note" [class.error]="nErr()" role="status">{{ nMsg() || 'We respect your privacy. Unsubscribe anytime.' }}</p>
          </form>
        </section>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; background: #faf6f3; }
    .hero { margin-top: calc(var(--header-h) * -1); min-height: clamp(520px, 49vw, 706px); background: #5a4a40 url('/images/blog/hero.webp') center 26% / cover no-repeat; display: flex; align-items: center; color: #fff; }
    .hero-in { padding-top: var(--header-h); padding-left: clamp(20px, 10vw, 145px); display: grid; gap: 22px; justify-items: start; }
    .hero h1 { color: #fff; margin: 0; font-size: clamp(2.4rem, 3.75vw, 3.375rem); line-height: 1.25; }
    .hero p { margin: 0; font-weight: 500; font-size: 1.125rem; line-height: 1.5; }
    .scroll { color: #fff; text-decoration: none; display: inline-flex; align-items: center; gap: 14px; margin-top: 50px; min-height: 44px; font-weight: 500; }
    .scroll span { font-size: 2.6rem; line-height: 1; }
    .page { padding-block: 34px 0; }
    .filters { display: flex; align-items: center; gap: 16px; justify-content: space-between; flex-wrap: wrap; margin-bottom: 30px; }
    .cats { display: flex; gap: 6px 26px; flex-wrap: wrap; align-items: center; }
    .cat { all: unset; cursor: pointer; font-weight: 500; font-size: .875rem; color: #000; min-height: 44px; display: inline-flex; align-items: center; border-radius: 999px; }
    .cat.on { background: var(--navy); color: #fff; padding: 0 26px; height: 49px; }
    .cat:not(.on):hover { text-decoration: underline; }
    .cat:focus-visible { outline: 3px solid #2f6fd0; outline-offset: 2px; }
    .search { display: flex; align-items: center; border: 2px solid #000; border-radius: 999px; height: 44px; padding: 0 6px 0 16px; width: 224px; background: #fff; }
    .search input { border: 0; background: transparent; padding: 0; min-height: 0; height: 100%; font-size: .875rem; flex: 1; min-width: 0; }
    .search input:focus { outline: none; } .search:focus-within { outline: 3px solid #2f6fd0; outline-offset: 2px; }
    .search button { all: unset; cursor: pointer; width: 36px; height: 36px; display: grid; place-items: center; }

    .row1 { display: grid; grid-template-columns: minmax(0, 544fr) minmax(0, 353fr) minmax(0, 381fr); gap: 20px; margin-bottom: 23px; }
    .featured { display: grid; grid-template-columns: 267fr 249fr; gap: 0; background: var(--navy); border-radius: 12px; overflow: hidden; min-height: 493px; }
    .f-text { padding: 42px 30px 30px 38px; display: flex; flex-direction: column; gap: 18px; color: #fff; }
    .f-pill { align-self: flex-start; border: 1.5px solid #fff; border-radius: 999px; padding: 2px 14px; font-weight: 500; font-size: .75rem; }
    .featured h2 { margin: 0; font-weight: 600; font-size: 2rem; } .featured h2 a { color: #87a8c8; text-decoration: none; }
    .featured h2 a:hover { text-decoration: underline; }
    .f-ex { margin: 0; line-height: 1.5; }
    .by { margin-top: auto; display: flex; gap: 13px; align-items: center; }
    .av { width: 46px; height: 46px; border-radius: 50%; background: #d9d9d9; color: var(--navy); display: grid; place-items: center; font-weight: 600; flex: none; }
    .who { display: block; font-size: .875rem; } .meta { display: block; font-size: .75rem; white-space: pre; }
    .f-img { width: 100%; height: 100%; object-fit: cover; border-radius: 12px; }
    .f-img.ph, .cover.ph { background: linear-gradient(135deg, var(--sage), var(--rose)); }
    .grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .post { border: 1px solid #000; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; position: relative; transition: transform .2s, box-shadow .2s; background: #faf6f3; }
    .post:hover { transform: translateY(-3px); box-shadow: 0 10px 22px rgba(0,0,0,.08); }
    .cover { width: 100%; aspect-ratio: 426/293; object-fit: cover; -webkit-mask: url('/images/blog/wave-mask.svg') center / 100% 100% no-repeat; mask: url('/images/blog/wave-mask.svg') center / 100% 100% no-repeat; }
    .row1 .post .cover { aspect-ratio: auto; height: 342px; }
    .p-text { padding: 6px 28px 20px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
    .eyebrow-s { margin: 0; font-size: .75rem; text-transform: uppercase; line-height: 1.5; color: #000; }
    .post h3 { margin: 0; font-weight: 600; font-size: 1.375rem; line-height: 1.2; }
    .post h3 a { color: var(--navy); text-decoration: none; } .post h3 a::after { content: ''; position: absolute; inset: 0; }
    .post h3 a:focus-visible { outline: none; } .post:has(a:focus-visible) { outline: 3px solid #2f6fd0; outline-offset: 3px; }
    .meta-s { margin: auto 0 0; font-size: .75rem; color: #000; white-space: pre; padding-top: 10px; }
    .go { position: absolute; right: 20px; bottom: 16px; font-size: 1.3rem; color: #000; }
    .load { border-radius: 12px; min-width: 242px; margin-top: 35px; }
    .empty { background: #f9efe7; border-radius: 12px; padding: 40px 24px; text-align: center; display: grid; gap: 10px; justify-items: center; }
    .empty h2 { margin: 0; font-size: 2rem; font-weight: 600; } .empty p { margin: 0; color: var(--navy); }
    .pad { padding: 40px 0; }

    .news { margin: clamp(48px, 10vw, 150px) 0 clamp(48px, 10vw, 150px); background: #f2e9e2; border-radius: 12px; min-height: 210px; display: grid; grid-template-columns: 315px minmax(0, 341px) minmax(0, 458px); gap: 30px; align-items: center; padding: 0 30px 0 22px; justify-content: space-between; }
    .news img { width: 100%; height: auto; margin: -28px 0; }
    .news h2 { margin: 6px 0 0; font-weight: 600; font-size: 2rem; line-height: 1.2; }
    .n-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 17px; align-items: center; }
    .n-form input { height: 59px; border: 0; border-radius: 12px; background: #fff; padding: 0 20px; font-weight: 500; font-size: .875rem; }
    .n-form .btn { height: 59px; border-radius: 12px; min-width: 146px; font-size: .875rem; }
    .n-note { grid-column: 1 / -1; margin: 0; font-weight: 500; font-size: .75rem; color: var(--navy); } .n-note.error { color: var(--danger); }

    @media (max-width: 1100px) {
      .row1 { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .featured { grid-column: 1 / -1; }
      .news { grid-template-columns: 200px minmax(0, 1fr); padding: 24px; } .n-form { grid-column: 1 / -1; } .news img { margin: 0; }
    }
    @media (max-width: 860px) {
      .hero { margin-top: 0; min-height: 460px; } .hero-in { padding-top: 0; } .hero h1 br, .hero p br { display: none; }
      .scroll { margin-top: 10px; }
      .filters { flex-direction: column; align-items: stretch; }
      .cats { flex-wrap: nowrap; overflow-x: auto; gap: 18px; padding-bottom: 4px; scrollbar-width: none; } .cat { flex: none; }
      .search { width: auto; }
      .row1, .grid3 { grid-template-columns: minmax(0, 1fr); }
      .featured { grid-template-columns: minmax(0, 1fr); min-height: 0; } .f-img { height: 240px; order: -1; border-radius: 0; }
      .row1 .post .cover { height: auto; aspect-ratio: 426/293; }
      .news { grid-template-columns: minmax(0, 1fr); text-align: left; } .news img { width: 160px; }
      .n-form { grid-template-columns: minmax(0, 1fr); } .n-form .btn { width: 100%; }
    }
  `],
})
export class BlogPage {
  private readonly http = inject(HttpClient);
  readonly items = signal<BlogCard[]>([]); readonly cats = signal<{ category: string; count: number }[]>([]);
  readonly cat = signal(''); readonly page = signal(1); readonly pages = signal(1); readonly loading = signal(true);
  q = '';
  email = '';
  readonly nBusy = signal(false); readonly nMsg = signal(''); readonly nErr = signal(false);

  readonly featured = computed(() => this.items()[0] ?? null);
  readonly top2 = computed(() => this.items().slice(1, 3));
  readonly rest = computed(() => this.items().slice(3));

  constructor() { this.http.get<{ category: string; count: number }[]>(`${SITE.apiBase}/blog/categories`).subscribe((c) => this.cats.set(c)); this.load(true); }
  initial(name: string) { return (name || 'P').trim().charAt(0).toUpperCase(); }
  pick(c: string) { this.cat.set(c); this.load(true); }
  clear() { this.q = ''; this.cat.set(''); this.load(true); }
  more() { this.page.set(this.page() + 1); this.load(false); }
  jump(e: Event) { e.preventDefault(); document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth' }); }
  load(reset: boolean) {
    if (reset) this.page.set(1);
    this.loading.set(true);
    const params: Record<string, string> = { page: String(this.page()) };
    if (this.cat()) params['category'] = this.cat(); if (this.q.trim()) params['q'] = this.q.trim();
    this.http.get<BlogList>(`${SITE.apiBase}/blog`, { params }).subscribe({
      next: (r) => { this.items.set(reset ? r.items : [...this.items(), ...r.items]); this.pages.set(r.pages); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }
  subscribe() {
    if (!this.email) return;
    this.nBusy.set(true);
    this.http.post(`${SITE.apiBase}/newsletter/subscribe`, { email: this.email }).subscribe({
      next: () => { this.nBusy.set(false); this.email = ''; this.nErr.set(false); this.nMsg.set('Thank you! Please check your inbox to confirm.'); },
      error: (e) => { this.nBusy.set(false); this.nErr.set(true); this.nMsg.set(e.error?.message?.toString() || 'Something went wrong. Please try again.'); },
    });
  }
}
