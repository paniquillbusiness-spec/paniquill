import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { BlogCard, BlogList } from '../models';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="section section--peach">
      <div class="container hero stack">
        <h1>Healing thoughts, shared with you</h1>
        <p class="lead">A safe space to pause, reflect and grow. Explore stories, tools and gentle reminders for your healing journey.</p>
        <form class="search" (ngSubmit)="load(true)" role="search">
          <label class="sr-only" for="bq">Search articles</label>
          <input id="bq" name="q" type="search" [(ngModel)]="q" placeholder="Search articles">
          <button class="btn" type="submit">Search</button>
        </form>
      </div>
    </section>
    <section class="section">
      <div class="container stack stack--lg">
        @if (cats().length) {
          <div class="row" role="group" aria-label="Categories">
            <button type="button" class="chip" [class.active]="!cat()" (click)="pick('')">All</button>
            @for (c of cats(); track c.category) { <button type="button" class="chip" [class.active]="cat() === c.category" (click)="pick(c.category)">{{ c.category }}</button> }
          </div>
        }
        @if (loading() && !items().length) { <p class="muted center">Loading…</p> }
        @else if (!items().length) {
          <div class="card center stack"><h3>New articles are on the way</h3><p class="muted">We are writing our first stories. Subscribe below and we will let you know when they are ready.</p></div>
        } @else {
          <div class="grid grid--3">
            @for (p of items(); track p.id) {
              <article class="post">
                <a [routerLink]="['/blog', p.slug]" class="cover-link">
                  @if (p.coverImage) { <img [src]="p.coverImage" [alt]="p.coverAlt || ''" loading="lazy"> } @else { <div class="img-ph" aria-hidden="true">Cover image</div> }
                </a>
                <p class="eyebrow">{{ p.category }}</p>
                <h3><a [routerLink]="['/blog', p.slug]">{{ p.title }}</a></h3>
                <p class="muted">{{ p.excerpt }}</p>
                <p class="muted small">{{ p.readMinutes }} min read</p>
              </article>
            }
          </div>
          @if (page() < pages()) { <p class="center"><button type="button" class="btn btn--ghost" (click)="more()">Load more</button></p> }
        }
      </div>
    </section>
  `,
  styles: [`
    .hero { max-width: 760px; } .search { display: flex; gap: 12px; flex-wrap: wrap; } .search input { flex: 1 1 200px; min-width: 0; width: 100%; }
    .post { display: grid; gap: 4px; align-content: start; } .post h3 { font-size: 1.35rem; margin: 0; } .post a { text-decoration: none; } .post h3 a { display: inline-block; min-height: 44px; }
    .post p { margin: 0; } .cover-link img, .cover-link .img-ph { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--radius-sm); margin-bottom: 10px; }
  `],
})
export class BlogPage {
  private readonly http = inject(HttpClient);
  readonly items = signal<BlogCard[]>([]); readonly cats = signal<{ category: string; count: number }[]>([]);
  readonly cat = signal(''); readonly page = signal(1); readonly pages = signal(1); readonly loading = signal(true);
  q = '';
  constructor() { this.http.get<{ category: string; count: number }[]>(`${SITE.apiBase}/blog/categories`).subscribe((c) => this.cats.set(c)); this.load(true); }
  pick(c: string) { this.cat.set(c); this.load(true); }
  more() { this.page.set(this.page() + 1); this.load(false); }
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
}
