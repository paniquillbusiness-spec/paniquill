import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import { PayService } from '../pay.service';
import { SITE, rupees } from '../site';

interface Plan { id: string; name: string; description: string; periodDays: number; pricePaise: number }

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container stack stack--lg">
        <div class="stack">
          <h1>{{ expired() ? 'Your free week has ended' : 'Keep your calm going' }}</h1>
          <p class="lead">Choose a plan to keep using the Journal Hub tools. Your journal and check-ins are kept safe either way.</p>
        </div>
        @if (loading()) { <p class="muted">Loading plans…</p> }
        @else if (!plans().length) {
          <div class="card card--white stack"><h3>Plans are being set up</h3><p>We are finalising our plans and prices. Please check back soon, or write to us and we will let you know.</p><a routerLink="/contact" class="btn" style="justify-self:start">Contact us</a></div>
        } @else {
          <div class="grid grid--3">
            @for (p of plans(); track p.id) {
              <article class="card card--white stack">
                <h3 class="m0">{{ p.name }}</h3>
                <p class="price m0">{{ rupees(p.pricePaise) }}<small class="muted"> / {{ label(p.periodDays) }}</small></p>
                @if (p.description) { <p class="m0 muted">{{ p.description }}</p> }
                <button class="btn" type="button" (click)="buy(p)" [disabled]="busy()">Choose {{ p.name }}</button>
              </article>
            }
          </div>
        }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (done()) { <p class="success" role="status">Thank you! Your plan is active. <a routerLink="/hub">Go to the Journal Hub</a></p> }
      </div>
    </section>
  `,
  styles: [`.m0 { margin: 0; } small { font-size: .8rem; font-weight: 400; }`],
})
export class UpgradePage {
  private readonly http = inject(HttpClient);
  private readonly pay = inject(PayService);
  private readonly auth = inject(AuthService);
  readonly rupees = rupees;
  readonly plans = signal<Plan[]>([]); readonly loading = signal(true); readonly busy = signal(false); readonly error = signal(''); readonly done = signal(false);
  expired() { return this.auth.user()?.access.status === 'expired'; }
  constructor() {
    this.auth.ensureUser().subscribe();
    this.http.get<Plan[]>(`${SITE.apiBase}/plans`).subscribe({ next: (p) => { this.plans.set(p); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
  label(days: number) { return days === 30 ? 'month' : days === 365 ? 'year' : `${days} days`; }
  async buy(p: Plan) {
    this.busy.set(true); this.error.set('');
    try {
      const u = this.auth.user();
      const r = await this.pay.payPlan(p.id, { name: u?.name ?? '', email: u?.email ?? '', phone: '' });
      if (r === 'paid') { this.done.set(true); this.auth.user.set(null); this.auth.ensureUser().subscribe(); }
      else if (r === 'failed') this.error.set('Payment failed. Please try again.');
    } catch (e) { this.error.set((e as Error).message); }
    this.busy.set(false);
  }
}
