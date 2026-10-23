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
      <div class="container stack">
        <h1>How Would You Like To Connect?</h1>
        <p>Every message matters.<br>Choose the option that best fits your question or concern.</p>
        <a routerLink="/therapy" class="btn">Explore therapy</a>
      </div>
    </section>

    <section class="cards-wrap">
      <div class="container grid grid--4">
        @for (t of topics; track t.key) {
          <button type="button" class="topic" [class.on]="form.topic === t.key && open()" (click)="choose(t.key)" [attr.aria-label]="t.title + ': ' + t.text">
            <span class="ic" [style.background]="t.bg" aria-hidden="true">{{ t.icon }}</span>
            <h3>{{ t.title }}</h3><p>{{ t.text }}</p>
            <span class="go" [style.background]="t.bg" aria-hidden="true">→</span>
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
          <a class="mail" [href]="'mailto:' + site.email">✉ {{ site.email }}</a>
        </div>
      </div>
    </section>

    <section class="section" id="faq">
      <div class="container container--narrow">
        <h2>Frequently asked questions</h2>
        @for (q of faqs; track q.q; let i = $index) {
          <div class="faq" [class.open]="openFaq() === i">
            <h3><button type="button" [attr.aria-expanded]="openFaq() === i" [attr.aria-controls]="'faq-' + i" (click)="openFaq.set(openFaq() === i ? -1 : i)">{{ q.q }}<span aria-hidden="true">{{ openFaq() === i ? '−' : '+' }}</span></button></h3>
            <div class="ans" [id]="'faq-' + i" [hidden]="openFaq() !== i"><p>{{ q.a }}</p></div>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .hero { background: linear-gradient(135deg, #6c8bb0, #2f5586 60%, #1f4577); margin-top: calc(var(--header-h) * -1); padding: calc(var(--header-h) + clamp(60px, 9vw, 130px)) 0 clamp(120px, 14vw, 190px); color: #fff; }
    .hero h1, .hero p { color: #fff; margin: 0; } .hero .btn { justify-self: start; }
    .cards-wrap { margin-top: -110px; position: relative; }
    .topic { background: var(--peach); border: 0; border-radius: 8px; padding: 24px 20px; display: grid; gap: 12px; justify-items: center; text-align: center; cursor: pointer; box-shadow: 0 6px 18px rgba(0,0,0,.1); color: var(--navy); font: inherit; min-height: 44px; }
    .topic.on { outline: 3px solid var(--navy); } .topic h3 { font-size: 1.15rem; margin: 0; } .topic p { margin: 0; font-size: .9rem; }
    .ic { width: 96px; height: 96px; border-radius: 50%; display: grid; place-items: center; font-size: 2.2rem; }
    .go { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; margin-top: 8px; }
    .start { background: var(--peach); border-radius: 8px; } .start h3, .start p { margin: 0; }
    .mail { justify-self: center; background: #fff; border-radius: 8px; padding: 12px 32px; text-decoration: none; }
    .faq { background: var(--peach); border-radius: 12px; margin-top: 14px; } .faq.open { background: var(--sand); }
    .faq h3 { margin: 0; font: 400 1rem var(--font-body); } .faq button { all: unset; box-sizing: border-box; width: 100%; min-height: 44px; padding: 14px 20px; display: flex; justify-content: space-between; gap: 12px; cursor: pointer; }
    .faq button:focus-visible { outline: 3px solid #2f6fd0; } .faq button span { color: #d4533b; font-size: 1.3rem; line-height: 1; }
    .ans { padding: 0 20px 14px; font-size: .9rem; } .ans p { margin: 0; }
    @media (max-width: 600px) { .cards-wrap { margin-top: -80px; } .ic { width: 72px; height: 72px; font-size: 1.7rem; } }
  `],
})
export class ContactPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(ActivatedRoute);
  private readonly nav = inject(Router);
  readonly site = SITE;
  readonly topics = [
    { key: 'general', title: 'Email Us', text: 'General questions, feedback, or anything on your mind', icon: '✉', bg: '#f8d3c7' },
    { key: 'therapy', title: 'Therapy Support', text: 'Questions about therapy, sessions, or anything related to mental health', icon: '❍', bg: '#d8d5b0' },
    { key: 'orders', title: 'Order & Product Support', text: 'Help with orders, shipping, returns, or product related queries', icon: '▣', bg: '#f3cfa0' },
    { key: 'collaboration', title: 'Collaborations', text: 'Partnerships, collaborations, media, or business inquires', icon: '✋', bg: '#e8cfdc' },
  ];
  /* FAQ answers use only facts from the owner's brief; items marked TO CONFIRM need the owner's real answer. */
  readonly faqs = [
    { q: 'How does the 7-day free trial work?', a: 'Every new account gets 7 days of free access to the Journal Hub tools. You can see how many days are left in your account. After that, you can choose a plan to keep using the Hub.' },
    { q: 'Can I cancel my plan?', a: 'Yes. You can manage or cancel your plan from the My Plan page in your account.' },
    { q: 'Is the companion a therapist?', a: 'No. The companion is an AI that offers gentle emotional support. It is not a therapist and does not give medical advice. For professional help, please visit our Therapy page.' },
    { q: 'Is my journal private?', a: 'Yes. Your journal entries, moods and chats are private to you and are stored encrypted. Our team cannot read them.' },
    { q: 'How long does delivery take?', a: 'We are confirming delivery times. They will be shown at checkout. Shipping within India is free.' },
    { q: 'What is your return policy?', a: 'Our return policy is being finalised. Please write to us and we will help with any order.' },
  ];
  readonly openFaq = signal(0);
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
