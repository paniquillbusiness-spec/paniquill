import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero-wrap">
      <div class="container hero">
        <div class="hero-card">
          <h1>Turning Panic Into Pages, And Pages Into Peace</h1>
          <p>Paniquill blends gentle technology, human understanding, and mindful journaling to help you slow down, reflect, and breathe a little easier.</p>
          <a routerLink="/therapy" class="btn">Explore Therapy</a>
        </div>
        <div class="hero-imgs">
          <img src="/images/about/hero-top.webp" alt="A workshop with people gathered around a speaker" loading="eager">
          <img src="/images/about/hero-bottom.webp" alt="A community session with people seated in a hall" loading="lazy">
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container split">
        <img class="rounded" src="/images/about/story.webp" alt="The author holding the Paniquill Anxiety Management Journal" loading="lazy">
        <div>
          <h2>Our Story</h2>
          <p>Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal, and more human. It's more than just journaling. It's about slowing down, reflecting, and finding calm amid chaos.</p>
          <p>Through guided prompts and mindful exercises, Paniquill helps you:</p>
          <ul>
            <li>Understand your emotional triggers</li>
            <li>Build self-awareness and acceptance</li>
            <li>Track your moods and patterns over time</li>
            <li>Cultivate mindfulness and emotional balance</li>
          </ul>
          <p>In a world where millions silently struggle with stress and anxiety, Paniquill aims to be your safe space where you can turn panic into pages, and reflection into healing.</p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container container--narrow">
        <h2>Mission</h2>
        <p>At Paniquill, our mission is to provide a structured and supportive journaling experience that empowers individuals to build lasting habits of mindfulness, reflection, and emotional regulation. Through guided prompts, we aim to help people understand their emotions, manage stress, and cultivate a balanced, mindful life while spreading awareness about the importance of mental health and holistic wellbeing.</p>
      </div>
    </section>

    <section class="section">
      <div class="container split">
        <div class="approach-img"><img class="rounded" src="/images/about/approach.webp" alt="A silhouette of a person's profile dissolving into smoke" loading="lazy">
          <p class="marquee" aria-hidden="true">Anxiety · Stress · Depression · Anxiety · Stress</p></div>
        <div>
          <h2>Our Approach</h2>
          <p class="muted"><em>Science Meets Soul</em></p>
          <h4>Reflect</h4><p class="muted">Guided journaling tools for self-awareness</p>
          <h4>Reframe</h4><p class="muted">CBT-inspired prompts and reflections</p>
          <h4>Reconnect</h4><p class="muted">Therapy and AI companions for ongoing support</p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2 class="center">Our Therapists</h2>
        <p class="center muted">The minds and hearts behind your healing</p>
        <ul class="team">
          @for (m of team; track m.name) {
            <li><img [src]="m.img" [alt]="m.name" loading="lazy"><span>{{ m.name }}</span></li>
          }
        </ul>
        <p class="center"><a routerLink="/contact" [queryParams]="{ topic: 'collaboration' }" class="btn btn--ghost">Join As A Therapist</a></p>
      </div>
    </section>

    <section class="cta">
      <div class="container stack">
        <h2>Begin Your Calm Journey Today</h2>
        <div class="row">
          <a routerLink="/journal-hub" class="btn btn--light">Start Journaling</a>
          <a routerLink="/therapy" class="btn btn--light">Book A Therapy Session</a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .hero-wrap { padding-block: 16px 0; } .hero { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: stretch; }
    .hero-card { background: var(--peach); border-radius: 4px; padding: clamp(24px, 5vw, 72px); display: grid; gap: 16px; align-content: center; justify-items: start; }
    .hero-card h1, .hero-card p { margin: 0; } .hero-card h1 { font-size: clamp(1.9rem, 3.4vw, 3rem); }
    .hero-imgs { display: grid; gap: 16px; } .hero-imgs img { width: 100%; height: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 4px; }
    .rounded { width: 100%; border-radius: 4px; aspect-ratio: 4/4.2; object-fit: cover; }
    .approach-img { position: relative; } .marquee { position: absolute; left: 0; right: 0; bottom: 0; margin: 0; background: rgba(255,255,255,.55); color: var(--navy); font-weight: 600; padding: 10px 16px; white-space: nowrap; overflow: hidden; font-size: 1.1rem; }
    h4 { font-family: var(--font-body); font-weight: 600; margin: 18px 0 2px; } .split p { margin-bottom: .8em; }
    .team { list-style: none; padding: 0; margin: 32px 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; max-width: 900px; margin-inline: auto; }
    .team li { position: relative; border-radius: 4px; overflow: hidden; } .team img { width: 100%; aspect-ratio: 3/4; object-fit: cover; }
    .team span { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,.45); color: #fff; text-align: center; padding: 10px; font-weight: 500; }
    .cta { background: linear-gradient(rgba(243,207,160,.35), rgba(0,51,102,.2)), url('/images/about/cta.webp') center / cover; min-height: 320px; display: flex; align-items: center; padding-block: 48px; }
    .cta h2 { color: #fff; margin: 0; text-shadow: 0 1px 12px rgba(0,0,0,.35); }
    @media (max-width: 860px) { .hero { grid-template-columns: 1fr; } .hero-imgs { grid-template-columns: 1fr 1fr; } .hero-imgs img { aspect-ratio: 1; } .team { gap: 10px; } }
  `],
})
export class AboutPage {
  readonly site = SITE;
  /* Names/photos come from the Figma design; the owner must confirm them before launch. */
  readonly team = [
    { name: 'Keethai', img: '/images/about/team-keethai.webp' },
    { name: 'Roshini', img: '/images/about/team-roshini.webp' },
    { name: 'Ashima', img: '/images/about/team-ashima.webp' },
  ];
}
