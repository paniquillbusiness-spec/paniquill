import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApi } from './admin-api';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <section class="section">
      <div class="container">
        <div class="top"><h1>Admin</h1><a routerLink="/" class="btn btn--sm btn--ghost">← Back to site</a></div>
        <nav class="adm-nav" aria-label="Admin sections">
          @for (t of tabs; track t.path) {
            <a [routerLink]="t.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: t.path === '' }">{{ t.label }}</a>
          }
        </nav>
        <p class="muted small">Private journal entries, moods and chats are never shown here.</p>
        @if (api.msg(); as m) {
          <p role="status" [class.error]="!m.ok" [class.notice]="m.ok">{{ m.text }}</p>
        }
        <router-outlet />
      </div>
    </section>
  `,
  styles: [`.small { font-size: .85rem; } .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; } .top h1 { margin: 0; }`],
})
export class AdminPage {
  readonly api = inject(AdminApi);
  readonly tabs = [
    { path: '', label: 'Dashboard' }, { path: 'orders', label: 'Orders' }, { path: 'products', label: 'Products' },
    { path: 'users', label: 'Users & plans' }, { path: 'blog', label: 'Blog' }, { path: 'therapists', label: 'Therapists' },
    { path: 'bookings', label: 'Bookings' }, { path: 'messages', label: 'Messages' }, { path: 'newsletter', label: 'Newsletter' }, { path: 'settings', label: 'Settings' },
  ];
}
