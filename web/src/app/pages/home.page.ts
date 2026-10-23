import { Component, OnDestroy, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CarouselComponent } from '../ui/carousel.component';

interface HeroSlide { title: string; titleA: string; titleB: string; text: string; img: string; alt: string; url: string; pos: string }

@Component({
  standalone: true,
  imports: [RouterLink, CarouselComponent],
  template: `
    <!-- 01 Hero -->
    <section class="hero">
      <div class="hero-copy container">
        <h1 class="cap">Turn Panic Into Pages<br class="hide-sm"> Find Calm Within</h1>
        <p class="lead">A mindful space where journaling meets therapy — supported by modern science and ancient wisdom.</p>
        <a routerLink="/journal-hub" class="btn">Start Your Journey</a>
      </div>

      <div class="hero-band">
        <div class="slides" (mouseenter)="hover.set(true)" (mouseleave)="hover.set(false)" (focusin)="hover.set(true)" (focusout)="hover.set(false)">
          @for (sl of slides; track sl.url; let i = $index) {
            <div class="slide" [class.on]="i === idx()" [attr.aria-hidden]="i !== idx()" [attr.inert]="i !== idx() ? '' : null">
              <div class="band-label"><strong>{{ sl.titleA }}<br>{{ sl.titleB }}</strong></div>
              <a class="glass journal-card" [routerLink]="sl.url" [attr.aria-label]="sl.title + ': ' + sl.text">
                <img [src]="sl.img" [alt]="sl.alt" width="170" height="181" [attr.loading]="i === 0 ? 'eager' : 'lazy'" [style.object-position]="sl.pos">
                <div class="cap-text"><strong class="show-sm-only">{{ sl.title }}</strong><p>{{ sl.text }}</p></div>
              </a>
            </div>
          }
          <div class="hero-dots" role="group" aria-label="Hero slides">
            @for (sl of slides; track sl.url; let i = $index) {
              <button type="button" class="dot" [class.on]="i === idx()" [attr.aria-label]="'Show slide ' + (i + 1) + ': ' + sl.title" [attr.aria-current]="i === idx()" (click)="go(i)"></button>
            }
            <button type="button" class="pp" [attr.aria-label]="paused() ? 'Play slideshow' : 'Pause slideshow'" (click)="paused.set(!paused())">{{ paused() ? '▶' : '❚❚' }}</button>
          </div>
        </div>
        <div class="ai-label"><strong>AI Companions<br>That Listen</strong></div>
        <div class="glass coming">
          <strong>Coming Soon</strong>
          <p>Intelligent companions designed to listen with empathy, understand your emotions, and support your journey toward calm and clarity.</p>
        </div>
      </div>
    </section>

    <!-- 02 Intro collage -->
    <section class="section intro">
      <div class="section-head">
        <h2 class="cap">Healing Through Words, Guided by Care</h2>
        <p class="lead">We blend journaling, therapy, and AI to help you understand your emotions, manage anxiety, and rediscover peace.</p>
      </div>
      <div class="collage hide-sm" aria-label="Photos from a Paniquill journaling event">
        <img class="c c-left" src="/images/home/collage-1.webp" alt="Readers standing together holding the journal" width="268" height="323" loading="lazy">
        <img class="c c-right" src="/images/home/collage-2.webp" alt="Guests browsing the journal at a Paniquill event" width="268" height="323" loading="lazy">
        <img class="c c-mid" src="/images/home/collage-3.webp" alt="An audience listening during a Paniquill event" width="296" height="374" loading="lazy">
      </div>
      <div class="container show-sm-only">
        <pq-carousel [cols]="3" label="Event photos">
          <img class="slide-photo" src="/images/home/collage-1.webp" alt="Readers standing together holding the journal" loading="lazy">
          <img class="slide-photo" src="/images/home/collage-3.webp" alt="An audience listening during a Paniquill event" loading="lazy">
          <img class="slide-photo" src="/images/home/collage-2.webp" alt="Guests browsing the journal at a Paniquill event" loading="lazy">
        </pq-carousel>
      </div>
    </section>

    <!-- 03 Find help -->
    <section class="section section--peach find">
      <div class="container find-grid">
        <div class="find-head">
          <h2 class="cap">Find the Help You Need Today</h2>
          <p class="lead">Our certified therapists specialize in anxiety, stress, and emotional resilience.</p>
        </div>
        <div class="find-text">
          <div class="chips">
            <a class="chip" [routerLink]="['/therapy']" [queryParams]="{ topic: 'anxiety' }">Anxiety</a>
            <a class="chip" [routerLink]="['/therapy']" [queryParams]="{ topic: 'depression' }">Depression</a>
            <a class="chip" [routerLink]="['/therapy']" [queryParams]="{ topic: 'stress' }">Stress</a>
            <a class="chip" [routerLink]="['/therapy']" [queryParams]="{ topic: 'ptsd-trauma' }">PTSD &amp; Trauma</a>
          </div>
          <a routerLink="/therapy" fragment="matching" class="btn">Match Me With a Therapist</a>
        </div>
        <img class="find-photo" src="/images/home/find-help.webp" alt="A person sitting with a therapist during a session" width="433" height="560" loading="lazy">
        <div class="meter-card">
          <h3 class="cap">Anxiety Meter Test</h3>
          <p class="lead">Take a quick test to understand your anxiety levels and get personalized tips to manage stress.</p>
          <a routerLink="/hub/anxiety-meter" class="btn"><span class="hide-sm">Test Your Anxiety Level</span><span class="show-sm-only">Take the test</span></a>
        </div>
      </div>
    </section>

    <!-- 04 AI tools -->
    <section class="section tools">
      <div class="tools-stage hide-sm" aria-hidden="false">
        <div class="t t1"><em>Sample Journal Pages</em><p>Experience how guided journaling feels before committing.</p></div>
        <div class="t t2"><em>Journaling Companion</em><p>Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p></div>
        <div class="t t3" aria-hidden="true"><em>Journaling Companion</em><p>Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p></div>
        <div class="t t4"><em>Mood Mirror</em><p>A self-awareness tool to track emotions and spot patterns in your mental health journey.</p></div>
        <div class="t t5"><em>Therapy Matchmaker</em><p>Answer a few gentle questions and let our AI guide you to the therapist who truly understands your needs.</p></div>
        <div class="tools-center">
          <h2 class="cap">AI Tools crafted for Your Calm Journey</h2>
          <a routerLink="/journal-hub" class="btn">Explore Features</a>
        </div>
      </div>
      <div class="container show-sm-only">
        <h2 class="center cap">AI Tools Crafted For Your Calm Journey</h2>
        <pq-carousel [cols]="2" label="AI tools">
          <article class="tool-card"><span class="num">01</span><h4><em>Sample Journal Pages</em></h4><p>Experience how guided journaling feels before committing.</p></article>
          <article class="tool-card"><span class="num">02</span><h4><em>Journaling Companion</em></h4><p>Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p></article>
          <article class="tool-card"><span class="num">03</span><h4><em>Mood Mirror</em></h4><p>A self-awareness tool to track emotions and spot patterns in your mental health journey.</p></article>
          <article class="tool-card"><span class="num">04</span><h4><em>Therapy Matchmaker</em></h4><p>Answer a few gentle questions and let our AI guide you to the therapist who truly understands your needs.</p></article>
        </pq-carousel>
        <p class="center"><a routerLink="/journal-hub" class="btn">Explore Features</a></p>
      </div>
    </section>

    <!-- 05 Products -->
    <section class="section section--peach products">
      <div class="container">
        <div class="section-head left">
          <h2 class="cap">Tools That Help You Heal</h2>
          <p class="lead">Explore mindful journals and affirmation cards crafted to support your journey.</p>
        </div>

        <div class="hide-sm">
          <div class="feature">
            <img class="f-img" src="/images/home/journal.webp" alt="The Anxiety Management Journal, a blue book on a desk" width="370" height="417" loading="lazy">
            <div class="f-text">
              <h3 class="cap">Anxiety Management Journal</h3>
              <p class="muted">Turning panic into pages</p>
              <p class="muted lead">Do you find yourself constantly swelling on the same thoughts or scenarios, even when they're not immediately relevant?</p>
              <a routerLink="/shop/anxiety-management-journal" class="btn btn--arrow">Buy Now <span class="arrow" aria-hidden="true">→</span></a>
            </div>
          </div>
          <div class="feature reverse">
            <img class="f-img" src="/images/home/care-box.webp" alt="The Care in a Box gift box filled with journals and cards" width="370" height="417" loading="lazy">
            <div class="f-text">
              <h3 class="cap">Care in a Box</h3>
              <p class="muted lead">A pocket-sized bundle of love, created to brighten days and hearts. Whether it's a gift for someone special or a treat for yourself, Care in a Box is filled with mindful moments and cheerful keepsakes.</p>
              <a routerLink="/shop/care-in-a-box" class="btn btn--arrow">Buy Now <span class="arrow" aria-hidden="true">→</span></a>
            </div>
          </div>
        </div>

        <div class="show-sm-only">
          <pq-carousel [cols]="2" label="Products">
            <article class="p-card">
              <img src="/images/home/journal.webp" alt="The Anxiety Management Journal" loading="lazy">
              <h4>Anxiety Management Journal</h4>
              <p>Turning panic into pages. A 90-day guided journal.</p>
              <a routerLink="/shop/anxiety-management-journal" class="btn btn--block">Buy Now</a>
            </article>
            <article class="p-card">
              <img src="/images/home/care-box.webp" alt="The Care in a Box gift box" loading="lazy">
              <h4>Care in a Box</h4>
              <p>A pocket-sized bundle of love, created to brighten days and hearts.</p>
              <a routerLink="/shop/care-in-a-box" class="btn btn--block">Buy Now</a>
            </article>
          </pq-carousel>
        </div>
      </div>
    </section>

    <!-- 06 Free week strip -->
    <section class="section section--cream free-week">
      <div class="container center">
        <h2 class="cap">Your Free Week In Journal Hub</h2>
        <p class="lead">Create an account and try Mood Mirror, Reflection Prompts, Sample Journal Pages and the Anxiety Meter free for 7 days.</p>
        <a routerLink="/signup" class="btn">Create a free account</a>
      </div>
    </section>
  `,
  styles: [`
    :host { display: block; }
    /* ---- Hero ---- */
    .hero { position: relative; min-height: clamp(680px, 62.7vw, 1000px); margin-top: calc(var(--header-h) * -1); padding-top: var(--header-h); display: flex; flex-direction: column; justify-content: space-between;
      background: linear-gradient(rgba(217,217,217,.35), rgba(217,217,217,.35)), url('/images/home/hero.webp') center / cover no-repeat; }
    .hero-copy { padding-top: clamp(64px, 9vw, 130px); padding-left: clamp(20px, 7.1vw, 102px); display: grid; gap: 22px; justify-items: start; }
    .hero-copy h1 { margin: 0; max-width: 11em; }
    .hero-copy .lead { max-width: 693px; margin: 0; }
    .hero-band { display: grid; grid-template-columns: 16% 28.5% 1fr 29.2%; align-items: stretch; border-top: 2px solid rgba(0,51,102,.35); min-height: 272px; position: relative; margin-top: 56px; }
    .hero-band::before { content: ''; position: absolute; left: 50%; top: 0; bottom: 0; border-left: 2px solid rgba(0,51,102,.35); }
    .band-label { padding: 38px 0 0 clamp(20px, 3.6vw, 52px); font-size: clamp(1.1rem, 1.7vw, 1.5rem); line-height: 1.5; }
    .ai-label { padding: 38px 0 0 clamp(20px, 3.6vw, 52px); font-size: clamp(1.1rem, 1.7vw, 1.5rem); line-height: 1.5; }
    .ai-label { padding-left: clamp(20px, 2.3vw, 33px); }
    .slides { grid-column: 1 / 3; display: grid; position: relative; }
    .slide { grid-area: 1 / 1; display: grid; grid-template-columns: 36% 64%; opacity: 0; visibility: hidden; transition: opacity .6s ease, visibility .6s; }
    .slide.on { opacity: 1; visibility: visible; }
    .hero-dots { position: absolute; left: clamp(20px, 3.6vw, 52px); bottom: 26px; display: flex; align-items: center; gap: 10px; }
    .dot { width: 9px; height: 9px; min-height: 0; padding: 0; border-radius: 50%; border: 0; background: rgba(255,255,255,.8); cursor: pointer; position: relative; transition: width .25s; }
    .dot::before { content: ''; position: absolute; inset: -17px -6px; }
    .dot.on { width: 26px; border-radius: 999px; background: var(--navy); }
    .pp { background: none; border: 0; color: var(--navy); font-size: .6rem; width: 44px; height: 44px; min-height: 0; padding: 0; cursor: pointer; border-radius: 50%; letter-spacing: -1px; }
    .pp:hover { background: rgba(255,255,255,.4); }
    .cap-text { display: grid; gap: 4px; }
    .glass { background: rgba(217,217,217,.4); backdrop-filter: blur(2px); }
    .journal-card { margin: 26px 0 34px; border-radius: 12px; display: flex; align-items: center; gap: 18px; padding: 15px; text-decoration: none; }
    .journal-card img { width: 170px; max-width: 45%; height: 181px; object-fit: cover; object-position: center 66%; border-radius: 12px; flex: none; }
    .journal-card p { margin: 0; text-align: center; font-size: 1rem; line-height: 1.5; }
    .journal-card .cap-text { flex: 1; }
    .coming { align-self: end; padding: 28px 32px; font-size: 1.125rem; line-height: 1.5; }
    .coming strong { display: block; font-size: 1.3rem; margin-bottom: 2px; }
    .coming p { margin: 0; }

    /* ---- Collage ---- */
    .intro { padding-bottom: clamp(32px, 6vw, 90px); overflow: hidden; }
    .collage { position: relative; width: min(100%, 1440px); margin-inline: auto; height: clamp(300px, 29vw, 420px); }
    .collage .c { position: absolute; border-radius: 12px; object-fit: cover; box-shadow: 0 6px 20px rgba(0,0,0,.08); }
    .c-mid { left: 39.8%; top: 0; width: 20.6%; aspect-ratio: 296/374; z-index: 3; }
    .c-left { left: 27.2%; top: 6.5%; width: 17.5%; aspect-ratio: 268/323; transform: rotate(-9.9deg); object-position: 18% 50%; z-index: 1; }
    .c-right { left: 56%; top: 6.5%; width: 17.5%; aspect-ratio: 268/323; transform: rotate(10deg); object-position: 62% 50%; z-index: 2; }
    .slide-photo { border-radius: 16px; aspect-ratio: 4/3; object-fit: cover; }

    /* ---- Find help ---- */
    .find { padding-block: clamp(44px, 6vw, 80px); }
    .find-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 433px) minmax(0, 1fr); column-gap: clamp(24px, 4vw, 57px); row-gap: 40px; align-items: stretch; }
    .find-head { grid-column: 1 / -1; display: grid; gap: 20px; }
    .find-head h2 { margin: 0; }
    .find-head .lead { margin: 0; max-width: 28em; }
    .find-text { display: grid; gap: 20px; align-content: start; }
    .chips { display: grid; gap: 15px; max-width: 407px; margin: 8px 0 12px; }
    .chips .chip { justify-content: center; min-height: 67px; font-size: 1.125rem; }
    .find-text .btn { justify-self: start; min-height: 60px; font-size: 1.1rem; }
    .find-photo { width: 100%; height: 100%; max-height: 560px; object-fit: cover; border-radius: 12px; }
    .meter-card { align-self: end; display: grid; gap: 16px; padding-bottom: 8px; }
    .meter-card h3 { margin: 0; }
    .meter-card p { margin: 0; }
    .meter-card .btn { justify-self: start; }

    /* ---- AI tools stage (desktop) ---- */
    .tools { overflow: hidden; padding-block: 0; }
    .tools-stage { position: relative; height: clamp(520px, 48.6vw, 760px); max-width: 1440px; margin-inline: auto; }
    .t { position: absolute; width: 29%; }
    .t em { display: block; font-family: var(--font-body); font-size: clamp(1.4rem, 2.5vw, 2.25rem); color: #000; line-height: 1.25; white-space: nowrap; }
    .t p { color: var(--muted); font-size: 1rem; margin: 8px 0 0; }
    .t1 { left: 26.3%; top: 11.8%; } .t2 { left: -19.2%; top: 33.7%; } .t3 { left: 92.6%; top: 19.6%; }
    .t4 { left: 13.4%; top: 72.4%; } .t5 { left: 69.2%; top: 76.3%; }
    .tools-center { position: absolute; left: 50%; top: 41%; transform: translateX(-50%); text-align: center; width: min(800px, 56%); display: grid; gap: 28px; justify-items: center; }
    .tools-center h2 { margin: 0; }
    .tool-card { background: var(--cream); border-radius: 24px; padding: 24px; min-height: 220px; display: grid; align-content: start; gap: 8px; }
    .tool-card .num { color: #d4533b; font-size: .9rem; }
    .tool-card h4 { margin: 0; font-weight: 400; }
    .tool-card h4 em { font-family: var(--font-head); }
    .tool-card p { margin: 0; color: var(--muted); }

    /* ---- Products ---- */
    .section-head.left { text-align: left; margin-left: 0; max-width: none; }
    .section-head.left h2 { margin-bottom: 14px; }
    .feature { display: grid; grid-template-columns: minmax(0, 370px) minmax(0, 1fr); gap: clamp(32px, 5vw, 80px); align-items: center; margin-top: clamp(32px, 5vw, 60px); }
    .feature.reverse { grid-template-columns: minmax(0, 1fr) minmax(0, 370px); }
    .feature.reverse .f-img { order: 2; }
    .f-img { width: 100%; height: 417px; object-fit: cover; border-radius: 12px; }
    .f-text { display: grid; gap: 14px; justify-items: start; max-width: 693px; }
    .f-text h3, .f-text p { margin: 0; }
    .p-card { background: #fff; border-radius: 24px; padding: 14px; display: grid; gap: 10px; align-content: start; border: 1px solid var(--rose); }
    .p-card img { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: 16px; }
    .p-card h4 { margin: 6px 0 0; } .p-card p { margin: 0; color: var(--muted); }

    .free-week .container { display: grid; gap: 16px; justify-items: center; }
    .free-week h2, .free-week p { margin: 0; }
    .free-week .lead { max-width: 640px; }

    /* ---- Phones and tablets ---- */
    @media (max-width: 860px) {
      .hero { background: var(--lavender); min-height: 0; padding-bottom: 24px; gap: 24px; }
      .hero-copy { padding-top: 40px; padding-left: var(--gutter); }
      .hero-copy .btn { width: 100%; }
      .hero-band { display: grid; grid-template-columns: minmax(0, 1fr); border: 0; min-height: 0; margin: 0 var(--gutter); gap: 24px; }
      .hero-band::before { display: none; }
      .slides { grid-column: 1; }
      .slide { grid-template-columns: minmax(0, 1fr); }
      .band-label { display: none; }
      .journal-card { margin: 0; padding: 0; display: block; background: none; backdrop-filter: none; }
      .journal-card img { width: 100%; max-width: none; height: 250px; border-radius: 16px; }
      .journal-card img[src*='explore-journal'] { object-position: center 80% !important; }
      .journal-card .cap-text { padding-top: 12px; text-align: left; }
      .journal-card .cap-text p { text-align: left; font-size: .95rem; }
      .hero-dots { position: static; margin-top: 8px; }
      .dot { background: rgba(0,51,102,.25); } .dot.on { background: var(--navy); }
      .ai-label { display: none; }
      .coming { background: #fff; backdrop-filter: none; border: 1px solid rgba(0,51,102,.2); border-radius: 20px; padding: 16px 20px; font-size: .95rem; }
      .coming strong::before { content: 'AI companions that listen'; display: block; font-family: var(--font-head); font-size: 1.2rem; margin-bottom: 4px; }
      .coming strong { font-size: 0; }
      .coming p::before { content: 'Coming soon. '; }
      .find-grid { grid-template-columns: minmax(0, 1fr); }
      .find-photo { height: 280px; order: 2; }
      .find-grid { row-gap: 20px; }
      .find-text { display: contents; }
      .find-head { order: 0; } .find-photo { order: 2; } .chips { order: 3; display: flex; flex-wrap: wrap; max-width: none; margin: 0; gap: 12px; }
      .chips .chip { min-height: 44px; font-size: 1rem; padding-inline: 20px; border-radius: 999px; }
      .find-text .btn { order: 4; width: 100%; } .meter-card { order: 5; background: #fff; border: 1px solid rgba(0,51,102,.15); border-radius: 20px; padding: 20px; align-self: stretch; }
      .meter-card .btn { width: 100%; }
      .feature { display: none; }
      .section-head.left { text-align: center; }
    }
    /* Desktop frame keeps these two sections white; the mobile frame uses peach. */
    @media (min-width: 861px) { .find, .products { background: #fff; } }
    @media (max-width: 860px) {
      /* Mobile frame: hero shows just the photo card, no caption or dots. */
      .journal-card .cap-text, .hero-dots { display: none; }
      .slide-photo { transform: rotate(-6deg) scale(.92); }
      .tool-card h4 { font-size: 1.6rem; line-height: 1.2; }
    }
    @media (max-width: 1100px) and (min-width: 861px) {
      .tools-center { width: 50%; } .tools-center h2 { font-size: 2rem; }
      .t p { font-size: .85rem; }
    }
  `],
})
export class HomePage implements OnInit, OnDestroy {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly slides: HeroSlide[] = [
    { title: 'Explore Our Journal', titleA: 'Explore', titleB: 'Our Journal', text: 'Discover a space where reflection meets healing crafted to help you understand, express, and grow.', img: '/images/home/explore-journal.webp', alt: 'The Anxiety Management Journal, open on a wooden table', url: '/shop/anxiety-management-journal', pos: 'center 66%' },
    { title: 'Therapy You Can Trust', titleA: 'Therapy You', titleB: 'Can Trust', text: 'Find professional support in a safe and understanding space where healing begins with being heard.', img: '/images/home/slide-therapy.webp', alt: 'A group of readers and friends at a Paniquill event', url: '/therapy', pos: 'center' },
    { title: 'Journaling Tools For Healing', titleA: 'Journaling', titleB: 'Tools For Healing', text: 'Discover simple tools and guided exercises that help you reflect, grow, and care for your mental well-being.', img: '/images/home/slide-tools.webp', alt: 'Four women smiling beside a welcome sign with the journal', url: '/journal-hub', pos: 'center 40%' },
  ];
  readonly idx = signal(0);
  readonly paused = signal(false);
  readonly hover = signal(false);
  private timer?: ReturnType<typeof setInterval>;
  private readonly reduce = this.browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  ngOnInit() {
    if (!this.browser) return;
    // Phones show a single photo (no dots or pause button), so never auto-rotate there.
    if (this.reduce || window.matchMedia('(max-width: 860px)').matches) this.paused.set(true);
    this.timer = setInterval(() => { if (!this.paused() && !this.hover() && !document.hidden) this.idx.update((i) => (i + 1) % this.slides.length); }, 5000);
  }
  ngOnDestroy() { clearInterval(this.timer); }
  go(i: number) { this.idx.set(i); }
}
