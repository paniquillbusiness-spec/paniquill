import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';

/** Bottom tab bar for the Journal Hub on phones (brief 7a). Hidden on wider screens. */
@Component({
  selector: 'pq-hub-tabs',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    @if (show()) {
      <nav class="tabs" aria-label="Journal Hub">
        <a routerLink="/hub" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }"><span aria-hidden="true">⌂</span>Hub</a>
        <a routerLink="/hub/anxiety-meter" routerLinkActive="on"><span aria-hidden="true">◔</span>Meter</a>
        <a routerLink="/hub/reflection-prompts" routerLinkActive="on"><span aria-hidden="true">✎</span>Prompts</a>
        <a routerLink="/hub/mood-mirror" routerLinkActive="on"><span aria-hidden="true">☺</span>Mood</a>
        <a routerLink="/hub/progress" routerLinkActive="on"><span aria-hidden="true">▤</span>Progress</a>
      </nav>
    }
  `,
  styles: [`
    .tabs { display: none; }
    @media (max-width: 860px) {
      :host { display: block; height: 68px; }
      .tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 35; display: grid; grid-template-columns: repeat(5, 1fr); background: #fff; border-top: 1px solid var(--rose); padding-bottom: env(safe-area-inset-bottom); box-shadow: 0 -6px 18px rgba(0,0,0,.06); }
      .tabs a { min-height: 60px; display: grid; place-items: center; align-content: center; gap: 2px; text-decoration: none; font-size: .72rem; color: var(--muted); }
      .tabs a span { font-size: 1.15rem; line-height: 1; }
      .tabs a.on { color: var(--navy); font-weight: 600; }
    }
  `],
})
export class HubTabsComponent {
  private readonly router = inject(Router);
  readonly show = signal(false);
  constructor() {
    const check = (u: string) => this.show.set(/^\/hub(\/|$|\?)/.test(u));
    check(this.router.url);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => check((e as NavigationEnd).urlAfterRedirects));
  }
}
