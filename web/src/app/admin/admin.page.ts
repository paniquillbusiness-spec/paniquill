import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../auth.service';
import { STAFF_ROLE_INFO } from './staff';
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
          @for (t of tabs(); track t.path) {
            <a [routerLink]="t.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: t.path === '' }">{{ t.label }}</a>
          }
        </nav>
        <p class="muted small">Private journal entries, moods and chats are never shown here. @if (auth.user()?.role === 'staff') { You are signed in as staff ({{ roleLabel() }}). } @if (!auth.user()?.twoFactor) { <a routerLink="/account/profile">Turn on 2-step verification</a> to protect this account. }</p>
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
  readonly auth = inject(AuthService);
  private readonly all = [
    { path: '', label: 'Dashboard', area: 'any' }, { path: 'orders', label: 'Orders', area: 'orders' }, { path: 'products', label: 'Products', area: 'content' },
    { path: 'users', label: 'Users & plans', area: 'full' }, { path: 'blog', label: 'Blog', area: 'content' }, { path: 'reviews', label: 'Reviews', area: 'content' }, { path: 'careers', label: 'Careers', area: 'content' }, { path: 'hub-prompts', label: 'Hub prompts', area: 'content' }, { path: 'therapists', label: 'Therapists', area: 'content' },
    { path: 'bookings', label: 'Bookings', area: 'support' }, { path: 'messages', label: 'Messages', area: 'support' }, { path: 'newsletter', label: 'Newsletter', area: 'support' },
    { path: 'settings', label: 'Settings', area: 'full' }, { path: 'staff', label: 'Staff', area: 'owner' }, { path: 'activity', label: 'Activity log', area: 'owner' },
  ] as const;
  /** Staff only see the sections their role allows (the server enforces the same rule). */
  readonly tabs = computed(() => this.all.filter((t) => this.auth.can(t.area)));
  readonly roleLabel = computed(() => STAFF_ROLE_INFO[this.auth.user()?.staffRole ?? '']?.label ?? '');
}
