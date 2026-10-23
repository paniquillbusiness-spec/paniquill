import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../seo.service';
import { BlogCard, BlogPostFull } from '../models';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (loading()) { <section class="section"><p class="container center muted">Loading…</p></section> }
    @else if (!post()) { <section class="section"><div class="container center stack"><h1>We could not find that article</h1><a routerLink="/blog" class="btn">Back to the blog</a></div></section> }
    @else {
      <article class="section">
        <div class="container container--narrow stack stack--lg">
          <a routerLink="/blog" class="small back">← All articles</a>
          <header class="stack">
            <p class="eyebrow">{{ post()!.category }}</p>
            <h1>{{ post()!.title }}</h1>
            <p class="muted small">By {{ post()!.authorName || 'Paniquill' }} · {{ post()!.readMinutes }} min read</p>
          </header>
          @if (post()!.coverImage) { <img class="cover-img" [src]="post()!.coverImage" [alt]="post()!.coverAlt || ''"> }
          <div class="prose" [innerHTML]="post()!.bodyHtml"></div>
        </div>
      </article>
      @if (related().length) {
        <section class="section section--peach"><div class="container stack stack--lg"><h2>Keep reading</h2>
          <div class="grid grid--3">@for (p of related(); track p.id) {
            <a class="card card--white stack rel" [routerLink]="['/blog', p.slug]"><p class="eyebrow">{{ p.category }}</p><h4>{{ p.title }}</h4><p class="muted small">{{ p.readMinutes }} min read</p></a>
          }</div></div></section>
      }
    }
  `,
  styles: [`
    .cover-img { width: 100%; border-radius: var(--radius); max-height: 460px; object-fit: cover; }
    .prose { font-size: 1.05rem; } .prose :is(h2, h3) { margin-top: 1.6em; } .prose img { border-radius: var(--radius-sm); height: auto; }
    .prose a { text-decoration: underline; } .prose blockquote { border-left: 4px solid var(--rose); margin: 1.2em 0; padding-left: 18px; color: var(--muted); }
    .rel { text-decoration: none; } .rel h4, .rel p { margin: 0; }
  `],
})
export class BlogArticlePage {
  readonly post = signal<BlogPostFull | null>(null); readonly related = signal<BlogCard[]>([]); readonly loading = signal(true);
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug'); const seo = inject(SeoService);
    inject(HttpClient).get<{ post: BlogPostFull; related: BlogCard[] }>(`${SITE.apiBase}/blog/${slug}`).subscribe({
      next: (r) => { this.post.set(r.post); this.related.set(r.related); this.loading.set(false); seo.set({ title: r.post.seoTitle || r.post.title, description: r.post.seoDescription || r.post.excerpt, image: r.post.coverImage, type: 'article' }); },
      error: () => this.loading.set(false),
    });
  }
}
