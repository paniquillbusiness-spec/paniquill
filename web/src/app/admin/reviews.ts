import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AdminApi } from './admin-api';
import { SITE } from '../site';

interface Row { id: string; productId: string; rating: number; text: string; name: string; status: string; createdAt: string }

/** Approve or reject customer reviews. Only verified buyers (delivered orders) can write them; nothing shows publicly until approved. */
@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head"><h2>Reviews</h2></div>
    <p class="muted">Only customers whose order was delivered can write a review, one per product. Nothing appears on the site until you approve it.</p>
    <div class="row tabs" role="group" aria-label="Filter reviews">
      @for (s of filters; track s.key) { <button type="button" class="chip" [class.active]="status() === s.key" (click)="load(s.key)">{{ s.label }}</button> }
    </div>
    <div class="list">
      @for (r of rows(); track r.id) {
        <article class="card card--white stack">
          <p class="m0"><span class="stars" [attr.aria-label]="r.rating + ' out of 5'">{{ '★'.repeat(r.rating) }}{{ '☆'.repeat(5 - r.rating) }}</span> · <strong>{{ productName(r.productId) }}</strong> · {{ r.name }} · <span class="muted">{{ r.createdAt | date: 'mediumDate' }}</span></p>
          <p class="m0">“{{ r.text }}”</p>
          <div class="row">
            @if (r.status !== 'approved') { <button type="button" class="btn btn--sm" (click)="set(r, 'approved')">Approve</button> }
            @if (r.status !== 'rejected') { <button type="button" class="btn btn--sm btn--ghost" (click)="set(r, 'rejected')">Reject</button> }
            @if (confirmId() === r.id) { <button type="button" class="btn btn--sm btn--danger" (click)="remove(r)">Yes, delete</button> <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set('')">Keep</button> }
            @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set(r.id)">Delete</button> }
          </div>
        </article>
      } @empty { <p class="muted">{{ loaded() ? 'Nothing here.' : 'Loading…' }}</p> }
    </div>
  `,
  styles: [`.tabs { margin-bottom: 16px; } .list { display: grid; gap: 14px; } .m0 { margin: 0; } .stars { color: #e4954a; letter-spacing: 1px; }`],
})
export class ReviewsAdmin {
  private readonly api = inject(AdminApi);
  readonly filters = [{ key: 'pending', label: 'Waiting' }, { key: 'approved', label: 'Approved' }, { key: 'rejected', label: 'Rejected' }];
  readonly rows = signal<Row[]>([]); readonly status = signal('pending'); readonly loaded = signal(false); readonly confirmId = signal('');
  private names = new Map<string, string>();
  constructor() {
    inject(HttpClient).get<{ id: string; name: string }[]>(`${SITE.apiBase}/products`).subscribe((ps) => { ps.forEach((p) => this.names.set(p.id, p.name)); this.rows.set([...this.rows()]); });
    this.load('pending');
  }
  productName(id: string) { return this.names.get(id) ?? 'Product'; }
  load(s: string) { this.status.set(s); this.loaded.set(false); this.api.get<Row[]>(`reviews?status=${s}`).subscribe({ next: (r) => { this.rows.set(r); this.loaded.set(true); }, error: (e) => this.api.fail(e) }); }
  set(r: Row, status: string) { this.api.patch(`reviews/${r.id}`, { status }).subscribe({ next: () => { this.api.ok(status === 'approved' ? 'Approved. It now shows on the product page.' : 'Rejected. It will not be shown.'); this.load(this.status()); }, error: (e) => this.api.fail(e) }); }
  remove(r: Row) { this.api.del(`reviews/${r.id}`).subscribe({ next: () => { this.confirmId.set(''); this.api.ok('Review deleted.'); this.load(this.status()); }, error: (e) => this.api.fail(e) }); }
}
