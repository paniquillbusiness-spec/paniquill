import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow">
        <div class="card card--white stack stack--lg box">
          @if (token) {
            <h1>Choose a new password</h1>
            @if (done()) { <p class="success" role="status">Your password has been changed.</p><a routerLink="/login" class="btn">Log in</a> }
            @else {
              <form class="stack" (ngSubmit)="reset()" #f="ngForm">
                <label class="field"><span>New password</span><input type="password" name="password" [(ngModel)]="password" required minlength="8" autocomplete="new-password"><span class="hint">At least 8 characters</span></label>
                @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
                <button class="btn" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">Save password</button>
              </form>
            }
          } @else {
            <h1>Forgot your password?</h1>
            @if (done()) { <p class="notice" role="status">If an account exists for that email, we have sent a link to reset your password. It works for one hour.</p> }
            @else {
              <p>Enter your email and we will send you a link to reset it.</p>
              <form class="stack" (ngSubmit)="send()" #g="ngForm">
                <label class="field"><span>Email address</span><input type="email" name="email" [(ngModel)]="email" required autocomplete="email"></label>
                @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
                <button class="btn" type="submit" [disabled]="busy() || g.invalid" [class.is-loading]="busy()">Send reset link</button>
              </form>
            }
            <a routerLink="/login" class="small">← Back to log in</a>
          }
        </div>
      </div>
    </section>
  `,
  styles: [`.box h1 { margin: 0; font-size: clamp(1.6rem, 3vw, 2.2rem); } .small { font-size: .9rem; }`],
})
export class ForgotPage {
  private readonly http = inject(HttpClient);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');
  email = ''; password = '';
  readonly busy = signal(false); readonly done = signal(false); readonly error = signal('');
  private call(path: string, body: object) {
    this.busy.set(true); this.error.set('');
    this.http.post(`${SITE.apiBase}/auth/${path}`, body).subscribe({
      next: () => { this.busy.set(false); this.done.set(true); },
      error: (e: HttpErrorResponse) => { const m = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message; this.error.set(m || 'Something went wrong. Please try again.'); this.busy.set(false); },
    });
  }
  send() { this.call('forgot', { email: this.email }); }
  reset() { this.call('reset', { token: this.token, password: this.password }); }
}
