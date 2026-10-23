import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService, LoginResult } from '../auth.service';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="wrap">
      <img class="pic" src="/images/home/hero.webp" alt="" width="553" height="750">
      <div class="form">
        <h1>Welcome to Paniquill</h1>
        <nav class="switch" aria-label="Log in or sign up">
          <a routerLink="/login" [queryParams]="qp()" [class.on]="mode() === 'login'" [attr.aria-current]="mode() === 'login' ? 'page' : null">Log in</a>
          <a routerLink="/signup" [queryParams]="qp()" [class.on]="mode() === 'signup'" [attr.aria-current]="mode() === 'signup' ? 'page' : null">Sign up</a>
        </nav>
        @if (mfaToken()) {
          <form class="fields" (ngSubmit)="verify()" #m="ngForm">
            <p class="trial">2-step verification is on for this account. Enter the 6-digit code from your authenticator app, or one of your backup codes.</p>
            <label class="field"><span>Code</span><input name="code" [(ngModel)]="code" required minlength="6" maxlength="12" inputmode="numeric" autocomplete="one-time-code" placeholder="123456"></label>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <button class="btn btn--block" type="submit" [disabled]="busy() || m.invalid" [class.is-loading]="busy()">Verify and log in</button>
            <button class="link-btn" type="button" (click)="mfaToken.set(''); error.set('')">Start again</button>
          </form>
        } @else {
        @if (mode() === 'signup') { <p class="trial">New accounts get a 7-day free trial of Journal Hub.</p> }
        <form class="fields" (ngSubmit)="submit()" #f="ngForm">
          @if (mode() === 'signup') {
            <label class="field"><span>Name</span><input name="name" [(ngModel)]="name" required minlength="2" autocomplete="name" placeholder="Your name"></label>
          }
          <label class="field"><span>Email</span><input type="email" name="email" [(ngModel)]="email" required autocomplete="email" placeholder="you@example.com"></label>
          <label class="field"><span>Password</span>
            <input type="password" name="password" [(ngModel)]="password" required minlength="8" [attr.autocomplete]="mode() === 'signup' ? 'new-password' : 'current-password'" [attr.placeholder]="mode() === 'signup' ? 'At least 8 characters' : 'Your password'">
          </label>
          @if (mode() === 'signup') {
            <label class="check"><input type="checkbox" name="adult" [(ngModel)]="adult" required><span>I confirm I am 18 or older.</span></label>
            <label class="check"><input type="checkbox" name="consent" [(ngModel)]="consent" required>
              <span>I agree to the <a routerLink="/terms" target="_blank">Terms</a> and the <a routerLink="/privacy" target="_blank">Privacy Policy</a>, and consent to Paniquill storing my data.</span></label>
          }
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="btn btn--block" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">{{ mode() === 'signup' ? 'Create account' : 'Log in' }}</button>
        </form>
        }
        @if (googleId()) { <div id="g-btn" class="gbtn"></div> }
        <p class="center"><a routerLink="/forgot-password" class="forgot">Forgot your password?</a></p>
      </div>
    </section>
  `,
  styles: [`
    .wrap { display: grid; grid-template-columns: minmax(0, 553fr) minmax(0, 655fr); gap: clamp(24px, 3.6vw, 52px); align-items: start; max-width: 1440px; margin-inline: auto; padding: clamp(24px, 3.5vw, 50px) var(--gutter) clamp(40px, 4vw, 60px); }
    .pic { width: 100%; height: auto; aspect-ratio: 553/750; object-fit: cover; object-position: 40% center; border-radius: 20px; margin-top: 32px; }
    .form { border: 1px solid var(--rose); border-radius: 20px; padding: clamp(24px, 2.6vw, 38px); display: grid; gap: 18px; background: #fff; }
    .form h1 { margin: 0; font-size: clamp(1.8rem, 2.5vw, 2.25rem); }
    .switch { display: grid; grid-template-columns: 1fr 1fr; background: var(--peach); border-radius: 999px; }
    .switch a { text-align: center; text-decoration: none; min-height: 48px; display: grid; place-items: center; border-radius: 999px; font-weight: 500; font-size: .95rem; }
    .switch a.on { background: var(--navy); color: #fff; }
    .switch a:not(.on):hover { background: var(--rose); }
    .trial { margin: 0; background: var(--sage); border-radius: 8px; padding: 12px 14px; font-weight: 500; font-size: .9rem; color: var(--navy); }
    .fields { display: grid; gap: 16px; }
    .field input { background: var(--grey); border: 0; }
    .check { display: flex; gap: 12px; align-items: flex-start; font-size: .9rem; } .check input { width: 22px; height: 22px; margin-top: 2px; flex: none; }
    .gbtn { display: flex; justify-content: center; min-height: 44px; }
    .forgot { font-weight: 500; font-size: .9rem; display: inline-flex; min-height: 44px; align-items: center; }
    @media (max-width: 860px) { .wrap { grid-template-columns: minmax(0, 1fr); gap: 16px; } .pic { margin-top: 0; aspect-ratio: 16/9; object-position: center 35%; } }
  `],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly mode = signal<'login' | 'signup'>(this.route.snapshot.data['mode'] ?? 'login');
  readonly busy = signal(false); readonly error = signal('');
  name = ''; email = ''; password = ''; consent = false; adult = false; code = '';
  readonly mfaToken = signal('');
  readonly googleId = signal('');
  constructor() {
    inject(HttpClient).get<{ googleClientId: string }>(`${SITE.apiBase}/auth/config`).subscribe((c) => {
      if (!c.googleClientId) return;
      this.googleId.set(c.googleClientId);
      const init = () => {
        const g = (window as any).google?.accounts?.id; if (!g) return;
        g.initialize({ client_id: c.googleClientId, callback: (r: { credential: string }) => this.auth.googleLogin(r.credential).subscribe({ next: (res) => res.mfaRequired ? this.mfaToken.set(res.mfaToken ?? '') : this.finish(), error: () => this.error.set('Google sign-in failed. Please try again.') }) });
        setTimeout(() => g.renderButton(document.getElementById('g-btn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width: 360 }));
      };
      if ((window as any).google?.accounts) init();
      else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init; document.head.appendChild(s); }
    });
  }
  private finish() {
    const next = this.route.snapshot.queryParamMap.get('next');
    this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : this.auth.isTherapist() ? '/therapist-area/today' : this.auth.isAdmin() ? '/admin' : '/hub');
  }
  verify() {
    this.busy.set(true); this.error.set('');
    this.auth.mfa(this.mfaToken(), this.code.trim()).subscribe({
      next: () => this.finish(),
      error: (e: HttpErrorResponse) => { this.busy.set(false); this.error.set(e.error?.message || 'That code is not right. Please try again.'); if (e.status === 401 && /expired/i.test(e.error?.message ?? '')) this.mfaToken.set(''); },
    });
  }
  qp() { const n = this.route.snapshot.queryParamMap.get('next'); return n ? { next: n } : {}; }

  submit() {
    this.busy.set(true); this.error.set('');
    const done = (r?: { mfaRequired?: boolean; mfaToken?: string }) => {
      if (r?.mfaRequired) { this.mfaToken.set(r.mfaToken ?? ''); this.busy.set(false); return; }
      this.finish();
    };
    const fail = (e: HttpErrorResponse) => {
      const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
      this.error.set(msg || 'Something went wrong. Please try again.'); this.busy.set(false);
    };
    const call: Observable<LoginResult> = this.mode() === 'signup'
      ? this.auth.signup({ name: this.name, email: this.email, password: this.password, consent: this.consent && this.adult })
      : this.auth.login({ email: this.email, password: this.password });
    call.subscribe({ next: done, error: fail });
  }
}
