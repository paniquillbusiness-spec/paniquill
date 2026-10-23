import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarouselComponent } from '../ui/carousel.component';

const IMG = '/images/journal-hub/';

/** Public Journal Hub page (Figma "Journal Hub / Desktop" 3043:1175 and "/ Mobile" 3064:2185). */
@Component({
  standalone: true,
  imports: [RouterLink, CarouselComponent],
  template: `
    <!-- 01 Hero (grey block in Figma is a space for a future photo) -->
    <section class="hero">
      <div class="container hero-in">
        <h1 class="cap">Turn Panic Into Pages, One Journal at a Time.</h1>
        <p class="lead"><span class="hide-sm">A gentle space to learn about anxiety, understand your inner world, and access tools that support your mental well-being at your own pace.</span><span class="show-sm-only">A gentle space to learn about anxiety, understand your inner world, and access tools that help.</span></p>
        <div class="hero-btns">
          <a href="#understanding" class="btn btn--light b1" (click)="jump($event, 'understanding')">Learn About Anxiety</a>
          <a href="#free-tools" class="btn btn--light b2" (click)="jump($event, 'free-tools')">Try Free Tools</a>
        </div>
      </div>
    </section>

    <!-- 02 Understanding anxiety -->
    <section class="ua" id="understanding">
      <div class="ua-stage hide-sm">
        <h2 class="ua-head cap">Understanding Anxiety</h2>
        @for (c of cards; track c.title; let i = $index) {
          <article class="ua-card" [class]="'ua-card s' + i">
            <img [src]="c.img" alt="" loading="lazy">
            <div class="ua-text">
              <h3>{{ c.title }}</h3>
              <p>{{ c.text }}</p>
              <a routerLink="/blog" class="more" [attr.aria-label]="'View more about ' + c.title">View More <span aria-hidden="true">⟶</span></a>
            </div>
          </article>
        }
      </div>
      <div class="show-sm-only">
        <h2 class="m-head">Understanding Anxiety</h2>
        <pq-carousel [cols]="3" label="Understanding anxiety">
          @for (c of cards; track c.title) {
            <article class="m-card">
              <img [src]="c.img" alt="" loading="lazy">
              <div><h3>{{ c.title }}</h3><p>{{ c.text }}</p></div>
            </article>
          }
        </pq-carousel>
      </div>
    </section>

    <!-- 03 How journaling helps -->
    <section class="helps">
      <h2 id="helps-h" class="m-head show-sm-only">How journaling helps</h2>
      <h2 class="sr-only hide-sm">How journaling helps</h2>
      <ul class="strip hide-sm">
        @for (b of benefits; track b.title) {
          <li><img [src]="b.img" alt="" loading="lazy"><span>{{ b.title }}</span></li>
        }
      </ul>
      <div class="show-sm-only">
        <pq-carousel [cols]="6" label="How journaling helps">
          @for (b of mobileBenefits; track b.title) {
            <div class="benefit"><img [src]="b.img" alt="" loading="lazy"><span>{{ b.title }}</span></div>
          }
        </pq-carousel>
      </div>
    </section>

    <!-- 04 Free tools -->
    <section class="free" id="free-tools">
      <div class="container free-in">
        <a routerLink="/hub/anxiety-meter" class="tool-stack" aria-label="Anxiety Meter Test: understand your current anxiety levels and patterns">
          <span class="layer l1" aria-hidden="true"></span>
          <span class="layer l2" aria-hidden="true"></span>
          <span class="tool-card">
            <strong>Anxiety Meter Test</strong>
            <span>Understand your current anxiety levels and patterns.</span>
            <span class="btn btn--block show-sm-only">Take the test</span>
          </span>
        </a>
        <div class="free-text">
          <h2><span class="hide-sm">FREE TOOLS</span><span class="show-sm-only">Free tools</span></h2>
          <p class="lead"><span class="hide-sm">You don’t need to buy anything to begin.<br>These tools are here to help you check in with yourself gently and privately.</span><span class="show-sm-only">You do not need to buy anything to begin. These tools are here to help you check in with yourself.</span></p>
        </div>
      </div>
    </section>

    <!-- 05 Start your journaling journey -->
    <section class="journey">
      <div class="container journey-in">
        <div class="j-text">
          <h2 class="cap">Start Your Journaling Journey Today</h2>
          <p class="lead"><span class="hide-sm">If free tools feel helpful and you’re looking for deeper, consistent support, guided journaling can offer a steady framework.</span><span class="show-sm-only">If free tools feel helpful and you are looking for deeper, consistent support, guided journals can help.</span></p>
          <a routerLink="/shop" class="btn explore">Explore Journals</a>
        </div>
        <img class="j-open hide-sm" [src]="img + 'journal-open.webp'" alt="The Anxiety Management Journal open on a prompt page" width="282" height="241" loading="lazy">
        <img class="j-cover" [src]="img + 'journal-cover.webp'" alt="The Anxiety Management Journal cover, a blue book with a small black chair" width="486" height="559" loading="lazy">
        <a routerLink="/shop" class="btn btn--block show-sm-only explore-m">Explore Journals</a>
        <p class="j-points show-sm-only">Support emotional awareness · Reduce overwhelm · Build a regular journaling habit</p>
      </div>
    </section>

    <!-- 06 Band -->
    <div class="band hide-sm" aria-hidden="true"><p>Support emotional awareness &nbsp;.&nbsp;&nbsp; Reduce overwhelm &nbsp;.&nbsp; Build a regular journaling habit &nbsp;.&nbsp; Help you feel more grounded over time</p></div>

    <!-- 07 Personalised support -->
    <section class="support">
      <div class="sup-stage">
        <h2 class="cap sup-head">Need More Personalised Support?</h2>
        @for (s of support; track s.title; let i = $index) {
          <article class="sup-card" [class]="'sup-card p' + i"><img [src]="s.img" alt="" loading="lazy"><div><h3>{{ s.title }}</h3><p>{{ s.text }}</p></div></article>
        }
        <div class="sup-cta">
          <p class="lead">Some people benefit from more customised guidance and ongoing support.</p>
          <a routerLink="/therapy" class="btn">Explore Support Plans</a>
          <a routerLink="/contact" [queryParams]="{ topic: 'therapy' }" class="btn">Talk to Us</a>
        </div>
      </div>
      <div class="sup-mobile">
        <h2 class="m-head">Need more personalised support?</h2>
        <p class="m-sub">Some people benefit from more customised guidance and ongoing support.</p>
        <pq-carousel [cols]="3" label="Personalised support">
          @for (s of supportMobile; track s.title) {
            <article class="m-card m-card--sm"><img [src]="s.img" alt="" loading="lazy"><div><h3>{{ s.title }}</h3><p>{{ s.text }}</p></div></article>
          }
        </pq-carousel>
        <div class="container"><a routerLink="/therapy" class="btn btn--block">Find a Therapist</a></div>
      </div>
    </section>

    <!-- 08 Closing -->
    <section class="closing">
      <p class="hide-sm">You don’t have to understand everything today.<br>You don’t have to heal all at once.<br><br>Learning, noticing, and writing<br>that’s already a meaningful beginning.</p>
      <p class="show-sm-only">You don’t have to understand everything today. You don’t have to heal all at once.</p>
    </section>
  `,
  styles: [`
    :host { display: block; }
    h1, h2, h3 { color: var(--navy); }
    .m-head { font-size: 1.875rem; line-height: 1.27; text-align: center; margin: 0 16px 20px; }

    /* 01 Hero */
    .hero { background: var(--grey); min-height: clamp(520px, 51.5vw, 742px); display: flex; align-items: flex-start; }
    .hero-in { display: grid; gap: 24px; justify-items: start; padding-block: clamp(60px, 9.7vw, 140px) 60px; padding-left: clamp(20px, 7vw, 101px); }
    .hero h1 { font-size: clamp(2.4rem, 4.2vw, 3.75rem); max-width: 734px; margin: 0; line-height: 1.33; }
    .hero .lead { max-width: 884px; margin: 0; font-size: 1.125rem; color: var(--navy); }
    .hero-btns { display: flex; flex-wrap: wrap; gap: 56px; margin-top: 38px; }
    .hero-btns .btn { color: #000; min-height: 49px; padding-inline: 32px; }

    /* 02 Understanding anxiety */
    .ua { padding-block: clamp(60px, 11vw, 160px) clamp(60px, 10.4vw, 150px); }
    .ua-stage { position: relative; max-width: 1440px; margin-inline: auto; display: grid; grid-template-columns: repeat(3, minmax(0, 379px)); column-gap: clamp(12px, 1.3vw, 19px); justify-content: center; padding-inline: var(--gutter); }
    .ua-head { grid-column: 3; grid-row: 1; justify-self: end; align-self: start; font-size: clamp(2.2rem, 3.3vw, 3rem); max-width: 342px; margin: -13px -68px 0 0; line-height: 1.25; }
    .ua-card { grid-row: 1; position: relative; aspect-ratio: 379/372; overflow: hidden; align-self: start; }
    .ua-card.s0 { grid-column: 1; } .ua-card.s1 { grid-column: 2; margin-top: clamp(80px, 8.1vw, 117px); } .ua-card.s2 { grid-column: 3; margin-top: clamp(160px, 16.3vw, 234px); }
    .ua-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
    .ua-card::after { content: ''; position: absolute; inset: 0; background: rgba(0,0,0,.59); }
    .ua-text { position: absolute; inset: 0; z-index: 1; padding: 30px 30px 26px; display: flex; flex-direction: column; color: #fff; }
    .ua-text h3 { color: #fff; font-size: clamp(1.25rem, 1.7vw, 1.5rem); margin: 0 0 14px; }
    .ua-text p { font-size: .875rem; line-height: 1.5; margin: 0; max-width: 275px; }
    .more { margin-top: auto; align-self: flex-end; color: #fff; text-decoration: none; display: inline-flex; gap: 8px; align-items: center; min-height: 44px; padding-inline: 6px; border-radius: 6px; }
    .more:hover { text-decoration: underline; }

    /* 03 Benefits strip */
    .helps { overflow: hidden; }
    .strip { list-style: none; margin: 0; padding: 0 0 75px; display: flex; justify-content: center; gap: 9px; }
    .strip li { flex: none; width: clamp(200px, 19.9vw, 286px); aspect-ratio: 286/229; position: relative; }
    .strip li:nth-child(odd) { margin-top: 19px; } .strip li:nth-child(even) { margin-top: 0; }
    .strip img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    /* Soft wash behind the title so the navy text stays readable on darker photos. */
    .strip span { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); padding: 8px 27px; font-family: var(--font-head); font-weight: 700; font-size: clamp(1.1rem, 1.7vw, 1.5rem); line-height: 1.3; color: var(--navy); text-transform: capitalize; background: rgba(255,255,255,.55); }

    /* 04 Free tools */
    .free { padding-block: clamp(48px, 5vw, 75px); }
    .free-in { display: grid; grid-template-columns: minmax(0, 534px) minmax(0, 515px); justify-content: space-between; padding-left: clamp(20px, 9.2vw, 133px); padding-right: clamp(20px, 7.3vw, 105px); align-items: center; gap: 48px; }
    .tool-stack { position: relative; display: block; height: 481px; text-decoration: none; color: var(--navy); border-radius: 4px; }
    .layer { position: absolute; left: 5.4%; right: 5.4%; height: 361px; background: #c0c0c0; }
    .l1 { top: 0; } .l2 { top: 120px; }
    .tool-card { position: absolute; left: 0; right: 0; top: 54px; height: 361px; background: var(--grey); display: flex; flex-direction: column; justify-content: flex-end; gap: 8px; padding: 0 35px 30px; transition: transform .2s, box-shadow .2s; }
    .tool-stack:hover .tool-card { transform: translateY(-4px); box-shadow: 0 10px 24px rgba(0,0,0,.08); }
    .tool-card strong { font-family: var(--font-head); font-size: 1.5rem; }
    .tool-card span { font-size: .875rem; line-height: 1.5; }
    .free-text h2 { font-size: clamp(2.2rem, 3.3vw, 3rem); margin: 0 0 18px; }
    .free-text .lead { margin: 0; color: var(--navy); font-size: 1.125rem; }

    /* 05 Journey */
    .journey { padding-block: clamp(40px, 9vw, 130px) 50px; }
    .journey-in { padding-left: clamp(20px, 9.3vw, 134px); padding-right: clamp(20px, 9.3vw, 134px); }
    .journey-in { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 282px) minmax(0, 486px); column-gap: 9px; align-items: end; }
    .j-text { grid-column: 1 / 3; grid-row: 1; align-self: start; padding-top: 40px; display: grid; gap: 22px; justify-items: start; max-width: 575px; }
    .j-text h2 { font-size: clamp(2.2rem, 3.3vw, 3rem); margin: 0; max-width: 515px; }
    .j-text .lead { margin: 0; color: var(--navy); font-size: 1.125rem; }
    .explore { background: #eae9e9; color: #000; border-color: #eae9e9; margin-top: 18px; }
    .explore:hover { background: var(--peach); }
    .j-open { grid-column: 2; grid-row: 1; width: 100%; height: auto; aspect-ratio: 282/241; object-fit: cover; object-position: center 40%; }
    .j-cover { grid-column: 3; grid-row: 1; width: 100%; height: auto; aspect-ratio: 486/559; object-fit: cover; object-position: center 85%; }

    /* 06 Band */
    .band { background: var(--navy); margin-block: 0 50px; overflow: hidden; height: 75px; display: flex; align-items: center; justify-content: center; }
    .band p { margin: 0; white-space: nowrap; color: #fff; font-weight: 500; font-size: 1.5rem; }

    /* 07 Support */
    .support { margin-bottom: 50px; }
    .sup-stage { position: relative; aspect-ratio: 1440/971; max-height: 1100px; background: url('/images/journal-hub/support-bg.webp') center / cover no-repeat; }
    .sup-head { position: absolute; left: 9.2%; top: 5.6%; font-size: clamp(2.2rem, 3.3vw, 3rem); max-width: 515px; margin: 0; }
    .sup-card { position: absolute; width: 29.4%; min-height: 20.6%; background: #e1c2a0; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,.25); display: flex; gap: 14px; padding: 16px 16px 16px 16px; align-items: flex-start; }
    .sup-card.p0 { left: 6%; top: 29.6%; } .sup-card.p1 { left: 14.9%; top: 65.5%; } .sup-card.p2 { left: 59.4%; top: 33.5%; }
    .sup-card img { width: 42.3%; aspect-ratio: 179/169; object-fit: cover; border-radius: 12px; flex: none; }
    .sup-card h3 { font-size: clamp(1.1rem, 1.7vw, 1.5rem); margin: 4px 0 6px; }
    .sup-card p { margin: 0; font-size: .875rem; line-height: 1.5; color: var(--navy); }
    .sup-cta { position: absolute; left: 70%; top: 71.7%; width: min(321px, 24%); display: grid; gap: 21px; }
    .sup-cta .lead { margin: 0; color: var(--navy); font-size: 1.125rem; }
    .sup-cta .btn { width: min(235px, 100%); }
    .sup-mobile { display: none; }

    /* 08 Closing */
    .closing { padding-block: 50px 110px; text-align: center; }
    .closing p { margin: 0 auto; max-width: 1099px; font-style: italic; font-weight: 500; font-size: clamp(1.5rem, 2.25vw, 2rem); color: var(--navy); text-transform: capitalize; padding-inline: var(--gutter); }

    /* Mid widths: the floating support layout gets too cramped, use the mobile cards instead. */
    @media (max-width: 1100px) {
      .sup-stage { display: none; }
      .sup-mobile { display: block; padding-block: 44px; }
      .sup-mobile .m-sub { text-align: center; color: #4d596e; margin: -10px 16px 20px; }
      .sup-mobile .container { margin-top: 20px; }
    }
    @media (max-width: 1100px) and (min-width: 861px) {
      .sup-mobile .container .btn { width: auto; }
      .sup-mobile .container { text-align: center; }
      .ua-head { margin-right: 0; }
    }

    /* Phones */
    @media (max-width: 860px) {
      .hero { background: var(--peach); min-height: 0; }
      .hero-in { padding-block: 40px; gap: 16px; padding-inline: 16px; }
      .hero h1 { font-size: 2.125rem; line-height: 1.24; text-transform: none; }
      .hero .lead { font-size: 1rem; color: #4d596e; }
      .hero-btns { display: grid; width: 100%; gap: 16px; margin-top: 0; }
      .hero-btns .btn { width: 100%; }
      .hero-btns .b1 { background: var(--navy); color: #fff; border-color: var(--navy); }
      .hero-btns .b2 { background: #fff; color: var(--navy); border: 1.5px solid var(--navy); }
      .ua { padding-block: 44px; }
      .ua pq-carousel, .helps pq-carousel, .sup-mobile pq-carousel { padding-left: 16px; }
      .m-card { background: #fff; border: 1px solid #e5dbd4; border-radius: 24px; overflow: hidden; width: 290px; display: grid; }
      .m-card img { width: 100%; height: 220px; object-fit: cover; }
      .m-card div { padding: 16px 18px; display: grid; gap: 8px; }
      .m-card h3 { font-size: 1.25rem; margin: 0; }
      .m-card p { margin: 0; font-size: .875rem; line-height: 1.5; color: #4d596e; }
      .m-card--sm { width: 260px; } .m-card--sm img { height: 190px; }
      .helps { background: var(--cream); padding-block: 44px; }
      .benefit { width: 250px; height: 300px; border-radius: 24px; overflow: hidden; position: relative; }
      .benefit img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .benefit::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 50%; background: linear-gradient(rgba(0,51,102,0), rgba(0,51,102,.95)); }
      .benefit span { position: absolute; left: 18px; right: 18px; bottom: 18px; z-index: 1; color: #fff; font-family: var(--font-head); font-weight: 700; font-size: 1.25rem; line-height: 1.3; }
      .free { padding-block: 44px; }
      .free-in { grid-template-columns: minmax(0, 1fr); gap: 16px; padding-inline: 16px; }
      .free-text { order: -1; text-align: center; }
      .free-text h2 { font-size: 1.875rem; margin-bottom: 16px; }
      .free-text .lead { font-size: 1rem; color: #4d596e; }
      .tool-stack { height: auto; }
      .layer { display: none; }
      .tool-card { position: static; height: auto; background: var(--peach); border-radius: 24px; padding: 20px; gap: 8px; }
      .tool-card strong { font-size: 1.375rem; }
      .tool-card span:not(.btn) { color: #4d596e; }
      .tool-card .btn { margin-top: 4px; }
      .journey { background: var(--cream); padding-block: 44px; }
      .journey-in { grid-template-columns: minmax(0, 1fr); gap: 16px; padding-inline: 16px; }
      .j-text { grid-column: 1; padding-top: 0; gap: 16px; }
      .j-text h2 { font-size: 1.875rem; line-height: 1.27; }
      .j-text .lead { font-size: 1rem; color: #4d596e; }
      .j-text .explore { display: none; }
      .j-cover { grid-column: 1; grid-row: auto; height: 320px; aspect-ratio: auto; border-radius: 24px; object-position: center 60%; }
      .j-points { font-size: .8125rem; color: #4d596e; margin: 0; }
      .support { margin-bottom: 0; }
      .closing { background: var(--navy); padding: 44px 20px; text-align: left; }
      .closing p { font-family: var(--font-head); font-style: normal; font-weight: 700; font-size: 1.5rem; line-height: 1.33; color: #fff; text-transform: none; padding: 0; }
    }
  `],
})
export class JournalHubMarketingPage {
  readonly img = IMG;
  readonly cards = [
    { title: 'What Is Anxiety?', text: 'Anxiety is the mind and body’s natural response to stress or uncertainty not a flaw or failure.', img: IMG + 'what.webp' },
    { title: 'How Anxiety Shows Up', text: 'Anxiety can affect your thoughts, body, and emotions in ways that aren’t always obvious.', img: IMG + 'shows.webp' },
    { title: 'Why Awareness Matters', text: 'Noticing patterns without judgment helps reduce anxiety’s intensity and builds emotional clarity.', img: IMG + 'why.webp' },
  ];
  /** Left-to-right order of the desktop strip. */
  readonly benefits = [
    { title: 'Encourages emotional release', img: IMG + 'b-release.webp' },
    { title: 'Slows racing thoughts', img: IMG + 'b-racing.webp' },
    { title: 'Helps process emotions', img: IMG + 'b-process.webp' },
    { title: 'Builds emotional clarity', img: IMG + 'b-clarity.webp' },
    { title: 'Reduces mental clutter', img: IMG + 'b-clutter.webp' },
    { title: 'Builds self-awareness without judgment', img: IMG + 'b-aware.webp' },
  ];
  /** Mobile frame order. */
  readonly mobileBenefits = [1, 2, 0, 3, 5, 4].map((i) => this.benefits[i]);
  readonly support = [
    { title: 'Tailored Support', text: 'Every session adapts to your needs, comfort level, and personal journey.', img: IMG + 's-tailored.webp' },
    { title: 'Personalised Care', text: 'Support that feels aligned with you: gentle, flexible, and responsive.', img: IMG + 's-care.webp' },
    { title: 'Ongoing Guidance', text: 'Consistent support to help you navigate emotions and patterns over time.', img: IMG + 's-guidance.webp' },
  ];
  readonly supportMobile = [0, 2, 1].map((i) => this.support[i]);

  jump(e: Event, id: string) { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
