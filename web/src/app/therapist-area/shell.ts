import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth.service';
import { TherapistApi } from './tapi';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="portal">
      <aside class="side">
        <div class="brand"><strong>PANIQUILL</strong><span>Therapist portal</span></div>
        <nav aria-label="Therapist portal">
          <a routerLink="today" routerLinkActive="on">Today</a>
          <a routerLink="sessions" routerLinkActive="on">Sessions</a>
          <a routerLink="availability" routerLinkActive="on">Availability</a>
          <a routerLink="profile" routerLinkActive="on">My profile</a>
        </nav>
        <div class="foot"><a routerLink="/">← Back to site</a><button type="button" (click)="logout()">Log out</button></div>
      </aside>
      <main class="main">
        <header class="top"><span>{{ auth.user()?.name }}</span></header>
        @if (api.msg(); as m) { <p role="status" [class.error]="!m.ok" [class.notice]="m.ok">{{ m.text }}</p> }
        <router-outlet />
      </main>
    </div>
  `,
  styles: [`
    .portal { display: grid; grid-template-columns: 232px minmax(0, 1fr); min-height: 100vh; background: #fbf7f4; }
    .side { background: var(--navy); color: #fff; padding: 24px 16px; display: flex; flex-direction: column; gap: 24px; }
    .brand { display: grid; gap: 4px; padding: 0 8px; } .brand strong { font-family: var(--font-head); font-size: 1.3rem; letter-spacing: .02em; } .brand span { font-size: .85rem; opacity: .85; }
    nav { display: grid; gap: 6px; } nav a, .foot a, .foot button { display: flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: 10px; color: #fff; text-decoration: none; background: none; border: 0; font: inherit; cursor: pointer; text-align: left; }
    nav a:hover, .foot a:hover, .foot button:hover { background: rgba(255,255,255,.12); } nav a.on { background: rgba(255,255,255,.2); }
    a:focus-visible, button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .foot { margin-top: auto; display: grid; gap: 4px; }
    .main { padding: clamp(16px, 4vw, 40px); display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; align-content: start; min-width: 0; }
    .top { display: flex; justify-content: flex-end; color: var(--navy); }
    :host ::ng-deep .main h1 { font-size: clamp(1.7rem, 2.2vw, 2rem); margin: 0 0 4px; }
    :host ::ng-deep .main h2 { font-size: clamp(1.25rem, 1.6vw, 1.45rem); }
    @media (max-width: 860px) {
      .portal { grid-template-columns: minmax(0, 1fr); } .side { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px 16px; }
      nav { display: flex; overflow-x: auto; max-width: 100%; } nav a { flex: none; } .foot { margin: 0; display: flex; } .brand { padding: 0; }
    }
  `],
})
export class TherapistShell {
  readonly auth = inject(AuthService);
  readonly api = inject(TherapistApi);
  private readonly router = inject(Router);
  logout() { this.auth.logout(); this.router.navigateByUrl('/'); }
}
