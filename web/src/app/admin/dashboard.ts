import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { rupees } from '../site';

@Component({
  standalone: true,
  template: `
    <div class="adm-head"><h2>Dashboard</h2></div>
    @if (s(); as s) {
      <div class="grid grid--4">
        <div class="card card--white"><p class="muted">Members</p><h2>{{ s.users }}</h2></div>
        <div class="card card--white"><p class="muted">Orders</p><h2>{{ s.orders }}</h2></div>
        <div class="card card--white"><p class="muted">Revenue (paid and shipped)</p><h2>{{ rupees(s.revenuePaise) }}</h2></div>
        <div class="card card--white"><p class="muted">Messages</p><h2>{{ s.messages }}</h2></div>
      </div>
    } @else { <p class="muted">Loading…</p> }
  `,
})
export class DashboardAdmin {
  private readonly api = inject(AdminApi);
  readonly s = signal<{ users: number; orders: number; revenuePaise: number; messages: number } | null>(null);
  readonly rupees = rupees;
  constructor() { this.api.get<any>('stats').subscribe({ next: (r) => this.s.set(r), error: (e) => this.api.fail(e) }); }
}
