import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi } from './admin-api';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head"><h2>Messages</h2></div>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Date</th><th>Topic</th><th>From</th><th>Message</th><th>Done?</th></tr></thead>
        <tbody>
        @for (m of items(); track m.id) {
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
  `,
})
export class MessagesAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  constructor() { this.api.get<any[]>('messages').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  toggle(m: any) {
    this.api.patch<any>(`messages/${m.id}`, { handled: !m.handled }).subscribe({
      next: (r) => this.items.update((l) => l.map((x) => (x.id === m.id ? r : x))), error: (e) => this.api.fail(e),
    });
  }
}
