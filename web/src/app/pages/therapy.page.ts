import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CarouselComponent } from '../ui/carousel.component';
import { Therapist } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule, CarouselComponent],
  template: `
    <section class="hero">
      <div class="hero-text container">
        <h1 class="h-top cap">Therapy That Listens</h1>
        <h1 class="h-right cap">And Understands</h1>
        <p class="lead">Healing starts when you feel safe and supported.<span class="hide-sm"> Paniquill connects you with certified therapists and gentle tools to ease anxiety and stress at your pace.</span></p>
        <a href="#therapists" class="btn btn--light" (click)="jump($event, 'therapists')">Find My Therapist</a>
      </div>
      <ul class="trust-bar">
        <li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z"/><path d="m9 12 2 2 4-4"/></svg></span>Verified Professionals</li>
        <li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>100% Confidential Sessions</li>
        <li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg></span>Personalized Care Plans</li>
      </ul>
    </section>

    <section class="section path">
      <div class="container">
        <h2 class="cap">Your Path To Healing, Simplified</h2>
        <pq-carousel [cols]="3" label="How it works">
          <article class="step"><div class="step-body"><span class="num">01</span><h4 class="cap">Tell Us How You Feel</h4><p>Answer a few mindful questions so we can understand your needs.</p></div><img src="/images/therapy/step-1.webp" alt="A woman resting her head against a wall with her eyes closed" loading="lazy"></article>
          <article class="step"><div class="step-body"><span class="num">02</span><h4 class="cap">Find Your Therapist</h4><p>We help you find the right expert based on your goals and comfort level.</p></div><img src="/images/therapy/step-2.webp" alt="A woman looking down at her phone on a sofa" loading="lazy"></article>
          <article class="step"><div class="step-body"><span class="num">03</span><h4 class="cap">Begin Your Journey</h4><p>Choose your slot, connect securely, and start finding calm one session at a time.</p></div><img src="/images/therapy/step-3.webp" alt="A woman with a mug in a kitchen smiling at her phone" loading="lazy"></article>
        </pq-carousel>
      </div>
    </section>

    <section class="section section--peach match-sec" id="matching">
      <div class="container match">
        <h2 class="cap">Find The Help You Need Today</h2>
        <p class="lead">Our certified therapists specialize in anxiety, stress, and emotional resilience.</p>
        <form class="filters" (ngSubmit)="applyMatch()" aria-label="Filter therapists">
          <label class="sel"><span class="sr-only">Concern</span>
            <select name="concern" [ngModel]="concern()" (ngModelChange)="concern.set($event)"><option value="">Concern</option>@for (o of concernOptions(); track o) { <option [value]="o">{{ o }}</option> }</select></label>
          <label class="sel"><span class="sr-only">Mode</span>
            <select name="mode" [ngModel]="mode()" (ngModelChange)="mode.set($event)"><option value="">Mode</option>@for (o of modeOptions(); track o) { <option [value]="o">{{ o }}</option> }</select></label>
          <label class="sel"><span class="sr-only">Language</span>
            <select name="lang" [ngModel]="lang()" (ngModelChange)="lang.set($event)"><option value="">Language</option>@for (o of langOptions(); track o) { <option [value]="o">{{ o }}</option> }</select></label>
          <label class="sel"><span class="sr-only">Price</span>
            <select name="price" [ngModel]="price()" (ngModelChange)="price.set($event)"><option value="">Price</option>@for (o of priceOptions(); track o.v) { <option [value]="o.v">{{ o.l }}</option> }</select></label>
          <button type="submit" class="btn">Match Me With a Therapist</button>
        </form>
      </div>
    </section>

    <section class="section trust">
      <div class="container">
        <h2 class="center cap">Why People Trust Paniquill</h2>
        <pq-carousel [cols]="4" label="Why people trust Paniquill">
          <article class="tcard"><img src="/images/therapy/trust-1.webp" alt="A young woman talking with a counsellor" loading="lazy"><div><h4>Certified Experts</h4><p>Handpicked therapists specializing in anxiety and emotional regulation.</p></div></article>
          <article class="tcard"><img src="/images/therapy/trust-2.webp" alt="Two people talking over a cup of tea" loading="lazy"><div><h4>Tailored Support</h4><p>Every session adapts to your story and comfort zone.</p></div></article>
          <article class="tcard"><img src="/images/therapy/trust-3.webp" alt="A therapist taking notes during a conversation" loading="lazy"><div><h4>Confidential &amp; Secure</h4><p>Private, end-to-end encrypted sessions always safe.</p></div></article>
          <article class="tcard"><img src="/images/therapy/trust-4.webp" alt="Two women sitting and talking in armchairs" loading="lazy"><div><h4>Holistic Healing</h4><p>We blend mindfulness, journaling, and therapy for deep emotional clarity.</p></div></article>
        </pq-carousel>
      </div>
    </section>

    <section class="section section--peach minds" id="therapists">
      <div class="container">
        <h2 class="minds-h cap">Meet The Minds And Hearts Behind Your Healing</h2>

        @if (loading()) {
          <p class="center muted">Loading therapists…</p>
        } @else if (!all().length) {
          <div class="empty card card--white center">
            <h3>Our therapists are being added soon</h3>
            <p class="muted">We are carefully welcoming certified therapists to Paniquill. Want to be the first to know? Leave us a note and we will write to you.</p>
            <a routerLink="/contact" [queryParams]="{ topic: 'therapy' }" class="btn">Ask about therapy</a>
          </div>
        } @else if (!filtered().length) {
          <div class="empty card card--white center">
            <h3>No therapist matches those filters yet</h3>
            <p class="muted">Try changing a filter, or tell us what you need and we will help you find someone.</p>
            <div class="row" style="justify-content:center"><button type="button" class="btn btn--ghost" (click)="reset()">Clear filters</button><a routerLink="/contact" [queryParams]="{ topic: 'therapy' }" class="btn">Contact us</a></div>
          </div>
        } @else {
          <pq-carousel [cols]="3" label="Therapists">
            @for (t of visible(); track t.id) {
              <article class="tcard-t">
                <header class="t-head">
                  @if (t.photoUrl) { <img class="t-photo" [src]="t.photoUrl" [alt]="t.photoAlt || t.name" loading="lazy"> } @else { <div class="t-photo ph" aria-hidden="true"></div> }
                  <div class="t-title"><h4>{{ t.name }}</h4>@if (t.yearsExperience !== null) { <span class="yrs">{{ t.yearsExperience }}+ Years</span> }</div>
                  <a class="btn btn--sm view" [routerLink]="['/therapy', t.slug]">View Profile</a>
                </header>
                <div class="t-body">
                  @if (t.expertise.length) { <ul class="tags">@for (e of t.expertise; track e) { <li>{{ e }}</li> }</ul> }
                  @if (t.credentials) { <p class="line"><strong>Expertise:</strong> {{ t.credentials }}</p> }
                  @if (t.languages.length) { <p class="line"><strong>Speaks:</strong> {{ t.languages.join(', ') }}</p> }
                  @if (t.shortBio) { <p class="bio">{{ t.shortBio }}</p> }
                  <p class="fee">@if (t.feePaise !== null) { {{ rupees(t.feePaise) }}<small> /session{{ t.sessionMinutes ? ' (' + t.sessionMinutes + ' min)' : '' }}</small> } @else { <small>Fee shared on the profile</small> }</p>
                  <div class="t-actions"><a class="btn btn--ghost btn--sm" [routerLink]="['/therapy', t.slug]" fragment="slots">Check Availability</a><a class="btn btn--sm" [routerLink]="['/therapy', t.slug, 'book']">Book Session</a></div>
                </div>
              </article>
            }
          </pq-carousel>
          @if (filtered().length > shown()) { <p class="center more"><button type="button" class="link-btn" (click)="shown.set(shown() + 6)">View More</button></p> }
        }
      </div>
    </section>

    <section class="cta">
      <div class="container cta-in">
        <h2 class="cta-a cap">Take The First Step</h2>
        <h2 class="cta-b cap">Toward Calm</h2>
        <p>Your story deserves to be heard and healed. Start your therapy journey with Paniquill today.</p>
        <a href="#therapists" class="btn" (click)="jump($event, 'therapists')">Book My Session</a>
      </div>
    </section>
  `,
  styles: [`
    h1, h2, h4 { color: var(--navy); }
    /* Hero */
    .hero { position: relative; min-height: clamp(520px, 50vw, 740px); background: linear-gradient(180deg, rgba(0,0,0,.05), rgba(0,0,0,.35)), url('/images/therapy/hero.webp') center / cover; color: #fff; display: flex; flex-direction: column; justify-content: flex-end; margin-top: calc(var(--header-h) * -1); padding-top: var(--header-h); }
    .hero { min-height: clamp(560px, 59vw, 855px); }
    .hero-text { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 18px; padding-top: clamp(48px, 6.5vw, 96px); padding-bottom: clamp(100px, 10vw, 130px); position: relative; }
    .hero-text .lead { margin-top: auto; }
    .hero h1, .hero p { color: #fff; margin: 0; }
    .h-top { font-size: clamp(2.2rem, 4.2vw, 3.75rem); }
    .h-right { align-self: flex-end; margin-top: clamp(40px, 10vw, 150px); font-size: clamp(2.2rem, 4.2vw, 3.75rem); }
    .hero .lead { max-width: 560px; }
    .trust-bar { list-style: none; margin: 0 auto -64px; padding: 26px clamp(20px, 5vw, 80px); background: var(--navy); color: #fff; display: flex; justify-content: space-around; gap: 20px; flex-wrap: wrap; width: min(1152px, 80%); position: relative; }
    .trust-bar li { display: flex; flex-direction: column; align-items: center; gap: 10px; font-size: .8rem; text-align: center; }
    .trust-bar .ic { width: 44px; height: 44px; background: #fff; border-radius: 8px; display: grid; place-items: center; }
    .trust-bar svg { width: 28px; height: 28px; stroke: var(--navy); fill: none; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .path { padding-top: clamp(100px, 11vw, 160px); }
    .path pq-carousel { display: block; max-width: 1110px; }
    .path h2 { margin-bottom: clamp(20px, 3vw, 40px); max-width: 600px; }
    .step { display: grid; gap: 14px; align-content: start; }
    .step-body h4 { font-size: 1.25rem; margin: 0 0 8px; }
    .step-body p { font-size: .85rem; color: var(--muted); margin: 0; }
    .step .num { display: none; color: #d4533b; font-size: .85rem; }
    .step img { width: 100%; aspect-ratio: 6/7; object-fit: cover; border-radius: 4px; order: 2; }
    .match { display: grid; gap: 14px; }
    .match h2, .match p { margin: 0; }
    .filters { display: grid; grid-template-columns: repeat(4, minmax(0, 246px)); gap: 24px clamp(16px, 3.4vw, 50px); align-items: center; margin-top: 24px; }
    .filters select { background: var(--grey); border: 0; height: 66px; font-size: 1.15rem; border-radius: 6px; padding: 0 20px; appearance: auto; text-align: center; }
    .filters .btn { grid-column: 1 / -1; justify-self: center; margin-top: 16px; }
    .match .lead { max-width: 30em; }
    @media (min-width: 861px) { .match-sec, .minds { background: #fff; } }
    .minds-h { margin-bottom: 32px; }
    .trust h2 { margin-bottom: clamp(20px, 3vw, 40px); }
    .tcard { position: relative; border-radius: 4px; overflow: hidden; aspect-ratio: 353/489; display: block; background: var(--navy); }
    .tcard img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .tcard div { position: absolute; left: 0; right: 0; bottom: 0; background: var(--navy); color: #fff; padding: 16px 18px; min-height: 36%; }
    .tcard h4 { color: #fff; font-size: 1.15rem; margin: 0 0 6px; } .tcard p { margin: 0; font-size: .8rem; }
    /* therapist cards */
    .tcard-t { background: #fff; border-radius: 16px; border: 1px solid var(--rose); overflow: hidden; display: grid; grid-template-rows: auto 1fr; }
    .t-head { position: relative; display: grid; }
    .t-photo { width: 100%; aspect-ratio: 4/3; object-fit: cover; background: var(--cream); }
    .t-photo.ph { background: linear-gradient(135deg, var(--sage), var(--rose)); }
    .t-title { padding: 14px 18px 0; display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
    .t-title h4 { margin: 0; font-size: 1.25rem; }
    .yrs { background: var(--navy); color: #fff; border-radius: 999px; font-size: .72rem; padding: 2px 10px; white-space: nowrap; }
    .view { position: absolute; top: 12px; right: 12px; min-height: 44px; background: var(--navy); }
    .t-body { padding: 10px 18px 18px; display: grid; gap: 8px; align-content: start; }
    .tags { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; padding: 0; margin: 0; }
    .tags li { background: var(--peach); border-radius: 999px; padding: 3px 12px; font-size: .78rem; }
    .line { margin: 0; font-size: .85rem; } .bio { margin: 0; font-size: .85rem; color: var(--muted); }
    .fee { margin: 4px 0 0; font-family: var(--font-head); font-weight: 700; font-size: 1.1rem; } .fee small { font-family: var(--font-body); font-weight: 400; font-size: .8rem; color: var(--muted); }
    .t-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
    .more { margin-top: 28px; } .empty { max-width: 720px; margin: 24px auto 0; display: grid; gap: 12px; justify-items: center; }
    .empty h3, .empty p { margin: 0; }
    /* CTA */
    .cta { position: relative; background: linear-gradient(90deg, rgba(0,0,0,.35), rgba(0,0,0,0) 60%), url('/images/therapy/cta.webp') center / cover; min-height: clamp(420px, 43vw, 620px); display: flex; align-items: center; color: #fff; }
    .cta-in { display: grid; gap: 14px; justify-items: start; position: relative; padding-block: 48px; }
    .cta h2, .cta p { color: #fff; margin: 0; } .cta-b { justify-self: end; margin-top: clamp(16px, 4vw, 60px); }
    .cta p { max-width: 520px; } .cta .btn { background: var(--navy); }
    @media (max-width: 860px) {
      .hero { min-height: 560px; background: linear-gradient(180deg, rgba(0,0,0,0), rgba(0,40,80,.7) 68%), url('/images/therapy/hero.webp') 38% center / cover; }
      .h-right { justify-self: start; margin: 0; }
      .hero { min-height: 640px; }
      .trust-bar { width: 100%; margin: 0; justify-content: flex-start; padding: 16px var(--gutter); gap: 10px; }
      .trust-bar li { flex-direction: row; background: rgba(255,255,255,.12); border-radius: 999px; padding: 6px 14px; font-size: .8rem; }
      .trust-bar .ic { display: none; }
      .hero-text { padding-bottom: 28px; padding-top: 0; justify-content: flex-end; gap: 14px; }
      .hero-text .lead { margin-top: 0; }
      .h-top, .h-right { font-size: 2.1rem; }
      .h-right { margin-top: -14px; align-self: flex-start; }
      .path { padding-top: 48px; }
      .step { border: 1px solid var(--rose); border-radius: 20px; overflow: hidden; gap: 0; } .step img { order: 0; border-radius: 0; aspect-ratio: 6/5; }
      .step-body { padding: 14px 18px 18px; order: 2; } .step .num { display: block; }
      .filters { grid-template-columns: minmax(0, 1fr); gap: 16px; } .filters select { background: #fff; border: 1px solid var(--rose); border-radius: 12px; height: 52px; font-size: 1rem; text-align: left; } .filters .btn { margin: 0; justify-self: stretch; }
      .tcard { aspect-ratio: 5/7; border-radius: 20px; }
      .tcard div { background: linear-gradient(rgba(0,51,102,0), rgba(0,51,102,.9) 45%); padding-top: 40px; }
      .t-head { grid-template-columns: 64px 1fr; align-items: center; padding: 14px 16px 0; gap: 12px; } .t-photo { width: 64px; height: 64px; aspect-ratio: 1; border-radius: 50%; } .t-title { padding: 0; flex-direction: column; align-items: flex-start; gap: 0; } .yrs { background: none; color: var(--muted); padding: 0; font-size: .8rem; }
      .view { position: static; grid-column: 1 / -1; order: 5; width: 100%; background: transparent; color: var(--navy); border: 1.5px solid var(--navy); margin-top: 12px; display: none; }
      .t-actions { flex-direction: column; } .t-actions .btn { width: 100%; }
      .cta-b { justify-self: start; margin-top: -10px; }
      .cta .btn { background: #fff; color: var(--navy); border-color: #fff; }
      .minds-h { text-align: center; }
      .cta { background: linear-gradient(rgba(0,51,102,.6), rgba(0,51,102,.6)), url('/images/therapy/cta.webp') 70% center / cover; }
    }
  `],
})
export class TherapyPage {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly rupees = rupees;
  readonly all = signal<Therapist[]>([]);
  readonly loading = signal(true);
  readonly concern = signal('');
  readonly mode = signal('');
  readonly lang = signal('');
  readonly price = signal('');
  readonly shown = signal(6);

