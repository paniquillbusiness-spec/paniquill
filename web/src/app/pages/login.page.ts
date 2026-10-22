import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="wrap">
      <div class="side">
        <h1>Welcome to your calm space</h1>
        <p>Log in to track orders, use Journal Hub and book therapy sessions.</p>
        @if (mode() === 'signup') {
          <p class="notice">Every new account gets a <strong>7-day free trial</strong> of Journal Hub. No card needed.</p>
        }
      </div>

      <div class="form card card--white">
        <div class="row tabs">
          <button type="button" class="btn btn--sm" [class.btn--ghost]="mode() !== 'login'" (click)="mode.set('login')">Log in</button>
          <button type="button" class="btn btn--sm" [class.btn--ghost]="mode() !== 'signup'" (click)="mode.set('signup')">Sign up</button>
        </div>

        <form class="stack" (ngSubmit)="submit()" #f="ngForm">
          @if (mode() === 'signup') {
            <label>Your name <input name="name" [(ngModel)]="name" required minlength="2" autocomplete="name"></label>
          }
          <label>Email address <input type="email" name="email" [(ngModel)]="email" required email autocomplete="email"></label>
          <label>Password
            <input type="password" name="password" [(ngModel)]="password" required minlength="8"
                   [attr.autocomplete]="mode() === 'signup' ? 'new-password' : 'current-password'">
          </label>
          @if (mode() === 'signup') { <p class="muted small">At least 8 characters.</p> }
          @if (error()) { <p class="error">{{ error() }}</p> }
          <button class="btn btn--block" type="submit" [disabled]="busy() || f.invalid">
            {{ busy() ? 'Please wait...' : mode() === 'signup' ? 'Create account' : 'Log in' }}
          </button>
        </form>
      </div>
    </section>
  `,
  styles: [`
    .wrap { display: grid; grid-template-columns: 1fr 1fr; min-height: 70vh; }
    .side { background: var(--peach); padding: clamp(32px, 6vw, 90px); align-content: center; }
    .form { margin: clamp(24px, 5vw, 70px); align-self: center; display: grid; gap: 20px; }
    .tabs { gap: 8px; }
    .small { font-size: .85rem; margin: 0; }
    @media (max-width: 900px) { .wrap { grid-template-columns: 1fr; } }
  `],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly mode = signal<'login' | 'signup'>('login');
  readonly busy = signal(false);
  readonly error = signal('');
  name = '';
  email = '';
  password = '';

  submit() {
    this.busy.set(true);
    this.error.set('');
    const done = () => {
      const next = this.route.snapshot.queryParamMap.get('next');
      // Only allow on-site paths, to avoid redirecting to another website
      this.router.navigateByUrl(next && next.startsWith('/') && !next.startsWith('//') ? next : '/hub');
    };
    const fail = (e: HttpErrorResponse) => {
      const msg = Array.isArray(e.error?.message) ? e.error.message.join(', ') : e.error?.message;
      this.error.set(msg || 'Something went wrong. Please try again.');
      this.busy.set(false);
    };
    const call =
      this.mode() === 'signup'
        ? this.auth.signup({ name: this.name, email: this.email, password: this.password })
        : this.auth.login({ email: this.email, password: this.password });
    call.subscribe({ next: done, error: fail });
  }
}
