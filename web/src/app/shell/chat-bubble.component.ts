import { Component, ElementRef, HostListener, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../auth.service';
import { CompanionChatComponent } from '../hub/companion-chat.component';

/**
 * Floating chat button on every page (section 5b of the brief).
 * Visitors and expired-trial users never reach the AI: they see quick links and a sign-up/upgrade button.
 * Members with Hub access get the Paniquill Companion here (built in Milestone 5).
 */
@Component({
  selector: 'pq-chat-bubble',
  standalone: true,
  imports: [RouterLink, CompanionChatComponent],
  template: `
    @if (visible()) {
      @if (!open()) {
        <button #fab type="button" class="fab" [class.above-bar]="aboveBar()" aria-label="Open chat" aria-haspopup="dialog" (click)="toggle()">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5v-8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
        </button>
      } @else {
        <div class="panel" [class.above-bar]="aboveBar()" role="dialog" aria-modal="false" aria-label="Paniquill chat">
          <div class="head">
            <strong>{{ member() ? 'Paniquill Companion' : 'Hi, welcome to Paniquill' }}</strong>
            <button #closeBtn type="button" class="x" aria-label="Close chat" (click)="toggle()">×</button>
          </div>
          <div class="body">
            @if (member()) {
              <pq-companion-chat [compact]="true" />
              <div class="links"><a routerLink="/hub/companion" (click)="toggle()">Open full page</a><a routerLink="/hub/mood-mirror" (click)="toggle()">Mood Mirror</a><a routerLink="/hub" (click)="toggle()">Journal Hub</a></div>
            } @else {
              <p>How can we help? Pick a shortcut below.</p>
              <div class="links">
                <a routerLink="/shop" (click)="toggle()">Shop</a>
                <a routerLink="/shipping-returns" (click)="toggle()">Shipping and Returns</a>
                <a routerLink="/contact" fragment="faq" (click)="toggle()">FAQ</a>
                <a routerLink="/contact" (click)="toggle()">Contact</a>
                <a routerLink="/therapy" (click)="toggle()">Therapy</a>
              </div>
              @if (auth.loggedIn()) {
                <p class="muted small">Your free trial has ended. Upgrade to chat with the Paniquill Companion.</p>
                <a routerLink="/upgrade" class="btn btn--block" (click)="toggle()">Upgrade</a>
              } @else {
                <p class="muted small">Create a free account to chat with the Paniquill Companion, our AI that listens without judgment.</p>
                <a routerLink="/signup" class="btn btn--block" (click)="toggle()">Create a free account</a>
              }
            }
          </div>
        </div>
      }
    }
  `,
  styles: [`
    .fab { position: fixed; right: 20px; bottom: 20px; z-index: 30; width: 56px; height: 56px; border-radius: 50%; border: 0; background: var(--navy); color: #fff; display: grid; place-items: center; cursor: pointer; box-shadow: 0 8px 24px rgba(0,51,102,.35); transition: transform .12s, background .15s; }
    .fab:hover { background: var(--navy-dark); transform: scale(1.05); }
    .fab:active { transform: scale(.97); }
    .panel { position: fixed; right: 20px; bottom: 20px; z-index: 50; width: min(360px, calc(100vw - 32px)); max-height: min(560px, calc(100dvh - 40px)); background: #fff; border-radius: 20px; box-shadow: 0 16px 48px rgba(0,0,0,.25); display: grid; grid-template-rows: auto 1fr; overflow: hidden; }
    .head { background: var(--navy); color: #fff; padding: 14px 16px 14px 20px; display: flex; align-items: center; justify-content: space-between; }
    .x { background: none; border: 0; color: #fff; font-size: 1.8rem; line-height: 1; width: 44px; height: 44px; cursor: pointer; border-radius: 50%; }
    .x:hover { background: rgba(255,255,255,.15); }
    .body { padding: 20px; overflow-y: auto; display: grid; gap: 4px; align-content: start; }
    .links { display: flex; flex-wrap: wrap; gap: 8px; margin: 4px 0 12px; }
    .links a { border: 1.5px solid var(--navy); border-radius: 999px; padding: 8px 16px; text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; font-size: .9rem; }
    .links a:hover { background: var(--peach); }
    @media (max-width: 860px) {
      .panel { inset: 0; width: auto; max-height: none; border-radius: 0; }
      .fab.above-bar { bottom: 88px; }
    }
  `],
})
export class ChatBubbleComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly open = signal(false);
  readonly url = signal(this.router.url);
  @ViewChild('closeBtn') closeBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('fab') fab?: ElementRef<HTMLButtonElement>;

  /** Hidden on admin and therapist-area pages and on the payment steps of checkout. */
  readonly visible = computed(() => !/^\/(admin|therapist-area|checkout\/payment)/.test(this.url()));
  readonly aboveBar = computed(() => this.url().startsWith('/hub'));
  readonly member = computed(() => !!this.auth.user()?.access.hasHubAccess);

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => this.url.set((e as NavigationEnd).urlAfterRedirects));
    effect(() => { if (this.open()) setTimeout(() => this.closeBtn?.nativeElement.focus(), 0); });
  }

  toggle() {
    const was = this.open();
    this.open.set(!was);
    if (was) setTimeout(() => this.fab?.nativeElement.focus(), 0);
  }

  @HostListener('document:keydown.escape') onEsc() { if (this.open()) this.toggle(); }
}
