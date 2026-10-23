import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../auth.service';
import { STAFF_ROLE_INFO } from './staff';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApi } from './admin-api';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="portal">
      <aside class="side">
        <div class="brand"><strong>PANIQUILL</strong><span>{{ auth.user()?.role === 'staff' ? 'Admin · ' + roleLabel() : 'Admin' }}</span></div>
        <nav aria-label="Admin sections">
          @for (t of tabs(); track t.path) {
            <a [routerLink]="t.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: t.path === '' }">{{ t.label }}</a>
          }
        </nav>
        <div class="foot"><a routerLink="/">← Back to site</a><button type="button" (click)="logout()">Log out</button></div>
      </aside>
      <div class="main">
        <header class="top">
          <p class="note">Private journal entries, moods and chats are never shown here.@if (!auth.user()?.twoFactor) { <a routerLink="/account/profile">Turn on 2-step verification</a> }</p>
          <span class="who"><span class="av" aria-hidden="true">{{ initial() }}</span>{{ auth.user()?.email }}</span>
        </header>
        @if (api.msg(); as m) { <p role="status" class="msg" [class.error]="!m.ok" [class.notice]="m.ok">{{ m.text }}</p> }
        <router-outlet />
      </div>
    </div>
  `,
  styles: [`
    .portal { display: grid; grid-template-columns: 232px minmax(0, 1fr); min-height: 100vh; background: #fbf7f4; }
    .side { background: var(--navy); color: #fff; padding: 24px 16px; display: flex; flex-direction: column; gap: 24px; position: sticky; top: 0; height: 100vh; overflow-y: auto; }
    .brand { display: grid; gap: 4px; padding: 0 8px; } .brand strong { font-family: var(--font-head); font-size: 1.3rem; letter-spacing: .02em; } .brand span { font-size: .85rem; opacity: .85; }
    nav { display: grid; gap: 4px; }
    nav a, .foot a, .foot button { display: flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 10px; color: #fff; text-decoration: none; background: none; border: 0; font: inherit; font-size: .95rem; cursor: pointer; text-align: left; }
    nav a:hover, .foot a:hover, .foot button:hover { background: rgba(255,255,255,.12); } nav a.on { background: rgba(255,255,255,.2); }
    a:focus-visible, button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .foot { margin-top: auto; display: grid; gap: 4px; }
    .main { padding: clamp(16px, 3vw, 36px); min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-content: start; }
    .main > :not(router-outlet) { min-width: 0; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .note { margin: 0; font-size: .8rem; color: var(--muted); } .note a { margin-left: 6px; }
    .who { display: inline-flex; align-items: center; gap: 10px; font-size: .85rem; color: var(--muted); }
    .av { width: 32px; height: 32px; border-radius: 50%; background: var(--rose); color: var(--navy); display: grid; place-items: center; font-weight: 600; }
    .msg { margin: 0; }
    :host ::ng-deep .adm-head h2 { font-size: clamp(1.6rem, 2vw, 2rem); }
    @media (max-width: 860px) {
      .portal { grid-template-columns: minmax(0, 1fr); }
      .side { position: static; height: auto; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px 16px; }
      nav { display: flex; overflow-x: auto; max-width: 100%; } nav a { flex: none; } .foot { margin: 0; display: flex; } .brand { padding: 0; }
      .who { display: none; }
    }
  `],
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
  private readonly router = inject(Router);
  initial() { return (this.auth.user()?.name ?? 'A').charAt(0).toUpperCase(); }
  logout() { this.auth.logout(); this.router.navigateByUrl('/'); }
  readonly roleLabel = computed(() => STAFF_ROLE_INFO[this.auth.user()?.staffRole ?? '']?.label ?? '');
}
