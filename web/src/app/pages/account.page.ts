import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../auth.service';
import { MySessions } from '../booking/my-sessions.component';
import { InvoiceService } from '../invoice.service';
import { Order } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, MySessions],
  template: `
    <section class="section section--peach head">
      <div class="container"><h1>My account</h1><p class="muted">{{ auth.user()?.name }} · {{ auth.user()?.email }}</p></div>
    </section>
    <section class="section">
      <div class="container acct">
        <nav class="side" aria-label="Account">
          <a routerLink="/account/orders" routerLinkActive="on">My Orders</a>
          <a routerLink="/account/sessions" routerLinkActive="on">My Sessions</a>
          <a routerLink="/account/plan" routerLinkActive="on">My Plan</a>
          <a routerLink="/account/profile" routerLinkActive="on">My Profile</a>
          <a routerLink="/account/data" routerLinkActive="on">My Data</a>
          <button type="button" class="link-btn" (click)="logout()">Log out</button>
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
                    <div class="row between"><strong>Order {{ o.id.slice(0, 8) }}</strong><span class="tag">{{ o.status }}</span></div>
                    <p class="muted small">{{ o.createdAt.slice(0, 10) }}</p>
                    @for (i of o.items; track i.productId) { <p class="m0">{{ i.qty }} × {{ i.name }}</p> }
                    @if (o.trackingId) { <p class="small m0">Courier: {{ o.carrier || 'see tracking' }} · Tracking number: <strong>{{ o.trackingId }}</strong></p> }
                    <p class="price m0">{{ rupees(o.totalPaise) }}</p>
                    @if (o.status === 'paid' || o.status === 'shipped') {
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
    .acct { display: grid; grid-template-columns: 220px 1fr; gap: clamp(20px, 4vw, 56px); align-items: start; }
    .side { display: grid; gap: 6px; } .side a, .side button { padding: 10px 16px; border-radius: 999px; text-decoration: none; min-height: 44px; display: flex; align-items: center; text-align: left; }
    .side a.on { background: var(--navy); color: #fff; } .side a:hover:not(.on) { background: var(--peach); }
    .between { justify-content: space-between; } .m0 { margin: 0; } h2 { margin: 0; font-size: 1.8rem; } .head h1, .head p { margin: 0; }
    @media (max-width: 860px) { .acct { grid-template-columns: 1fr; } .side { grid-auto-flow: column; overflow-x: auto; grid-auto-columns: max-content; } }
  `],
})
export class AccountPage {
  readonly auth = inject(AuthService);
  readonly inv = inject(InvoiceService);
  private readonly router = inject(Router);
  readonly site = SITE; readonly rupees = rupees;
  readonly tab = inject(ActivatedRoute).snapshot.data['tab'] as string;
  readonly orders = signal<Order[] | null>(null);
  constructor() {
    this.auth.ensureUser().subscribe();
    if (this.tab === 'orders') inject(HttpClient).get<Order[]>(`${SITE.apiBase}/orders/mine`).subscribe({ next: (o) => this.orders.set(o), error: () => this.orders.set([]) });
  }
  readonly note = signal(''); readonly err = signal(''); readonly busy = signal(false); readonly deleting = signal(false);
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
