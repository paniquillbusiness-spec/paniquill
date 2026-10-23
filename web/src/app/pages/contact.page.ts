import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="hero">
      <div class="container stack hero-in">
        <h1>How Would You Like To Connect?</h1>
        <p>Every message matters.<br>Choose the option that best fits your question or concern.</p>
        <a routerLink="/therapy" class="btn">Explore therapy</a>
      </div>
    </section>

    <section class="cards-wrap">
      <div class="container grid grid--4">
        @for (t of topics; track t.key) {
          <button type="button" class="topic" [class.on]="form.topic === t.key && open()" (click)="choose(t.key)" [attr.aria-label]="t.title + ': ' + t.text">
            <span class="ic" [style.background]="t.bg" aria-hidden="true"><img [src]="t.icon" alt="" [class.full]="t.key === 'collaboration'"></span>
            <h3>{{ t.title }}</h3><p>{{ t.text }}</p>
            <span class="go" [style.background]="t.bg" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          </button>
        }
      </div>
    </section>

    @if (open()) {
      <section class="section" id="write">
        <div class="container container--narrow stack">
          <h2>{{ current().title }}</h2>
          @if (sent()) {
            <p class="notice" role="status">Thank you. Your message has been received and we will reply soon.</p>
          } @else {
            <form class="form-grid" (ngSubmit)="send()" #f="ngForm">
              <label class="field"><span>Full name</span><input name="name" [(ngModel)]="form.name" required minlength="2" autocomplete="name"></label>
              <label class="field"><span>Email address</span><input type="email" name="email" [(ngModel)]="form.email" required autocomplete="email"></label>
              <label class="field full"><span>Contact number (optional)</span><input type="tel" name="phone" [(ngModel)]="form.phone" maxlength="20" autocomplete="tel"></label>
              <label class="field full"><span>Your enquiry</span><textarea name="message" [(ngModel)]="form.message" required minlength="5" maxlength="3000"></textarea></label>
              <div class="full stack">
                @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
                <button class="btn" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">Send message</button>
              </div>
            </form>
          }
        </div>
      </section>
    }

    <section class="section">
      <div class="container">
        <div class="start card center stack">
          <h3>Not sure where to start?</h3>
          <p>You can always write to us at</p>
          <a class="mail" [href]="'mailto:' + site.email"><img src="/images/contact/mail.svg" alt="" width="24" height="24">{{ site.email }}</a>
        </div>
      </div>
    </section>

    <p class="center faq-link"><a routerLink="/faq">Read our frequently asked questions</a></p>
  `,
  styles: [`
    .hero { background: linear-gradient(rgba(0,0,0,.28), rgba(0,0,0,.18)), url('/images/contact/hero.webp') center 30% / cover; margin-top: calc(var(--header-h) * -1); padding: calc(var(--header-h) + clamp(60px, 13.5vw, 195px)) 0 clamp(140px, 14vw, 205px); color: #fff; min-height: clamp(560px, 49vw, 706px); }
    .hero-in { gap: 22px; padding-left: clamp(20px, 7.8vw, 113px); }
    .hero h1 { color: #fff; margin: 0; font-size: clamp(2.2rem, 3.3vw, 3rem); }
    .hero p { color: #fff; margin: 0; font-size: 1.125rem; line-height: 1.5; }
    .hero .btn { justify-self: start; margin-top: 18px; }
    .cards-wrap { margin-top: clamp(-120px, -6.5vw, -60px); position: relative; }
    .cards-wrap .grid { gap: 20px; max-width: 1440px; padding-inline: clamp(20px, 5vw, 72px); }
    .section .start { margin-inline: clamp(0px, 2vw, 28px); }
    .topic { background: #f9efe7; border: 0; border-radius: 12px; padding: 32px 24px 20px; min-height: clamp(380px, 31.5vw, 453px); display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; cursor: pointer; box-shadow: 1px 2px 19px -4px rgba(0,0,0,.25); color: var(--navy); font: inherit; transition: transform .2s, box-shadow .2s; }
    .topic:hover { transform: translateY(-4px); box-shadow: 1px 8px 24px -4px rgba(0,0,0,.25); }
    .topic.on { outline: 3px solid var(--navy); }
    .topic h3 { font-size: clamp(1.4rem, 1.8vw, 1.625rem); margin: 10px 0 0; max-width: 220px; }
    .topic p { margin: 0; font-size: 1.125rem; line-height: 1.5; max-width: 258px; }
    .ic { width: clamp(110px, 10.3vw, 149px); aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; flex: none; }
    .ic img { width: 58%; height: auto; } .ic img.full { width: 100%; }
    .go { width: 53px; height: 53px; border-radius: 50%; display: grid; place-items: center; margin-top: auto; flex: none; }
    .start { background: #f9efe7; border-radius: 12px; padding: 24px; min-height: 210px; align-content: center; gap: 14px; max-width: 1316px; margin-inline: auto; }
    .start h3 { margin: 0; font-size: 2rem; font-weight: 600; } .start p { margin: 0; font-size: 1.125rem; color: var(--navy); }
    .mail { justify-self: center; display: inline-flex; gap: 14px; align-items: center; background: #fff; border-radius: 12px; padding: 16px 38px; text-decoration: none; font-weight: 500; font-size: 1.125rem; color: var(--navy); min-height: 59px; }
    .faq-link { margin: 0 0 clamp(40px, 5vw, 70px); } .faq-link a { color: var(--navy); }
    @media (max-width: 860px) { .hero { min-height: 0; } .topic { min-height: 0; } }
    @media (max-width: 600px) { .cards-wrap { margin-top: -80px; } .ic { width: 96px; } .topic p { font-size: 1rem; } }
  `],
})
export class ContactPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(ActivatedRoute);
  private readonly nav = inject(Router);
  readonly site = SITE;
  readonly topics = [
    { key: 'general', title: 'Email Us', text: 'General questions, feedback, or anything on your mind', icon: '/images/contact/icon-email.svg', bg: '#f9d7ca' },
    { key: 'therapy', title: 'Therapy Support', text: 'Questions about therapy, sessions, or anything related to mental health.', icon: '/images/contact/icon-therapy.svg', bg: '#d6d2b0' },
    { key: 'orders', title: 'Order & Product Support', text: 'Help with orders, shipping, returns, or product related queries.', icon: '/images/contact/icon-order.svg', bg: '#f4d09e' },
    { key: 'collaboration', title: 'Collaborations', text: 'Partnerships, collaborations, media, or business inquires.', icon: '/images/contact/icon-collab.svg', bg: '#e6cfd8' },
  ];
  readonly open = signal(false);
  form = { topic: 'general', name: '', email: '', phone: '', message: '' };
  readonly busy = signal(false); readonly sent = signal(false); readonly error = signal('');

  constructor() {
    const t = this.router.snapshot.queryParamMap.get('topic');
    if (t && this.topics.some((x) => x.key === t)) { this.form.topic = t; this.open.set(true); }
  }
  current() { return this.topics.find((t) => t.key === this.form.topic) ?? this.topics[0]; }
  choose(key: string) {
    if (key === 'collaboration') { this.nav.navigateByUrl('/collaborate'); return; }
    this.form.topic = key; this.sent.set(false); this.open.set(true);
    setTimeout(() => document.getElementById('write')?.scrollIntoView({ behavior: 'smooth' }), 50);
  }
  send() {
    this.busy.set(true); this.error.set('');
    this.http.post(`${SITE.apiBase}/contact`, { ...this.form, phone: this.form.phone || undefined }).subscribe({
      next: () => { this.sent.set(true); this.busy.set(false); },
      error: (e: HttpErrorResponse) => {
        const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
        this.error.set(msg || 'Could not send your message. Please try again.'); this.busy.set(false);
      },
    });
  }
}
