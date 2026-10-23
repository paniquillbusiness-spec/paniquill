import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi } from './admin-api';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head"><div><h2>Messages</h2><p class="muted sub">Messages from the 4 contact paths</p></div></div>
    <div class="row filters" role="group" aria-label="Filter messages">
      @for (f of topics; track f) { <button type="button" class="chip" [class.active]="topic() === f" (click)="topic.set(f)">{{ f === 'all' ? 'All' : f }} ({{ countTopic(f) }})</button> }
    </div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Date</th><th>Topic</th><th>From</th><th>Message</th><th>Done?</th></tr></thead>
        <tbody>
        @for (m of shownItems(); track m.id) {
          <tr>
            <td>{{ m.createdAt | date: 'medium' }}</td><td>{{ m.topic }}</td>
            <td>{{ m.name }}<br><a [href]="'mailto:' + m.email">{{ m.email }}</a>@if (m.phone) { <br>{{ m.phone }} }</td>
            <td style="white-space:pre-wrap;min-width:240px">{{ m.message }}</td>
            <td><button type="button" class="btn btn--sm" [class.btn--ghost]="!m.handled" (click)="toggle(m)">{{ m.handled ? 'Handled' : 'Mark handled' }}</button></td>
          </tr>
        } @empty { <tr><td colspan="5" class="muted">No messages yet.</td></tr> }
        </tbody>
      </table>
    </div>

    <div class="adm-head apps-h"><h2>Job applications</h2></div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Date</th><th>Role</th><th>From</th><th>Note</th><th>Done?</th><th><span class="sr-only">Delete</span></th></tr></thead>
        <tbody>
        @for (a of apps(); track a.id) {
          <tr>
            <td>{{ a.createdAt | date: 'medium' }}</td><td>{{ a.roleTitle }}</td>
            <td>{{ a.name }}<br><a [href]="'mailto:' + a.email">{{ a.email }}</a>@if (a.link) { <br><a [href]="a.link" target="_blank" rel="noopener noreferrer">Resume / portfolio</a> }</td>
            <td style="white-space:pre-wrap;min-width:240px">{{ a.note }}</td>
            <td><button type="button" class="btn btn--sm" [class.btn--ghost]="!a.handled" (click)="toggleApp(a)">{{ a.handled ? 'Handled' : 'Mark handled' }}</button></td>
            <td>@if (confirmId() === a.id) { <button type="button" class="btn btn--sm btn--danger" (click)="delApp(a)">Yes, delete</button> } @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set(a.id)">Delete</button> }</td>
          </tr>
        } @empty { <tr><td colspan="6" class="muted">No applications yet.</td></tr> }
        </tbody>
      </table>
    </div>
  `,
  styles: [`.apps-h { margin-top: 36px; } .sub { margin: 4px 0 0; font-size: .85rem; } .filters { margin-bottom: 14px; } .filters .chip { text-transform: capitalize; }`],
})
export class MessagesAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  readonly topics = ['all', 'general', 'therapy', 'orders', 'collaboration'];
  readonly topic = signal('all');
  readonly shownItems = computed(() => this.items().filter((m) => this.topic() === 'all' || m.topic === this.topic()));
  countTopic(t: string) { return t === 'all' ? this.items().length : this.items().filter((m) => m.topic === t).length; }
  readonly apps = signal<any[]>([]); readonly confirmId = signal('');
  constructor() {
    this.api.get<any[]>('messages').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) });
    this.api.get<any[]>('careers/applications').subscribe({ next: (r) => this.apps.set(r), error: () => this.apps.set([]) });
  }
  toggleApp(a: any) { this.api.patch(`careers/applications/${a.id}`, { handled: !a.handled }).subscribe({ next: () => this.apps.update((l) => l.map((x) => (x.id === a.id ? { ...x, handled: !a.handled } : x))), error: (e) => this.api.fail(e) }); }
  delApp(a: any) { this.api.del(`careers/applications/${a.id}`).subscribe({ next: () => { this.confirmId.set(''); this.apps.update((l) => l.filter((x) => x.id !== a.id)); this.api.ok('Application deleted.'); }, error: (e) => this.api.fail(e) }); }
  toggle(m: any) {
    this.api.patch<any>(`messages/${m.id}`, { handled: !m.handled }).subscribe({
      next: (r) => this.items.update((l) => l.map((x) => (x.id === m.id ? r : x))), error: (e) => this.api.fail(e),
    });
  }
}
