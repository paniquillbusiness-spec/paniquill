import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarouselComponent } from '../ui/carousel.component';

/** About page (Figma "About / Desktop" 3043:1252 and "/ Mobile" 3065:2230). */
@Component({
  standalone: true,
  imports: [RouterLink, CarouselComponent],
  template: `
    <section class="hero">
      <div class="hero-card">
        <h1><span class="hide-sm">Turning Panic Into Pages, And Pages Into Peace</span><span class="show-sm-only">Turning Panic into Pages, and Pages into Peace</span></h1>
        <p>Paniquill blends gentle technology, human understanding, and mindful journaling to help you slow down, reflect, and breathe a little easier.</p>
        <a routerLink="/therapy" class="btn">Explore therapy</a>
        <a href="#story" class="scroll hide-sm" (click)="jump($event, 'story')"><span aria-hidden="true">↓</span> Scroll</a>
      </div>
      <div class="hero-imgs">
        <img src="/images/about/hero-top.webp" alt="A workshop with people gathered around a speaker" loading="eager">
        <img src="/images/about/hero-bottom.webp" alt="A community session with people seated in a hall" loading="lazy">
      </div>
    </section>

    <section class="section story" id="story">
      <div class="container story-in">
        <img class="story-img" src="/images/about/story.webp" alt="The author holding the Paniquill Anxiety Management Journal" loading="lazy">
        <div class="story-text">
          <h2>Our Story</h2>
          <p class="p1">Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal, and more human. It's more than just journaling. It's about slowing down, reflecting, and finding calm amid chaos.</p>
          <div class="rest">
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
      </div>
    </section>

    <section class="section mission">
      <div class="container">
        <h2>Mission</h2>
        <p>At Paniquill, our mission is to provide a structured and supportive journaling experience that empowers individuals to build lasting habits of mindfulness, reflection, and emotional regulation. Through simple yet powerful tools, we aim to help people understand their emotions, manage stress, and cultivate a balanced, mindful life while spreading awareness about the importance of mental health and holistic well-being.</p>
      </div>
    </section>

    <section class="section approach">
      <div class="container approach-in">
        <div class="ap-head">
          <h2>Our Approach</h2>
          <p class="sub">Science Meets Soul</p>
        </div>
        <div class="approach-img"><img src="/images/about/approach.webp" alt="A silhouette of a person's profile dissolving into smoke" loading="lazy">
          <p class="marquee hide-sm" aria-hidden="true">Anxiety &nbsp; Stress &nbsp; Depression &nbsp; Anxiety &nbsp; Stress</p></div>
        <ul class="pillars hide-sm">
          @for (p of pillars; track p.t) { <li><h3>{{ p.t }}</h3><p>{{ p.d }}</p></li> }
        </ul>
        <div class="show-sm-only">
          <pq-carousel [cols]="3" label="Our approach">
            @for (p of pillars; track p.t) { <article class="pillar-card"><h3>{{ p.t }}</h3><p>{{ p.d }}</p></article> }
          </pq-carousel>
        </div>
      </div>
    </section>

    <section class="section team-sec">
      <div class="container team-head">
        <h2>Our Therapists</h2>
        <p>The minds and hearts behind Paniquill</p>
      </div>
      <!-- Desktop: staggered photo wall. Grey tiles are placeholders until more photos are added. -->
      <div class="wall hide-sm">
        <ul class="wall-row r1">
          <li class="ph" aria-hidden="true"></li>
          @for (m of [team[0], team[1]]; track m.name) { <li><img [src]="m.img" [alt]="m.name" loading="lazy"><span>{{ m.name }}</span></li> }
          <li class="ph" aria-hidden="true"></li><li class="ph" aria-hidden="true"></li>
        </ul>
        <ul class="wall-row r2">
          <li class="ph" aria-hidden="true"></li>
          <li><img [src]="team[2].img" [alt]="team[2].name" loading="lazy"><span>{{ team[2].name }}</span></li>
          <li class="ph" aria-hidden="true"></li><li class="ph" aria-hidden="true"></li><li class="ph" aria-hidden="true"></li>
        </ul>
      </div>
      <div class="container show-sm-only">
        <pq-carousel [cols]="3" label="Our therapists">
          @for (m of mobileTeam; track m.name) { <figure class="m-member"><img [src]="m.img" [alt]="m.name" loading="lazy"><figcaption>{{ m.name }}</figcaption></figure> }
        </pq-carousel>
      </div>
      <p class="center join"><a routerLink="/contact" [queryParams]="{ topic: 'collaboration' }" class="btn join-btn">Join As A Therapist</a></p>
    </section>

    <section class="cta">
      <div class="container cta-in">
        <h2>Begin Your Calm Journey Today</h2>
        <div class="row">
          <a routerLink="/journal-hub" class="btn btn--light b1">Start Journaling</a>
          <a routerLink="/therapy" class="btn btn--light">Book A Therapy Session</a>
        </div>
      </div>
    </section>
    <div class="after-cta hide-sm"></div>
  `,
  styles: [`
    h1, h2, h3 { color: var(--navy); }
    /* Hero: nearly full-bleed, 22px from the edges */
    .hero { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; padding: 10px 22px 0; max-width: 1920px; margin-inline: auto; height: clamp(530px, 51.4vw, 740px); }
    .hero-card { background: var(--peach); border-radius: 4px; padding: clamp(40px, 5vw, 60px); display: grid; gap: 20px; align-content: center; justify-items: start; position: relative; }
    .hero-card h1 { font-size: clamp(2rem, 3.3vw, 3rem); margin: 0; max-width: 580px; line-height: 1.25; }
    .hero-card p { margin: 0; max-width: 520px; color: var(--navy); }
    .scroll { position: absolute; left: clamp(40px, 5vw, 60px); bottom: 40px; display: inline-flex; gap: 14px; align-items: center; text-decoration: none; color: var(--navy); font-size: .9rem; min-height: 44px; }
    .scroll span { font-size: 1.8rem; }
    .hero-imgs { display: grid; gap: 20px; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); min-height: 0; }
    .hero-imgs img { width: 100%; height: 100%; object-fit: cover; border-radius: 4px; min-height: 0; }

    .story-in { display: grid; grid-template-columns: minmax(0, 600px) minmax(0, 1fr); gap: clamp(32px, 3.2vw, 45px); align-items: center; }
    .story-img { width: 100%; aspect-ratio: 600/622; object-fit: cover; border-radius: 4px; }
    .story-text { max-width: 600px; }
    .story-text h2 { margin: 0 0 24px; font-size: clamp(2rem, 3.3vw, 3rem); }
    .story-text p, .story-text li { color: var(--muted); font-size: 1.05rem; line-height: 1.6; }
    .story-text p { margin: 0 0 14px; }
    .story-text ul { margin: 0 0 14px; padding-left: 20px; }

    .mission h2 { font-size: clamp(2rem, 3.3vw, 3rem); margin: 0 0 24px; }
    .mission p { color: var(--muted); font-size: 1.05rem; line-height: 1.6; max-width: 1200px; margin: 0; }

    .approach-in { display: grid; grid-template-columns: minmax(0, 690px) minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 45px; align-items: start; }
    .ap-head { grid-column: 2; grid-row: 1; }
    .ap-head h2 { font-size: clamp(2rem, 3.3vw, 3rem); margin: 0 0 12px; }
    .sub { margin: 0; color: var(--muted); font-style: italic; font-size: .9rem; }
    .approach-img { grid-column: 1; grid-row: 1 / span 2; position: relative; overflow: hidden; border-radius: 4px; }
    .approach-img img { width: 100%; aspect-ratio: 690/596; object-fit: cover; display: block; }
    .marquee { position: absolute; left: 0; right: 0; bottom: 0; margin: 0; background: rgba(255,255,255,.35); color: #fff; font-weight: 600; padding: 16px 0; white-space: nowrap; overflow: hidden; font-size: clamp(1.4rem, 2.2vw, 2rem); letter-spacing: .5px; text-shadow: 0 1px 6px rgba(0,0,0,.25); }
    .pillars { grid-column: 2; grid-row: 2; list-style: none; padding: 0; margin: 28px 0 0; display: grid; gap: 28px; }
    .pillars h3 { font-family: var(--font-body); font-weight: 600; font-size: clamp(1.4rem, 2.2vw, 2rem); margin: 0 0 8px; }
    .pillars p { margin: 0; color: var(--muted); }

    .team-sec { overflow: hidden; }
    .team-head { padding-left: clamp(20px, 14.9vw, 214px); }
    .team-head h2 { font-size: clamp(2rem, 3.3vw, 3rem); margin: 0 0 12px; }
    .team-head p { margin: 0 0 40px; color: var(--navy); }
    .wall { display: grid; gap: 47px; }
    .wall-row { list-style: none; margin: 0; padding: 0; display: flex; justify-content: center; gap: 47px; }
    .wall-row.r1 { transform: translateX(-70px); } .wall-row.r2 { transform: translateX(-257px); }
    .wall-row li { flex: none; width: clamp(200px, 21.3vw, 307px); aspect-ratio: 1; position: relative; overflow: hidden; }
    .wall-row li.ph { background: var(--grey); }
    .wall-row img { width: 100%; height: 100%; object-fit: cover; }
    .wall-row span { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,.45); color: #fff; text-align: center; padding: 14px; font-weight: 600; font-size: clamp(1.3rem, 2.2vw, 2rem); }
    .join { margin-top: 48px; }
    .join-btn { background: #eae9e9; color: #000; border-color: #eae9e9; }
    .join-btn:hover { background: var(--peach); }

    .cta { background: url('/images/about/cta.webp') center / cover; min-height: clamp(260px, 22.2vw, 320px); display: flex; align-items: center; }
    .cta-in { display: grid; gap: 22px; padding-block: 48px; }
    .cta h2 { margin: 0; font-size: clamp(1.8rem, 3.3vw, 3rem); }
    .after-cta { height: 150px; }

    @media (max-width: 860px) {
      .hero { grid-template-columns: minmax(0, 1fr); padding: 0; gap: 0; background: var(--peach); height: auto; }
      .hero-card { min-height: 0; padding: 40px 16px 16px; border-radius: 0; gap: 16px; }
      .hero-card h1 { font-size: 2.125rem; }
      .hero-card p { color: #4d596e; }
      .hero-card .btn { width: 100%; }
      .hero-imgs { grid-template-rows: none; gap: 16px; padding: 0 16px 40px; }
      .approach-in { grid-template-rows: none; }
      .hero-imgs img { height: 230px; border-radius: 24px; }
      .story-in { grid-template-columns: minmax(0, 1fr); gap: 0; }
      .story-text { display: contents; }
      .story-text h2 { order: 0; font-size: 1.875rem; margin-bottom: 16px; } .p1 { order: 1; margin-bottom: 20px !important; }
      .story-img { order: 2; border-radius: 24px; aspect-ratio: 1; margin-bottom: 20px; }
      .rest { order: 3; }
      .mission { background: var(--cream); }
      .mission h2 { font-size: 1.875rem; margin-bottom: 16px; }
      .approach-in { grid-template-columns: minmax(0, 1fr); gap: 20px; }
      .ap-head, .approach-img { grid-column: 1; grid-row: auto; }
      .ap-head { text-align: center; } .ap-head h2 { font-size: 1.875rem; }
      .sub { font-style: normal; font-size: 1rem; }
      .approach-img { border-radius: 24px; } .approach-img img { aspect-ratio: 358/300; }
      .pillar-card { background: var(--peach); border-radius: 24px; padding: 20px; display: grid; gap: 6px; }
      .pillar-card h3 { margin: 0; font-size: 1.5rem; } .pillar-card p { margin: 0; color: var(--muted); font-size: .9rem; }
      .team-sec { background: var(--peach); }
      .team-head { padding-left: var(--gutter); text-align: center; }
      .team-head h2 { font-size: 1.875rem; } .team-head p { margin-bottom: 20px; color: var(--muted); }
      .m-member { margin: 0; display: grid; gap: 12px; }
      .m-member img { width: 240px; height: 320px; object-fit: cover; border-radius: 24px; }
      .m-member figcaption { font-family: var(--font-head); font-weight: 700; font-size: 1.375rem; color: var(--navy); }
      .join { margin: 24px var(--gutter) 0; }
      .join-btn { width: 100%; background: transparent; color: var(--navy); border: 1.5px solid var(--navy); }
      .cta { background: linear-gradient(rgba(0,51,102,.6), rgba(0,51,102,.6)), url('/images/about/cta.webp') center / cover; min-height: 420px; align-items: flex-end; }
      .cta h2 { color: #fff; font-size: 2rem; }
      .cta .row { display: grid; gap: 14px; } .cta .btn { width: 100%; }
      .cta .b1 { background: var(--navy); color: #fff; border-color: var(--navy); }
    }
  `],
})
export class AboutPage {
  readonly pillars = [
    { t: 'Reflect', d: 'Guided journaling tools for self-awareness' },
    { t: 'Reframe', d: 'CBT-inspired prompts and reflections' },
    { t: 'Reconnect', d: 'Therapy and AI companions for ongoing support' },
  ];
  /* Names/photos come from the Figma design; the owner must confirm them before launch. */
  readonly team = [
    { name: 'Keethai', img: '/images/about/team-keethai.webp' },
    { name: 'Roshini', img: '/images/about/team-roshini.webp' },
    { name: 'Ashima', img: '/images/about/team-ashima.webp' },
  ];
  readonly mobileTeam = [this.team[1], this.team[0], this.team[2]];

  jump(e: Event, id: string) { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
