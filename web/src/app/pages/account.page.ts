import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../auth.service';
import { MySessions } from '../booking/my-sessions.component';
import { InvoiceService } from '../invoice.service';
import { Order } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, MySessions, DatePipe],
  template: `
    <section class="acct-sec">
      <div class="container acct">
        <h1>{{ titles[tab] }}</h1>
        <nav class="tabs" aria-label="Account">
          <a routerLink="/hub/progress">My progress</a>
          <a routerLink="/account/orders" routerLinkActive="on">My orders</a>
          <a routerLink="/account/sessions" routerLinkActive="on">My sessions</a>
          <a routerLink="/account/plan" routerLinkActive="on">My plan</a>
          <a routerLink="/account/profile" routerLinkActive="on">My profile</a>
          <a routerLink="/account/data" routerLinkActive="on">My data</a>
          <button type="button" (click)="logout()">Log out</button>
        </nav>
        <div class="main stack stack--lg">
          @switch (tab) {
            @case ('orders') {
              <h2>My Orders</h2>
              @if (orders() === null) { <p class="muted">Loading…</p> }
              @else if (!orders()!.length) { <div class="card stack"><h3>No orders yet</h3><p>When you place an order it will appear here.</p><a routerLink="/shop" class="btn" style="justify-self:start">Visit the shop</a></div> }
              @else {
                @if (inv.error()) { <p class="error" role="alert">{{ inv.error() }}</p> }
                @for (o of orders(); track o.id) {
                  <article class="card card--white stack">
                    <div class="row between"><strong>Order #{{ o.id.slice(0, 8).toUpperCase() }}</strong><span class="tag cap">{{ o.status }}</span></div>
                    <p class="muted small">{{ o.createdAt | date: 'd MMM y' }}</p>
                    @for (i of o.items; track i.productId) { <p class="m0">{{ i.qty }} × {{ i.name }}</p> }
                    @if (o.trackingId) { <p class="small m0">Courier: {{ o.carrier || 'see tracking' }} · Tracking number: <strong>{{ o.trackingId }}</strong></p> }
                    <p class="price m0">{{ rupees(o.totalPaise) }}</p>
                    @if (o.status === 'paid' || o.status === 'shipped' || o.status === 'delivered') {
                      <button type="button" class="btn btn--sm btn--ghost" style="justify-self:start" [disabled]="inv.busy() === o.id" (click)="inv.download(o.id)">{{ inv.busy() === o.id ? 'Preparing…' : 'Download invoice' }}</button>
                    }
                  </article>
                }
              }
            }
            @case ('sessions') { <pq-my-sessions /> }
            @case ('plan') {
              <h2>My Plan</h2>
              @if (auth.user()?.access; as a) {
                <div class="card card--white stack">
                  @if (a.status === 'trial') { <h3>Free trial</h3><p><strong>{{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }}</strong> left of your 7-day free trial.</p> }
                  @else if (a.status === 'active') { <h3>Plan active</h3><p>{{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left in this period.</p> }
                  @else { <h3>Your free trial has ended</h3><p>Choose a plan to keep using the Journal Hub tools.</p> }
                  <a routerLink="/upgrade" class="btn" style="justify-self:start">{{ a.status === 'active' ? 'Extend my plan' : 'Upgrade' }}</a>
                  <p class="muted small m0">Plans do not renew automatically, so there is nothing to cancel: your access simply ends when the time runs out.</p>
                </div>
              }
            }
            @case ('profile') {
              <h2>My Profile</h2>
              @if (note()) { <p class="notice" role="status">{{ note() }}</p> }
              @if (err()) { <p class="error" role="alert">{{ err() }}</p> }
              <form class="card card--white stack" (submit)="$event.preventDefault(); saveName(nm.value)">
                <h3>Your details</h3>
                <label class="field"><span>Name</span><input #nm name="name" [value]="auth.user()?.name ?? ''" required minlength="2" maxlength="80" autocomplete="name"></label>
                <p class="muted small m0">Email: {{ auth.user()?.email }}. To change your email, please <a routerLink="/contact">contact us</a>.</p>
                <button class="btn" type="submit" style="justify-self:start" [disabled]="busy()">Save name</button>
              </form>
              <form class="card card--white stack" (submit)="$event.preventDefault(); savePw(cur.value, nw.value); cur.value = ''; nw.value = ''">
                <h3>Change password</h3>
                <label class="field"><span>Current password</span><input #cur type="password" name="current" required autocomplete="current-password"></label>
                <label class="field"><span>New password (at least 8 characters)</span><input #nw type="password" name="next" required minlength="8" maxlength="100" autocomplete="new-password"></label>
                <button class="btn" type="submit" style="justify-self:start" [disabled]="busy()">Change password</button>
                <p class="muted small m0">Signed in with Google? Use "Forgot password" on the login page to set one.</p>
              </form>
              @if (auth.user() && auth.user()!.role !== 'user') {
                <div class="card card--white stack">
                  <h3>2-step verification</h3>
                  @if (auth.user()!.twoFactor && !backup().length) {
                    <p class="m0"><strong>On.</strong> When you log in you also enter a 6-digit code from your authenticator app.</p>
                    <form class="stack" (submit)="$event.preventDefault(); off(opw.value, ocode.value)">
                      <p class="muted small m0">To turn it off, enter your password and a current code.</p>
                      <label class="field"><span>Password</span><input #opw type="password" name="opw" required autocomplete="current-password"></label>
                      <label class="field"><span>Code from your app (or a backup code)</span><input #ocode name="ocode" inputmode="numeric" autocomplete="one-time-code" maxlength="12"></label>
                      <button class="btn btn--ghost" type="submit" style="justify-self:start" [disabled]="busy()">Turn off 2-step verification</button>
                    </form>
                  } @else if (backup().length) {
                    <p class="m0"><strong>2-step verification is on.</strong> Save these backup codes somewhere safe (each one works once, if you lose your phone):</p>
                    <ul class="codes">@for (c of backup(); track c) { <li>{{ c }}</li> }</ul>
                    <button class="btn" type="button" style="justify-self:start" (click)="backup.set([])">I have saved them</button>
                  } @else if (setup(); as st) {
                    <p class="m0">1. Open an authenticator app (for example Google Authenticator or Microsoft Authenticator) and scan this code:</p>
                    <img class="qr" [src]="st.qr" alt="QR code to add Paniquill to your authenticator app" width="220" height="220">
                    <p class="muted small m0">Can't scan? Enter this key in the app instead: <code>{{ st.secret }}</code></p>
                    <form class="stack" (submit)="$event.preventDefault(); on(tcode.value)">
                      <label class="field"><span>2. Enter the 6-digit code the app shows</span><input #tcode name="tcode" required inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
                      <button class="btn" type="submit" style="justify-self:start" [disabled]="busy()">Turn on</button>
                    </form>
                  } @else {
                    <p class="m0">Protect this account with a code from your phone each time you log in. Strongly recommended for team accounts.</p>
                    <button class="btn" type="button" style="justify-self:start" (click)="start2fa()" [disabled]="busy()">Set up 2-step verification</button>
                  }
                </div>
              }
            }
            @case ('data') {
              <h2>My Data</h2>
              @if (err()) { <p class="error" role="alert">{{ err() }}</p> }
              <div class="card card--white stack">
                <h3>Download my data</h3>
                <p>Your journal entries, moods, meter results, chats, memory, orders and bookings are private to you. Download a full copy as a file.</p>
                <button class="btn" type="button" style="justify-self:start" (click)="download()" [disabled]="busy()">{{ busy() ? 'Preparing…' : 'Download my data' }}</button>
              </div>
              <div class="card card--white stack">
                <h3>Delete my account</h3>
                <p>This permanently deletes your account, journal entries, moods, chats, memory and bookings. Paid orders are kept for tax records, with your contact details removed. This cannot be undone.</p>
                @if (!deleting()) { <button class="btn btn--danger" type="button" style="justify-self:start" (click)="deleting.set(true)">Delete my account</button> }
                @else {
                  <form class="stack" (submit)="$event.preventDefault(); remove(em.value)">
                    <label class="field"><span>Type your email ({{ auth.user()?.email }}) to confirm</span><input #em name="confirm" type="email" required autocomplete="off"></label>
                    <div class="row"><button class="btn btn--danger" type="submit" [disabled]="busy()">{{ busy() ? 'Deleting…' : 'Yes, delete everything' }}</button><button class="btn btn--ghost" type="button" (click)="deleting.set(false)">Keep my account</button></div>
                  </form>
                }
              </div>
            }
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    .acct-sec { padding-block: clamp(32px, 4vw, 56px) clamp(40px, 4vw, 60px); }
    .acct { max-width: 1440px; padding-inline: clamp(20px, 8.3vw, 120px); }
    .acct h1 { margin: 0 0 22px; font-size: clamp(2rem, 2.5vw, 2.25rem); }
    .tabs { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 28px; }
    .tabs a, .tabs button { background: #f2ece8; border: 0; font: inherit; color: var(--navy); font-weight: 500; font-size: .85rem; padding: 0 18px; border-radius: 999px; min-height: 44px; display: inline-flex; align-items: center; text-decoration: none; cursor: pointer; }
    .tabs a.on { background: var(--sand); }
    .tabs a:hover:not(.on), .tabs button:hover { background: var(--rose); }
    .main { max-width: 1200px; }
    .main > h2 { display: none; }
    .main ::ng-deep .card--white, .main .card--white { background: var(--peach); border: 0; box-shadow: none; border-radius: 24px; }
    .codes { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; font-family: monospace; font-size: 1rem; }
    .codes li { background: #fff; border-radius: 8px; padding: 6px 10px; }
    .qr { background: #fff; border-radius: 12px; padding: 8px; }
    .between { justify-content: space-between; } .m0 { margin: 0; } h2 { margin: 0; font-size: 1.8rem; }
    @media (max-width: 860px) { .tabs { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; } .tabs a, .tabs button { flex: none; } }
  `],
})
export class AccountPage {
  readonly auth = inject(AuthService);
  readonly inv = inject(InvoiceService);
  private readonly router = inject(Router);
  readonly site = SITE; readonly rupees = rupees;
  readonly tab = inject(ActivatedRoute).snapshot.data['tab'] as string;
  readonly titles: Record<string, string> = { orders: 'My orders', sessions: 'My sessions', plan: 'My plan', profile: 'My profile', data: 'My data' };
  readonly orders = signal<Order[] | null>(null);
  constructor() {
    this.auth.ensureUser().subscribe();
    if (this.tab === 'orders') inject(HttpClient).get<Order[]>(`${SITE.apiBase}/orders/mine`).subscribe({ next: (o) => this.orders.set(o), error: () => this.orders.set([]) });
  }
  readonly note = signal(''); readonly err = signal(''); readonly busy = signal(false); readonly deleting = signal(false);
  readonly setup = signal<{ secret: string; qr: string } | null>(null); readonly backup = signal<string[]>([]);
  start2fa() {
    this.err.set(''); this.busy.set(true);
    this.http.post<{ secret: string; qr: string }>(`${SITE.apiBase}/auth/2fa/setup`, {}).subscribe({ next: (r) => { this.setup.set(r); this.busy.set(false); }, error: (e) => this.fail(e) });
  }
  on(code: string) {
    this.err.set(''); this.busy.set(true);
    this.http.post<{ backupCodes: string[] }>(`${SITE.apiBase}/auth/2fa/enable`, { code: code.trim() }).subscribe({
      next: (r) => { this.busy.set(false); this.setup.set(null); this.backup.set(r.backupCodes); this.auth.refresh().subscribe(); },
      error: (e) => this.fail(e),
    });
  }
  off(password: string, code: string) {
    this.err.set(''); this.busy.set(true);
    this.http.post(`${SITE.apiBase}/auth/2fa/disable`, { password, code: code.trim() || undefined }).subscribe({
      next: () => { this.busy.set(false); this.note.set('2-step verification is off.'); this.auth.refresh().subscribe(); },
      error: (e) => this.fail(e),
    });
  }
  private readonly http = inject(HttpClient);
  private fail(e: any) { const m = e.error?.message; this.err.set((Array.isArray(m) ? m.join(', ') : m) || 'Something went wrong. Please try again.'); this.busy.set(false); }
  saveName(name: string) {
    this.busy.set(true); this.err.set(''); this.note.set('');
    this.http.patch<any>(`${SITE.apiBase}/account/profile`, { name: name.trim() }).subscribe({ next: (u) => { this.auth.user.set(u); this.note.set('Your name was saved.'); this.busy.set(false); }, error: (e) => this.fail(e) });
  }
  savePw(current: string, next: string) {
    this.busy.set(true); this.err.set(''); this.note.set('');
    this.http.post(`${SITE.apiBase}/account/password`, { current, next }).subscribe({ next: () => { this.note.set('Your password was changed.'); this.busy.set(false); }, error: (e) => this.fail(e) });
  }
  download() {
    this.busy.set(true); this.err.set('');
    this.http.get(`${SITE.apiBase}/account/export`).subscribe({
      next: (d) => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
        const a = document.createElement('a'); a.href = url; a.download = 'paniquill-my-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); this.busy.set(false);
      },
      error: (e) => this.fail(e),
    });
  }
  remove(confirmEmail: string) {
    this.busy.set(true); this.err.set('');
    this.http.delete(`${SITE.apiBase}/account`, { body: { confirmEmail } }).subscribe({ next: () => { this.auth.logout(); this.router.navigateByUrl('/'); }, error: (e) => this.fail(e) });
  }
  logout() { this.auth.logout(); this.router.navigateByUrl('/'); }
}
