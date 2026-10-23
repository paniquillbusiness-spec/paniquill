import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        <h1>Let's collaborate</h1>
        <p class="lead">Partnerships, media, therapists joining Paniquill, or ideas we have not thought of yet. Tell us a little about you.</p>
        @if (done()) {
          <div class="card card--white stack"><h3>Thank you, we have your note</h3><p>We will get back to you soon.</p><a routerLink="/" class="btn">Back to home</a></div>
        } @else {
          <ol class="steps" aria-label="Progress"><li [class.on]="step() >= 1">About you</li><li [class.on]="step() >= 2">Your idea</li><li [class.on]="step() >= 3">Review</li></ol>
          <form class="card card--white stack" (ngSubmit)="next()" #f="ngForm">
            @if (step() === 1) {
              <label class="field"><span>Full name</span><input name="name" [(ngModel)]="d.name" required minlength="2" autocomplete="name"></label>
              <label class="field"><span>Email address</span><input type="email" name="email" [(ngModel)]="d.email" required autocomplete="email"></label>
              <label class="field"><span>Contact number (optional)</span><input type="tel" name="phone" [(ngModel)]="d.phone" maxlength="20" autocomplete="tel"></label>
            } @else if (step() === 2) {
              <label class="field"><span>How would you like to work with us?</span>
                <select name="kind" [(ngModel)]="d.kind" required><option value="">Choose one</option><option>Partnership</option><option>Media or press</option><option>I am a therapist and want to join</option><option>Something else</option></select></label>
              <label class="field"><span>Organisation or website (optional)</span><input name="org" [(ngModel)]="d.org"></label>
              <label class="field"><span>Tell us more</span><textarea name="msg" [(ngModel)]="d.msg" required minlength="5" maxlength="2500"></textarea></label>
            } @else {
              <h3>Please check your details</h3>
              <dl class="rev"><dt>Name</dt><dd>{{ d.name }}</dd><dt>Email</dt><dd>{{ d.email }}</dd><dt>Type</dt><dd>{{ d.kind }}</dd><dt>Message</dt><dd>{{ d.msg }}</dd></dl>
              <label class="check"><input type="checkbox" name="c" [(ngModel)]="consent" required> I agree to Paniquill contacting me about this and accept the <a routerLink="/privacy" target="_blank">Privacy Policy</a>.</label>
            }
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <div class="row">
              @if (step() > 1) { <button type="button" class="btn btn--ghost" (click)="step.set(step() - 1)">Back</button> }
              <button class="btn" type="submit" [disabled]="f.invalid || busy()" [class.is-loading]="busy()">{{ step() === 3 ? 'Send' : 'Next' }}</button>
            </div>
          </form>
        }
      </div>
    </section>
  `,
  styles: [`.steps { list-style: none; display: flex; gap: 8px; padding: 0; margin: 0; flex-wrap: wrap; } .steps li { background: #fff; border-radius: 999px; padding: 6px 16px; font-size: .85rem; opacity: .6; } .steps li.on { background: var(--navy); color: #fff; opacity: 1; } .rev { display: grid; grid-template-columns: 90px 1fr; gap: 6px 12px; margin: 0; } .rev dt { font-weight: 500; } .rev dd { margin: 0; overflow-wrap: anywhere; }`],
})
export class CollaboratePage {
  private readonly http = inject(HttpClient);
  readonly step = signal(1); readonly busy = signal(false); readonly done = signal(false); readonly error = signal('');
  d = { name: '', email: '', phone: '', kind: '', org: '', msg: '' }; consent = false;
  next() {
    if (this.step() < 3) { this.step.set(this.step() + 1); return; }
    this.busy.set(true); this.error.set('');
    const message = `${this.d.kind}${this.d.org ? ' | ' + this.d.org : ''}: ${this.d.msg}`;
    this.http.post(`${SITE.apiBase}/contact`, { topic: 'collaboration', name: this.d.name, email: this.d.email, phone: this.d.phone || undefined, message }).subscribe({
      next: () => { this.busy.set(false); this.done.set(true); },
      error: (e: HttpErrorResponse) => { const m = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message; this.error.set(m || 'Something went wrong. Please try again.'); this.busy.set(false); },
    });
  }
}
