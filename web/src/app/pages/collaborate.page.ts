import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../site';

/** Collaboration form, 3 steps (Figma Redesign v2 "Collaboration" 3060:1610). Arrives in Admin > Messages. */
@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="collab">
      <div class="container">
        <h1>Let us work together</h1>
        <p class="lead">Partners, creators, therapists and bulk orders. Tell us a little and the right person will reply.</p>
        <div class="banner" aria-hidden="true"></div>

        @if (done()) {
          <div class="card-p done" role="status"><h2>Thank you, we have your note</h2><p>We will get back to you soon by email.</p><a routerLink="/" class="btn">Back to home</a></div>
        } @else {
          <ol class="steps" aria-label="Progress">
            @for (s of stepNames; track s; let i = $index) { <li [class.done]="step() > i + 1" [class.on]="step() === i + 1" [attr.aria-current]="step() === i + 1 ? 'step' : null">{{ i + 1 }} {{ s }}</li> }
          </ol>
          <form class="card-p" (ngSubmit)="next()" #f="ngForm">
            <h2>Step {{ step() }} of 3: {{ titles[step() - 1] }}</h2>
            @if (step() === 1) {
              <label class="field"><span>Full name</span><input name="name" [(ngModel)]="d.name" required minlength="2" autocomplete="name" placeholder="Your name"></label>
              <label class="field"><span>Email address</span><input type="email" name="email" [(ngModel)]="d.email" required autocomplete="email" placeholder="you@example.com"></label>
              <label class="field"><span>Contact number (optional)</span><input type="tel" name="phone" [(ngModel)]="d.phone" maxlength="20" autocomplete="tel"></label>
            } @else if (step() === 2) {
              <div class="kinds" role="radiogroup" aria-label="What kind of collaboration?">
                @for (k of kinds; track k) { <button type="button" role="radio" class="kind" [class.on]="d.kind === k" [attr.aria-checked]="d.kind === k" (click)="d.kind = k">{{ k }}</button> }
              </div>
              <input type="hidden" name="kind" [(ngModel)]="d.kind" required>
              <label class="field"><span>Short title</span><input name="title" [(ngModel)]="d.title" required minlength="3" maxlength="120" placeholder="What would you like to do together?"></label>
              <label class="field"><span>Tell us more</span><textarea name="msg" rows="4" [(ngModel)]="d.msg" required minlength="5" maxlength="2500" placeholder="Describe your idea"></textarea></label>
              <label class="field"><span>Link (optional)</span><input name="org" type="url" [(ngModel)]="d.org" maxlength="300" placeholder="https://"></label>
            } @else {
              <dl class="rev"><dt>Name</dt><dd>{{ d.name }}</dd><dt>Email</dt><dd>{{ d.email }}</dd><dt>Type</dt><dd>{{ d.kind }}</dd><dt>Title</dt><dd>{{ d.title }}</dd><dt>Message</dt><dd>{{ d.msg }}</dd>@if (d.org) { <dt>Link</dt><dd>{{ d.org }}</dd> }</dl>
              <label class="check"><input type="checkbox" name="c" [(ngModel)]="consent" required> <span>I agree to Paniquill contacting me about this and accept the <a routerLink="/privacy" target="_blank">Privacy Policy</a>.</span></label>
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
  styles: [`
    .collab { padding-block: clamp(32px, 3.5vw, 50px) clamp(40px, 4vw, 60px); }
    .collab .container { max-width: 1440px; padding-inline: clamp(20px, 8.3vw, 120px); }
    h1 { margin: 0 0 12px; font-size: clamp(2rem, 2.5vw, 2.25rem); } .lead { margin: 0 0 22px; color: var(--muted); }
    .banner { max-width: 1200px; border-radius: 20px; min-height: clamp(140px, 14vw, 210px); background: linear-gradient(135deg, #6c8bb0, #2f5586 60%, #1f4577); margin-bottom: 26px; }
    .steps { list-style: none; display: flex; gap: 8px; padding: 0; margin: 0 0 20px; flex-wrap: wrap; }
    .steps li { background: #f2ece8; border-radius: 999px; padding: 6px 14px; font-size: .8rem; color: var(--navy); }
    .steps li.on, .steps li.done { background: var(--sand); }
    .card-p { background: var(--peach); border-radius: 20px; padding: clamp(20px, 2.2vw, 30px); max-width: 720px; display: grid; gap: 14px; }
    .card-p h2 { margin: 0; font-size: 1.3rem; }
    .card-p .field input, .card-p .field textarea { background: #fcf8f5; border: 1px solid #ecdcd2; }
    .kinds { display: flex; flex-wrap: wrap; gap: 10px; }
    .kind { all: unset; cursor: pointer; border: 1.5px solid var(--navy); border-radius: 999px; padding: 0 16px; min-height: 44px; display: inline-flex; align-items: center; font-size: .85rem; color: var(--navy); background: #fff; }
    .kind.on { background: var(--navy); color: #fff; } .kind:focus-visible { outline: 3px solid #2f6fd0; }
    .rev { display: grid; grid-template-columns: 90px 1fr; gap: 6px 12px; margin: 0; } .rev dt { font-weight: 500; } .rev dd { margin: 0; overflow-wrap: anywhere; }
    .check { display: flex; gap: 10px; align-items: flex-start; } .check input { width: 20px; height: 20px; flex: none; margin-top: 2px; }
    .done { justify-items: start; } .done p { margin: 0; }
  `],
})
export class CollaboratePage {
  private readonly http = inject(HttpClient);
  readonly stepNames = ['About you', 'Idea', 'Review'];
  readonly titles = ['About you', 'Your idea', 'Check and send'];
  readonly kinds = ['Partnership', 'Creator', 'Bulk order', 'Therapist joining', 'Other'];
  readonly step = signal(1); readonly busy = signal(false); readonly done = signal(false); readonly error = signal('');
  d = { name: '', email: '', phone: '', kind: '', title: '', org: '', msg: '' }; consent = false;
  next() {
    if (this.step() < 3) { this.step.set(this.step() + 1); return; }
    this.busy.set(true); this.error.set('');
    const message = `${this.d.kind}: ${this.d.title}\n\n${this.d.msg}${this.d.org ? '\n\nLink: ' + this.d.org : ''}`;
    this.http.post(`${SITE.apiBase}/contact`, { topic: 'collaboration', name: this.d.name, email: this.d.email, phone: this.d.phone || undefined, message }).subscribe({
      next: () => { this.busy.set(false); this.done.set(true); },
      error: (e: HttpErrorResponse) => { const m = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message; this.error.set(m || 'Something went wrong. Please try again.'); this.busy.set(false); },
    });
  }
}
