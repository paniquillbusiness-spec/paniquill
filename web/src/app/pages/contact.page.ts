import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="section section--peach">
      <div class="container">
        <h1>How Would You Like To Connect?</h1>
        <p>Every message matters. Choose the option that best fits your question or concern.</p>
        <div class="grid grid--4">
          @for (t of topics; track t.key) {
            <button type="button" class="card topic" [class.on]="form.topic === t.key" (click)="form.topic = t.key">
              <h3>{{ t.title }}</h3><p>{{ t.text }}</p>
            </button>
          }
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container narrow">
        <h2>Write to us</h2>
        <p class="muted">Or email <a [href]="'mailto:' + site.email">{{ site.email }}</a></p>

        @if (sent()) {
          <p class="notice">Thank you. Your message has been received and we will reply soon.</p>
        } @else {
          <form class="form-grid" (ngSubmit)="send()" #f="ngForm">
            <label>Full name <input name="name" [(ngModel)]="form.name" required minlength="2"></label>
            <label>Email address <input type="email" name="email" [(ngModel)]="form.email" required email></label>
            <label class="full">Contact number (optional) <input name="phone" [(ngModel)]="form.phone" maxlength="20"></label>
            <label class="full">Your enquiry <textarea name="message" [(ngModel)]="form.message" required minlength="5" maxlength="3000"></textarea></label>
            <div class="full">
              @if (error()) { <p class="error">{{ error() }}</p> }
              <button class="btn" type="submit" [disabled]="busy() || f.invalid">{{ busy() ? 'Sending...' : 'Submit' }}</button>
            </div>
          </form>
        }
      </div>
    </section>
  `,
  styles: [`
    .narrow { max-width: 760px; }
    .topic { text-align: left; border: 2px solid transparent; font: inherit; color: inherit; cursor: pointer; background: #fff; }
    .topic.on { border-color: var(--navy); }
  `],
})
export class ContactPage {
  private readonly http = inject(HttpClient);
  readonly site = SITE;
  readonly topics = [
    { key: 'general', title: 'Email Us', text: 'General questions, feedback or anything on your mind.' },
    { key: 'therapy', title: 'Therapy Support', text: 'Questions about therapy, sessions or anything related to mental health.' },
    { key: 'orders', title: 'Order & Product Support', text: 'Help with orders, shipping, returns or product queries.' },
    { key: 'collaboration', title: 'Collaborations', text: 'Partnerships, collaborations, media or business enquiries.' },
  ];
  form = { topic: 'general', name: '', email: '', phone: '', message: '' };
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  send() {
    this.busy.set(true);
    this.error.set('');
    const body = { ...this.form, phone: this.form.phone || undefined };
    this.http.post(`${SITE.apiBase}/contact`, body).subscribe({
      next: () => { this.sent.set(true); this.busy.set(false); },
      error: (e: HttpErrorResponse) => {
        const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
        this.error.set(msg || 'Could not send your message. Please try again.');
        this.busy.set(false);
      },
    });
  }
}