  readonly concernOptions = computed(() => [...new Set(this.all().flatMap((t) => t.expertise))].sort());
  readonly modeOptions = computed(() => [...new Set(this.all().map((t) => t.sessionMode).filter(Boolean))].sort());
  readonly langOptions = computed(() => [...new Set(this.all().flatMap((t) => t.languages))].sort());
  readonly priceOptions = computed(() => {
    const fees = this.all().map((t) => t.feePaise).filter((f): f is number => f !== null);
    if (!fees.length) return [];
    const max = Math.max(...fees);
    const steps = [100000, 150000, 250000, 400000].filter((s) => s < max);
    return [...steps.map((s) => ({ v: String(s), l: `Up to ${rupees(s)}` })), { v: String(max), l: `Any price` }];
  });
  readonly filtered = computed(() => this.all().filter((t) =>
    (!this.concern() || t.expertise.includes(this.concern())) &&
    (!this.mode() || t.sessionMode === this.mode()) &&
    (!this.lang() || t.languages.includes(this.lang())) &&
    (!this.price() || t.feePaise === null || t.feePaise <= Number(this.price()))));
  readonly visible = computed(() => this.filtered().slice(0, this.shown()));

  constructor() {
    this.http.get<Therapist[]>(`${SITE.apiBase}/therapists`).subscribe({
      next: (r) => {
        this.all.set(r); this.loading.set(false);
        const topic = this.route.snapshot.queryParamMap.get('topic');
        if (topic) { const hit = this.concernOptions().find((c) => c.toLowerCase().replace(/[^a-z]+/g, '-').includes(topic.toLowerCase())); if (hit) this.concern.set(hit); }
      },
      error: () => this.loading.set(false),
    });
  }

  applyMatch() { this.shown.set(6); this.jump(null, 'therapists'); }
  reset() { this.concern.set(''); this.mode.set(''); this.lang.set(''); this.price.set(''); }
  jump(e: Event | null, id: string) { e?.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
