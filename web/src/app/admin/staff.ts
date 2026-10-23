import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminApi } from './admin-api';

interface StaffRow { id: string; email: string; name: string; role: 'admin' | 'staff'; staffRole: string | null; twoFactor: boolean; createdAt: string }

export const STAFF_ROLE_INFO: Record<string, { label: string; text: string }> = {
  full: { label: 'Full access', text: 'Everything in Admin except managing staff and the activity log.' },
  orders: { label: 'Orders', text: 'Orders, shipping, tracking and refunds.' },
  content: { label: 'Content', text: 'Products, blog, therapist profiles, Hub prompts, reviews, careers.' },
  support: { label: 'Support', text: 'Messages, job applications, newsletter list, therapy bookings.' },
};

/** Owner only: add, change and remove team members. The server enforces the same rules. */
@Component({
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="adm-head"><h2>Staff</h2></div>
    <p class="muted">Only you (the owner) can see this page. Each staff member gets one role. Everything they change is recorded in the Activity log.</p>
    <ul class="roles">@for (r of roleKeys; track r) { <li><strong>{{ info[r].label }}</strong>: {{ info[r].text }}</li> }</ul>

    <form class="card card--white stack add" (ngSubmit)="add()" #f="ngForm">
      <h3>Add a team member</h3>
      <p class="muted small">If they already have a Paniquill account, use that email. Otherwise add their name too and they get an email to set a password.</p>
      <div class="adm-form"><div class="two">
        <label class="field"><span>Email</span><input name="email" type="email" required autocomplete="off" [(ngModel)]="email"></label>
        <label class="field"><span>Name (only for new accounts)</span><input name="name" maxlength="80" autocomplete="off" [(ngModel)]="name"></label>
      </div></div>
      <label class="field"><span>Role</span><select name="role" [(ngModel)]="role">@for (r of roleKeys; track r) { <option [value]="r">{{ info[r].label }}</option> }</select></label>
      <button class="btn" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">Add to team</button>
    </form>

    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>2-step</th><th>Added</th><th><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          @for (s of rows(); track s.id) {
            <tr>
              <td>{{ s.name }}</td><td>{{ s.email }}</td>
              <td>@if (s.role === 'admin') { <strong>Owner</strong> } @else {
                <label class="sr-only" [for]="'r-' + s.id">Role for {{ s.name }}</label>
                <select [id]="'r-' + s.id" [ngModel]="s.staffRole" (ngModelChange)="change(s, $event)">@for (r of roleKeys; track r) { <option [value]="r">{{ info[r].label }}</option> }</select> }</td>
              <td>{{ s.twoFactor ? 'On' : 'Off' }}</td>
              <td>{{ s.createdAt | date: 'mediumDate' }}</td>
              <td>@if (s.role === 'staff') {
                @if (confirmId() === s.id) { <button type="button" class="btn btn--sm btn--danger" (click)="remove(s)">Yes, remove</button> <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set('')">Keep</button> }
                @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set(s.id)">Remove</button> } }</td>
            </tr>
          } @empty { <tr><td colspan="6" class="muted">Loading…</td></tr> }
        </tbody>
      </table>
    </div>
  `,
  styles: [`.roles { margin: 0 0 18px; padding-left: 20px; display: grid; gap: 4px; font-size: .9rem; } .add { max-width: 720px; margin-bottom: 24px; } .add h3 { margin: 0; } .small { font-size: .85rem; margin: 0; }`],
})
export class StaffAdmin {
  private readonly api = inject(AdminApi);
  readonly info = STAFF_ROLE_INFO; readonly roleKeys = Object.keys(STAFF_ROLE_INFO);
  readonly rows = signal<StaffRow[]>([]); readonly busy = signal(false); readonly confirmId = signal('');
  email = ''; name = ''; role = 'orders';
  constructor() { this.load(); }
  load() { this.api.get<StaffRow[]>('staff').subscribe({ next: (r) => this.rows.set(r), error: (e) => this.api.fail(e) }); }
  add() {
    this.busy.set(true);
    this.api.post<{ invited: boolean }>('staff', { email: this.email.trim(), name: this.name.trim() || undefined, staffRole: this.role }).subscribe({
      next: (r) => { this.busy.set(false); this.api.ok(r.invited ? 'Added. They have been emailed a link to set their password.' : 'Added to the team.'); this.email = ''; this.name = ''; this.load(); },
      error: (e) => { this.busy.set(false); this.api.fail(e); },
    });
  }
  change(s: StaffRow, role: string) { this.api.patch(`staff/${s.id}`, { staffRole: role }).subscribe({ next: () => { this.api.ok(`${s.name} is now ${this.info[role].label}.`); this.load(); }, error: (e) => this.api.fail(e) }); }
  remove(s: StaffRow) { this.api.del(`staff/${s.id}`).subscribe({ next: () => { this.confirmId.set(''); this.api.ok(`${s.name} no longer has admin access.`); this.load(); }, error: (e) => this.api.fail(e) }); }
}
