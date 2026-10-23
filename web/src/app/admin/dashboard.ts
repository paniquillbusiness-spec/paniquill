import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AdminApi } from './admin-api';
import { AuthService } from '../auth.service';
import { rupees } from '../site';

interface Stats {
  users: number; orders: number; messages: number; revenuePaise: number | null;
  ordersThisMonth: number; activePlans: number; trialUsers: number;
  last7: { day: string; orders: number }[];
  attention: { toShip: number; newMessages: number; lowStock: number };
  latest: { id: string; createdAt: string; customer: string; items: string; totalPaise: number | null; status: string }[];
}

/** Admin dashboard (Figma Redesign v2 "Admin / Dashboard" 3053:1231). Real counts only, never private content. */
@Component({
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="adm-head"><div><h2>Dashboard</h2><p class="muted sub">Overview of the shop and plans</p></div></div>
    @if (s(); as s) {
      <div class="stats">
        <div class="stat"><p>Orders this month</p><strong>{{ s.ordersThisMonth }}</strong></div>
        @if (s.revenuePaise !== null) { <div class="stat"><p>Revenue (all paid orders)</p><strong>{{ rupees(s.revenuePaise) }}</strong></div> }
        <div class="stat"><p>Active plans</p><strong>{{ s.activePlans }}</strong></div>
        <div class="stat"><p>Trial users</p><strong>{{ s.trialUsers }}</strong></div>
      </div>

      <div class="two">
        <div class="panel">
          <h3>Orders, last 7 days</h3>
          <div class="chart" role="img" [attr.aria-label]="chartLabel()">
            @for (d of s.last7; track d.day; let last = $last) {
              <div class="col"><span class="n">{{ d.orders || '' }}</span><span class="bar" [class.today]="last" [style.height.%]="barH(d.orders)"></span><small>{{ dayName(d.day) }}</small></div>
            }
          </div>
          <p class="muted tiny">Paid orders per day. Admin sees only counts, never journal or chat content.</p>
        </div>
        <div class="panel">
          <h3>Needs attention</h3>
          <ul class="att">
            @if (auth.can('orders')) { <li><a routerLink="orders">{{ s.attention.toShip }} order{{ s.attention.toShip === 1 ? '' : 's' }} to ship</a></li> }
            @if (auth.can('support')) { <li><a routerLink="messages">{{ s.attention.newMessages }} new contact message{{ s.attention.newMessages === 1 ? '' : 's' }}</a></li> }
            @if (auth.can('content')) { <li><a routerLink="products">{{ s.attention.lowStock }} low-stock product{{ s.attention.lowStock === 1 ? '' : 's' }}</a></li> }
          </ul>
        </div>
      </div>

      @if (auth.can('orders')) {
        <div class="panel">
          <div class="ph"><h3>Latest orders</h3><a routerLink="orders" class="btn btn--sm">View all</a></div>
          <div class="table-wrap">
            <table class="adm-table">
              <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                @for (o of s.latest; track o.id) {
                  <tr><td>#{{ o.id.slice(0, 8).toUpperCase() }}</td><td>{{ o.createdAt | date: 'd MMM' }}</td><td>{{ o.customer }}</td><td>{{ o.items }}</td><td>{{ o.totalPaise !== null ? rupees(o.totalPaise) : '' }}</td><td><span class="pill" [class]="'pill ' + o.status">{{ o.status }}</span></td></tr>
                } @empty { <tr><td colspan="6" class="muted">No orders yet.</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      }
    } @else { <p class="muted">Loading…</p> }
  `,
  styles: [`
    :host { display: grid; gap: 16px; }
    .sub { margin: 4px 0 0; font-size: .85rem; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; }
    .stat { background: #fff; border: 1px solid var(--rose); border-radius: 14px; padding: 16px 18px; }
    .stat p { margin: 0 0 6px; font-size: .8rem; color: var(--muted); } .stat strong { font-family: var(--font-head); font-size: 1.8rem; color: var(--navy); }
    .two { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); gap: 16px; }
    .panel { background: #fff; border: 1px solid var(--rose); border-radius: 14px; padding: 18px 20px; display: grid; gap: 12px; align-content: start; }
    .panel h3 { margin: 0; font-size: 1.15rem; }
    .ph { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .chart { display: flex; align-items: flex-end; gap: 14px; height: 140px; }
    .col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
    .bar { width: 100%; max-width: 38px; background: var(--rose); border-radius: 8px; min-height: 6px; } .bar.today { background: var(--navy); }
    .n { font-size: .75rem; color: var(--navy); } .col small { font-size: .72rem; color: var(--muted); }
    .tiny { margin: 0; font-size: .75rem; }
    .att { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .att a { display: flex; align-items: center; min-height: 44px; padding: 0 14px; background: var(--peach); border-radius: 10px; text-decoration: none; font-size: .9rem; }
    .att a:hover { background: var(--rose); }
    .pill { border-radius: 999px; padding: 2px 10px; font-size: .75rem; background: #eee; text-transform: capitalize; }
    .pill.paid { background: #dcefe2; } .pill.shipped { background: #dde7f5; } .pill.delivered { background: #d8d5b0; } .pill.pending { background: #f6e3cf; } .pill.cancelled { background: #f6d7d2; }
    @media (max-width: 900px) { .two { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class DashboardAdmin {
  private readonly api = inject(AdminApi);
  readonly auth = inject(AuthService);
  readonly s = signal<Stats | null>(null);
  readonly rupees = rupees;
  private readonly max = computed(() => Math.max(1, ...(this.s()?.last7 ?? []).map((d) => d.orders)));
  constructor() { this.api.get<Stats>('stats').subscribe({ next: (r) => this.s.set(r), error: (e) => this.api.fail(e) }); }
  barH(n: number) { return Math.max(4, (n / this.max()) * 100); }
  dayName(d: string) { return new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short' }); }
  chartLabel() { return 'Paid orders, last 7 days: ' + (this.s()?.last7 ?? []).map((d) => `${this.dayName(d.day)} ${d.orders}`).join(', '); }
}
