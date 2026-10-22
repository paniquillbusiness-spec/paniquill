import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Product } from '../models';
import { SITE, hasDiscount, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div class="container">
        <h1>Turn Panic Into Pages,<br>Find Calm Within</h1>
        <p>A mindful space where journaling meets therapy, supported by modern science and ancient wisdom.</p>
        <a routerLink="/shop" class="btn">Start Your Journey</a>
      </div>
    </section>

    <section class="section center">
      <div class="container">
        <h2>Healing Through Words, Guided By Care</h2>
        <p class="muted">We blend journaling, therapy and gentle digital tools to help you understand your emotions, manage anxiety and rediscover peace.</p>
        <!-- Add a photo strip here: put images in web/public/images and use <img src="images/...."> -->
      </div>
    </section>

    <section class="section section--peach">
      <div class="container split">
        <div>
          <h2>Find The Help You Need Today</h2>
          <p>Certified therapists specialise in anxiety, stress and emotional resilience.</p>
          <div class="row">
            <span class="badge">Anxiety</span><span class="badge">Depression</span><span class="badge">Stress</span><span class="badge">PTSD &amp; Trauma</span>
          </div>
          <p></p>
          <a routerLink="/therapy" class="btn">Match Me With A Therapist</a>
        </div>
        <div class="card card--white">
          <h3>Anxiety Meter Test</h3>
          <p>A quick, private check-in to understand your anxiety levels and get personalised tips.</p>
          <a routerLink="/hub" class="btn btn--ghost">Try it free for 7 days</a>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2 class="center">Tools That Help You Heal</h2>
        <div class="grid grid--2 products">
          @for (p of products(); track p.id) {
            <article class="card">
              <div class="img-ph">{{ p.name }}<br>(add product photo)</div>
              <h3>{{ p.name }}</h3>
              <p class="muted">{{ p.tagline }}</p>
              <p class="price">{{ rupees(p.pricePaise) }} <span class="was" [hidden]="!hasDiscount(p.mrpPaise, p.pricePaise)">{{ rupees(p.mrpPaise) }}</span></p>
              <a [routerLink]="['/shop', p.slug]" class="btn">View</a>
            </article>
          }
        </div>
      </div>
    </section>

    <section class="section section--cream center">
      <div class="container">
        <h2>Your Free Week In Journal Hub</h2>
        <p>Create an account and try Mood Mirror, Reflection Prompts, Sample Journal Pages and the Anxiety Meter free for 7 days.</p>
        <a routerLink="/login" class="btn">Create a free account</a>
      </div>
    </section>
  `,
  styles: [`
    .hero { background: linear-gradient(120deg, #c9c6e4, #9db4dc); padding: clamp(60px, 12vw, 150px) 0; }
    .hero h1 { max-width: 14ch; }
    .hero p { max-width: 46ch; font-size: 1.1rem; }
    .products .card { display: grid; gap: 6px; align-content: start; }
  `],
})
export class HomePage {
  readonly products = signal<Product[]>([]);
  readonly rupees = rupees;
  readonly hasDiscount = hasDiscount;

  constructor() {
    inject(HttpClient)
      .get<Product[]>(`${SITE.apiBase}/products`)
      .subscribe({ next: (p) => this.products.set(p.slice(0, 2)), error: () => this.products.set([]) });
  }
}
