import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { rupees } from '../site';

@Component({
  standalone: true,
  template: `
    <div class="adm-head"><h2>Users &amp; plans</h2></div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Hub access</th><th>Give free days</th></tr></thead>
        <tbody>
        @for (u of users(); track u.id) {
          <tr>
            <td>{{ u.name }}</td><td>{{ u.email }}</td><td>{{ u.role }}</td>
            <td><span class="adm-pill" [class.adm-pill--warn]="u.access.status === 'expired'">{{ u.access.status }}</span>
              @if (u.access.hasHubAccess) { · {{ u.access.daysLeft }} days left }</td>
            <td><div class="row"><label class="sr-only" [for]="'d' + u.id">Days to add for {{ u.name }}</label>
              <input [id]="'d' + u.id" #d type="number" min="1" max="3650" value="30" style="width:90px">
              <button type="button" class="btn btn--sm" (click)="grant(u.id, +d.value)">Add days</button></div></td>
          </tr>
        } @empty { <tr><td colspan="5" class="muted">No users yet.</td></tr> }
        </tbody>
      </table>
    </div>

    <div class="adm-head" style="margin-top:40px"><h2>Hub plans</h2></div>
    <p class="muted">Plan names, prices and lengths are your decision. Nothing is sold until you add a plan here.</p>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Name</th><th>Length</th><th>Price</th><th>Shown on site</th><th></th></tr></thead>
        <tbody>
        @for (p of plans(); track p.id) {
          <tr><td>{{ p.name }}<br><span class="muted">{{ p.description }}</span></td><td>{{ p.periodDays }} days</td><td>{{ rupees(p.pricePaise) }}</td>
            <td>{{ p.active ? 'Yes' : 'Hidden' }}</td>
            <td><button type="button" class="btn btn--sm btn--ghost" (click)="toggle(p)">{{ p.active ? 'Hide' : 'Show' }}</button></td></tr>
        } @empty { <tr><td colspan="5" class="muted">No plans yet.</td></tr> }
        </tbody>
      </table>
    </div>
    <form class="adm-form card card--white" style="margin-top:16px" (submit)="$event.preventDefault(); addPlan(n.value, ds.value, pr.value, dsc.value); f.reset()" #f>
      <h3>Add a plan</h3>
      <div class="two">
        <label class="field"><span>Name</span><input #n required minlength="2" maxlength="60"></label>
        <label class="field"><span>Length in days</span><input #ds type="number" min="1" max="3650" required></label>
        <label class="field"><span>Price in rupees</span><input #pr type="number" min="1" step="1" required></label>
        <label class="field"><span>Short description</span><input #dsc maxlength="300"></label>
      </div>
      <button class="btn" type="submit">Add plan</button>
    </form>
  `,
})
export class UsersAdmin {
  private readonly api = inject(AdminApi);
  readonly users = signal<any[]>([]);
  readonly plans = signal<any[]>([]);
  readonly rupees = rupees;
  constructor() { this.load(); }
  load() {
    this.api.get<any[]>('users').subscribe({ next: (r) => this.users.set(r), error: (e) => this.api.fail(e) });
    this.api.get<any[]>('plans').subscribe({ next: (r) => this.plans.set(r), error: (e) => this.api.fail(e) });
  }
  grant(id: string, days: number) {
    if (!(days >= 1)) return;
    this.api.post(`users/${id}/grant-days`, { days }).subscribe({ next: () => { this.api.ok(`Added ${days} days.`); this.load(); }, error: (e) => this.api.fail(e) });
  }
  toggle(p: any) { this.api.patch(`plans/${p.id}`, { active: !p.active }).subscribe({ next: () => { this.api.ok('Plan updated.'); this.load(); }, error: (e) => this.api.fail(e) }); }
  addPlan(name: string, periodDays: string, rupeesVal: string, description: string) {
    this.api.post('plans', { name: name.trim(), periodDays: +periodDays, pricePaise: Math.round(+rupeesVal * 100), description: description.trim() }).subscribe({
      next: () => { this.api.ok('Plan added.'); this.load(); }, error: (e) => this.api.fail(e),
    });
  }
}
