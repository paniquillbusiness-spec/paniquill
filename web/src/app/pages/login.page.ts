import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../auth.service';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="wrap">
      <div class="side">
        <img src="/images/logo.webp" alt="" width="56" height="56">
        <h1>{{ mode() === 'signup' ? 'Begin your calm journey' : 'Welcome back' }}</h1>
        <p>{{ mode() === 'signup' ? 'Create your free account to use Journal Hub, track orders and book therapy sessions.' : 'Log in to track orders, use Journal Hub and book therapy sessions.' }}</p>
        @if (mode() === 'signup') { <p class="notice">Every new account gets a <strong>7-day free trial</strong> of Journal Hub.</p> }
      </div>
      <div class="form card card--white">
        <h2>{{ mode() === 'signup' ? 'Sign up' : 'Log in' }}</h2>
        <form class="stack" (ngSubmit)="submit()" #f="ngForm">
          @if (mode() === 'signup') {
            <label class="field"><span>Your name</span><input name="name" [(ngModel)]="name" required minlength="2" autocomplete="name"></label>
          }
          <label class="field"><span>Email address</span><input type="email" name="email" [(ngModel)]="email" required autocomplete="email"></label>
          <label class="field"><span>Password</span>
            <input type="password" name="password" [(ngModel)]="password" required minlength="8" [attr.autocomplete]="mode() === 'signup' ? 'new-password' : 'current-password'">
            @if (mode() === 'signup') { <span class="hint">At least 8 characters</span> }
          </label>
          @if (mode() === 'signup') {
            <label class="check"><input type="checkbox" name="consent" [(ngModel)]="consent" required>
              <span>I am 18 or older and I agree to the <a routerLink="/privacy" target="_blank">Privacy Policy</a> and <a routerLink="/terms" target="_blank">Terms of Service</a>.</span></label>
          } @else { <a routerLink="/forgot-password" class="small">Forgot your password?</a> }
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button class="btn btn--block" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">{{ mode() === 'signup' ? 'Create account' : 'Log in' }}</button>
        </form>
        @if (googleId()) { <div class="or"><span>or</span></div><div id="g-btn" class="gbtn"></div> }
        <p class="center small">
          @if (mode() === 'signup') { Already have an account? <a routerLink="/login" [queryParams]="qp()">Log in</a> }
          @else { New here? <a routerLink="/signup" [queryParams]="qp()">Create an account</a> }
        </p>
      </div>
    </section>
  `,
  styles: [`
    .wrap { display: grid; grid-template-columns: 1fr 1fr; min-height: calc(100vh - 70px); }
    .side { background: var(--peach); padding: clamp(32px, 6vw, 90px); display: grid; align-content: center; gap: 12px; justify-items: start; }
    .side h1, .side p { margin: 0; } .form { margin: clamp(24px, 5vw, 70px); align-self: center; display: grid; gap: 20px; width: min(520px, 100% - 0px); justify-self: center; }
    .or { display: flex; align-items: center; gap: 12px; color: var(--muted); font-size: .85rem; } .or::before, .or::after { content: ''; flex: 1; height: 1px; background: var(--rose); } .gbtn { display: flex; justify-content: center; min-height: 44px; }
    .form h2 { margin: 0; } .small { font-size: .9rem; margin: 0; }
    @media (max-width: 860px) { .wrap { grid-template-columns: 1fr; min-height: 0; } .side { padding: 32px var(--gutter); } .form { margin: 20px var(--gutter) 40px; width: auto; } }
  `],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly mode = signal<'login' | 'signup'>(this.route.snapshot.data['mode'] ?? 'login');
  readonly busy = signal(false); readonly error = signal('');
  name = ''; email = ''; password = ''; consent = false;
  readonly googleId = signal('');
  constructor() {
    inject(HttpClient).get<{ googleClientId: string }>(`${SITE.apiBase}/auth/config`).subscribe((c) => {
      if (!c.googleClientId) return;
      this.googleId.set(c.googleClientId);
      const init = () => {
        const g = (window as any).google?.accounts?.id; if (!g) return;
        g.initialize({ client_id: c.googleClientId, callback: (r: { credential: string }) => this.auth.googleLogin(r.credential).subscribe({ next: () => this.finish(), error: () => this.error.set('Google sign-in failed. Please try again.') }) });
        setTimeout(() => g.renderButton(document.getElementById('g-btn'), { theme: 'outline', size: 'large', width: 320 }));
      };
      if ((window as any).google?.accounts) init();
      else { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init; document.head.appendChild(s); }
    });
  }
  private finish() {
    const next = this.route.snapshot.queryParamMap.get('next');
    this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : this.auth.isTherapist() ? '/therapist-area/today' : '/hub');
  }
  qp() { const n = this.route.snapshot.queryParamMap.get('next'); return n ? { next: n } : {}; }

  submit() {
    this.busy.set(true); this.error.set('');
    const done = () => {
      const next = this.route.snapshot.queryParamMap.get('next');
      this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : this.auth.isTherapist() ? '/therapist-area/today' : '/hub');
    };
    const fail = (e: HttpErrorResponse) => {
      const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
      this.error.set(msg || 'Something went wrong. Please try again.'); this.busy.set(false);
    };
    const call = this.mode() === 'signup'
      ? this.auth.signup({ name: this.name, email: this.email, password: this.password, consent: this.consent })
      : this.auth.login({ email: this.email, password: this.password });
    call.subscribe({ next: done, error: fail });
  }
}
