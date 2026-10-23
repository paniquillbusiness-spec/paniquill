import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AdminApi } from './admin-api';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head">
      <h2>Newsletter</h2>
      <button type="button" class="btn btn--sm" [disabled]="!data() || data().confirmed === 0" (click)="download()">Download confirmed list (CSV)</button>
    </div>
    @if (data(); as d) {
      <p><strong>{{ d.confirmed }}</strong> confirmed · {{ d.pending }} waiting to confirm · {{ d.unsubscribed }} unsubscribed</p>
      <p class="muted">The download contains only people who clicked the confirmation link. Unsubscribed and unconfirmed addresses are never included. Only email people who confirmed, and include the unsubscribe link in every email.</p>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>Email</th><th>Status</th><th>Signed up</th></tr></thead>
          <tbody>
            @for (r of d.recent; track r.id) { <tr><td>{{ r.email }}</td><td>{{ r.status }}</td><td>{{ r.createdAt | date: 'mediumDate' }}</td></tr> }
            @empty { <tr><td colspan="3" class="muted">No subscribers yet.</td></tr> }
          </tbody>
        </table>
      </div>
    } @else { <p class="muted">Loading…</p> }
  `,
})
export class NewsletterAdmin {
  private readonly api = inject(AdminApi);
  private readonly http = inject(HttpClient);
  readonly data = signal<any>(null);
  constructor() { this.api.get<any>('newsletter').subscribe({ next: (r) => this.data.set(r), error: (e) => this.api.fail(e) }); }
  download() {
    this.http.get(`${SITE.apiBase}/admin/newsletter/export.csv`, { responseType: 'blob' }).subscribe({
      next: (b) => {
        const url = URL.createObjectURL(b);
        const a = document.createElement('a'); a.href = url; a.download = 'paniquill-subscribers.csv'; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (e) => this.api.fail(e),
    });
  }
}
