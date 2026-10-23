import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../seo.service';
import { BlogPostFull } from '../models';
import { SITE } from '../site';

/** One article (Figma Final Version "Blog page" 2999:522). Content comes from the admin blog editor. */
@Component({
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    @if (loading()) { <section class="section"><p class="container center muted">Loading…</p></section> }
    @else if (!post()) { <section class="section"><div class="container center stack"><h1>We could not find that article</h1><a routerLink="/blog" class="btn">Back to the blog</a></div></section> }
    @else {
      <article class="art">
        <div class="col">
          <nav class="crumbs" aria-label="Breadcrumb"><a routerLink="/blog">Blogs</a> <span aria-hidden="true">/</span> <span>Article</span></nav>
          @if (post()!.category) { <span class="cat">{{ post()!.category }}</span> }
          <h1>{{ post()!.title }}</h1>
          <p class="meta">By {{ post()!.authorName || 'Paniquill' }}@if (post()!.publishedAt) { · {{ post()!.publishedAt | date: 'MMMM d, y' }} } · {{ post()!.readMinutes }} min read</p>
          @if (post()!.coverImage) { <img class="cover-img" [src]="post()!.coverImage" [alt]="post()!.coverAlt || ''"> }
          <div class="prose" [innerHTML]="post()!.bodyHtml"></div>
          <aside class="help">
            <h2>Feeling overwhelmed?</h2>
            <p>Try the 90-day guided journal, or talk to a therapist.</p>
            <div class="row"><a routerLink="/shop/anxiety-management-journal" class="btn">See the journal</a><a routerLink="/therapy" class="btn btn--ghost">Find a therapist</a></div>
          </aside>
        </div>
      </article>
    }
  `,
  styles: [`
    .art { padding-block: 40px 64px; }
    .col { max-width: 840px; margin-inline: auto; padding-inline: var(--gutter); box-sizing: content-box; }
    .crumbs { font-size: .8rem; color: var(--muted); margin-bottom: 18px; display: flex; gap: 6px; align-items: center; } .crumbs a { color: var(--muted); text-decoration: none; display: inline-flex; min-height: 44px; align-items: center; } .crumbs a:hover { text-decoration: underline; }
    .cat { display: inline-block; background: var(--sand); color: var(--navy); border-radius: 999px; padding: 4px 16px; font-size: .8rem; font-weight: 500; }
    h1 { font-size: clamp(1.9rem, 2.5vw, 2.25rem); margin: 18px 0 10px; }
    .meta { margin: 0 0 22px; font-size: .85rem; color: var(--muted); }
    .cover-img { width: 100%; aspect-ratio: 840/420; border-radius: 20px; object-fit: cover; margin-bottom: 26px; }
    .prose { font-size: 1.05rem; color: var(--navy); line-height: 1.7; } .prose :is(h2, h3) { margin-top: 1.6em; } .prose img { border-radius: var(--radius-sm); height: auto; }
    .prose a { text-decoration: underline; } .prose blockquote { border-left: 4px solid var(--rose); margin: 1.2em 0; padding-left: 18px; color: var(--muted); }
    .help { margin-top: 36px; background: var(--peach); border-radius: 24px; padding: 30px 36px; display: grid; gap: 10px; }
    .help h2 { margin: 0; font-size: 1.5rem; } .help p { margin: 0 0 8px; color: var(--navy); }
    @media (max-width: 600px) { .help { padding: 22px 20px; } .help .row { display: grid; } .help .btn { width: 100%; } }
  `],
})
export class BlogArticlePage {
  readonly post = signal<BlogPostFull | null>(null); readonly loading = signal(true);
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug'); const seo = inject(SeoService);
    inject(HttpClient).get<{ post: BlogPostFull }>(`${SITE.apiBase}/blog/${slug}`).subscribe({
      next: (r) => { this.post.set(r.post); this.loading.set(false); seo.set({ title: r.post.seoTitle || r.post.title, description: r.post.seoDescription || r.post.excerpt, image: r.post.coverImage, type: 'article' }); },
      error: () => this.loading.set(false),
    });
  }
}
