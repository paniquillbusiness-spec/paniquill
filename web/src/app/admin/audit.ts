import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi } from './admin-api';

interface Entry { id: string; at: string; actorEmail: string; actorRole: string; method: string; path: string; status: number }

/** Owner only: every change made in Admin (who, when, which screen). Contents of changes are not stored. */
@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="adm-head"><h2>Activity log</h2></div>
    <p class="muted">A record of every change made in Admin by you or your staff: who, when and what kind of change. Page views are not recorded.</p>
    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>When</th><th>Who</th><th>What</th><th>Result</th></tr></thead>
        <tbody>
          @for (e of items(); track e.id) {
            <tr><td>{{ e.at | date: 'medium' }}</td><td>{{ e.actorEmail }}<br><span class="muted small">{{ e.actorRole }}</span></td><td>{{ describe(e) }}</td><td>{{ e.status < 400 ? 'Done' : 'Refused (' + e.status + ')' }}</td></tr>
          } @empty { <tr><td colspan="4" class="muted">{{ loaded() ? 'No changes recorded yet.' : 'Loading…' }}</td></tr> }
        </tbody>
      </table>
    </div>
    @if (pages() > 1) {
      <div class="row pager"><button type="button" class="btn btn--sm btn--ghost" [disabled]="page() <= 1" (click)="go(page() - 1)">Newer</button><span>Page {{ page() }} of {{ pages() }}</span><button type="button" class="btn btn--sm btn--ghost" [disabled]="page() >= pages()" (click)="go(page() + 1)">Older</button></div>
    }
  `,
  styles: [`.small { font-size: .8rem; } .pager { align-items: center; margin-top: 14px; }`],
})
export class AuditAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<Entry[]>([]); readonly page = signal(1); readonly pages = signal(1); readonly loaded = signal(false);
  constructor() { this.go(1); }
  go(p: number) { this.api.get<{ items: Entry[]; page: number; pages: number }>(`audit?page=${p}`).subscribe({ next: (r) => { this.items.set(r.items); this.page.set(r.page); this.pages.set(r.pages); this.loaded.set(true); }, error: (e) => this.api.fail(e) }); }
  /** Turns "PATCH /api/admin/orders/…/status" into "Changed an order's status". */
  describe(e: Entry) {
    const p = e.path.replace(/^\/api\//, '').replace(/[0-9a-f-]{36}/g, '…');
    const verb = e.method === 'POST' ? 'Added / ran' : e.method === 'DELETE' ? 'Deleted' : 'Changed';
    const areas: [RegExp, string][] = [
      [/orders\/…\/refund/, 'an order refund'], [/orders/, 'an order'], [/products|^admin\/upload|^uploads/, 'a product or photo'], [/blog/, 'a blog post'],
      [/therapists/, 'a therapist'], [/bookings/, 'a booking'], [/messages/, 'a message'], [/staff/, 'a staff member'], [/plans/, 'a plan'],
      [/users/, 'a user'], [/coupons|discount/, 'a discount code'], [/settings/, 'settings'], [/reviews/, 'a review'], [/prompts/, 'Hub prompts'], [/careers|roles|applications/, 'careers'],
    ];
    const what = areas.find(([r]) => r.test(p))?.[1] ?? p;
    return `${verb} ${what}`;
  }
}
