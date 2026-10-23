import { Component, ElementRef, HostListener, effect, inject, signal, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { AuthService } from '../auth.service';
import { CartService } from '../cart.service';
import { SITE } from '../site';

interface SearchHit { type: string; title: string; subtitle?: string; url: string }

@Component({
  selector: 'pq-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, FormsModule],
  template: `
    <header class="site-header" [class.over]="onHero()" [class.light]="onHero() && darkHero()">
      <div class="bar">
        <a routerLink="/" class="logo" aria-label="Paniquill home"><img src="/images/logo.webp" alt="" width="43" height="43"></a>

        <nav class="main-nav" aria-label="Main">
          <a routerLink="/shop" routerLinkActive="active">Shop</a>
          <a routerLink="/therapy" routerLinkActive="active">Therapy</a>
          <a [routerLink]="auth.loggedIn() ? '/hub' : '/journal-hub'" routerLinkActive="active">Journal Hub</a>
          <a routerLink="/about" routerLinkActive="active">About</a>
          <a routerLink="/blog" routerLinkActive="active">Blog</a>
        </nav>

        <div class="actions">
          <a routerLink="/contact" class="pill hide-md">Contact Us</a>
          <button type="button" class="icon-btn hide-md" aria-label="Search" (click)="openSearch()"><img src="/icons/search.svg" alt="" width="27" height="27"></button>
          <div class="acct hide-md">
            @if (auth.loggedIn()) {
              <button type="button" class="icon-btn" aria-label="My account" [attr.aria-expanded]="acctOpen()" aria-haspopup="menu" (click)="acctOpen.set(!acctOpen())"><img src="/icons/person.svg" alt="" width="25" height="25"></button>
              @if (acctOpen()) {
                <div class="menu" role="menu">
                  <p class="who">Hi, {{ firstName() }}</p>
                  <a role="menuitem" routerLink="/account/orders">My orders</a>
                  <a role="menuitem" routerLink="/account/plan">My plan</a>
                  <a role="menuitem" routerLink="/account/profile">My profile</a>
                  <a role="menuitem" routerLink="/hub">Journal Hub</a>
                  @if (auth.isAdmin()) { <a role="menuitem" routerLink="/admin">Admin</a> }
                  @if (auth.isTherapist()) { <a role="menuitem" routerLink="/therapist-area">Therapist portal</a> }
                  <a role="menuitem" routerLink="/account/sessions">My sessions</a>
                  <button role="menuitem" type="button" (click)="logout()">Log out</button>
                </div>
              }
            } @else {
              <a class="icon-btn" routerLink="/login" aria-label="Log in or sign up"><img src="/icons/person.svg" alt="" width="25" height="25"></a>
            }
          </div>
          <a routerLink="/cart" class="icon-btn bag" [attr.aria-label]="'Bag, ' + cart.count() + ' items'">
            <img src="/icons/bag.svg" alt="" width="24" height="24">
            @if (cart.count() > 0) { <span class="count">{{ cart.count() }}</span> }
          </a>
          <button type="button" class="icon-btn burger show-md" [attr.aria-expanded]="open()" aria-controls="mobile-menu" [attr.aria-label]="open() ? 'Close menu' : 'Open menu'" (click)="open.set(!open())">
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>

      @if (open()) {
        <nav id="mobile-menu" class="mobile-menu" aria-label="Mobile">
          <a routerLink="/shop">Shop</a>
          <a routerLink="/therapy">Therapy</a>
          <a [routerLink]="auth.loggedIn() ? '/hub' : '/journal-hub'">Journal Hub</a>
          <a routerLink="/about">About</a>
          <a routerLink="/blog">Blog</a>
          <a routerLink="/contact">Contact Us</a>
          <button type="button" class="menu-search" (click)="openSearch()">Search</button>
          <hr>
          @if (auth.loggedIn()) {
            <a routerLink="/account/orders">My orders</a>
            <a routerLink="/account/plan">My plan</a>
            <a routerLink="/account/profile">My profile</a>
            @if (auth.isAdmin()) { <a routerLink="/admin">Admin</a> }
            @if (auth.isTherapist()) { <a routerLink="/therapist-area">Therapist portal</a> }
            <button type="button" (click)="logout()">Log out</button>
          } @else {
            <a routerLink="/login" class="btn btn--block">Log in</a>
            <a routerLink="/signup" class="btn btn--ghost btn--block">Create a free account</a>
          }
        </nav>
      }
    </header>

    @if (searching()) {
      <div class="search-overlay" role="dialog" aria-modal="true" aria-label="Search the site" (click)="closeSearch()">
        <div class="search-box" (click)="$event.stopPropagation()">
          <div class="search-row">
            <input #q type="search" name="q" autocomplete="off" placeholder="Search products, blog posts, therapists" [ngModel]="query()" (ngModelChange)="onQuery($event)" aria-label="Search">
            <button type="button" class="btn btn--ghost btn--sm" (click)="closeSearch()">Close</button>
          </div>
          <ul class="results" aria-live="polite">
            @for (h of hits(); track h.url) {
              <li><a [routerLink]="h.url" (click)="closeSearch()"><span class="tag">{{ h.type }}</span> <strong>{{ h.title }}</strong>@if (h.subtitle) { <span class="muted"> {{ h.subtitle }}</span> }</a></li>
            }
            @if (query().length > 1 && !hits().length && !busy()) { <li class="muted">Nothing found for "{{ query() }}". Try the <a routerLink="/shop" (click)="closeSearch()">shop</a> or <a routerLink="/contact" (click)="closeSearch()">contact us</a>.</li> }
          </ul>
        </div>
      </div>
    }
  `,
  styles: [`
    .site-header { position: sticky; top: 0; z-index: 40; background: #fff; transition: background .2s; }
    .site-header.over { background: transparent; }
    @media (max-width: 860px) { .site-header.over { background: #fff; } }
    /* Over a dark top photo (Blog, Contact): white links and icons, as in the Final Version design. */
    @media (min-width: 861px) {
      .site-header.light .main-nav a { color: #fff; } .site-header.light .main-nav a:hover, .site-header.light .main-nav a.active { border-bottom-color: #fff; }
      .site-header.light .icon-btn img { filter: brightness(0) invert(1); } .site-header.light .icon-btn:hover { background: rgba(255,255,255,.15); }
      .site-header.light .pill { background: var(--navy); color: #fff; } .site-header.light .pill:hover { background: var(--navy-dark); }
    }
    .site-header.over .mobile-menu { background: #fff; }
    .bar { display: flex; align-items: center; justify-content: space-between; height: var(--header-h); padding-inline: var(--gutter); max-width: 1440px; margin-inline: auto; gap: 24px; }
    .logo { display: flex; align-items: center; min-width: 44px; min-height: 44px; }
    .main-nav { display: flex; gap: clamp(20px, 2.8vw, 40px); }
    .main-nav a { text-decoration: none; font-size: 1rem; padding: 10px 0; border-bottom: 2px solid transparent; transition: border-color .15s; }
    .main-nav a:hover, .main-nav a.active { border-bottom-color: var(--navy); }
    .actions { display: flex; align-items: center; gap: clamp(10px, 1.5vw, 22px); }
    .pill { background: var(--cream); padding: 0 24px; min-height: 44px; display: inline-flex; align-items: center; border-radius: 999px; text-decoration: none; font-size: .875rem; line-height: 22px; transition: background .15s; }
    .pill:hover { background: var(--rose); }
    .icon-btn { background: none; border: 0; padding: 0; width: 44px; height: 44px; display: grid; place-items: center; cursor: pointer; border-radius: 50%; position: relative; text-decoration: none; transition: background .15s; }
    .icon-btn:hover { background: var(--peach); }
    .count { position: absolute; top: 2px; right: 0; min-width: 20px; height: 20px; padding: 0 5px; background: var(--navy); color: #fff; font-size: .72rem; line-height: 20px; border-radius: 999px; text-align: center; }
    .acct { position: relative; }
    .menu { position: absolute; right: 0; top: 52px; background: #fff; border: 1px solid var(--rose); border-radius: 16px; box-shadow: 0 12px 32px rgba(0,0,0,.12); min-width: 220px; padding: 8px; display: grid; }
    .menu a, .menu button { text-align: left; background: none; border: 0; padding: 10px 14px; border-radius: 10px; font: inherit; text-decoration: none; cursor: pointer; min-height: 44px; display: flex; align-items: center; }
    .menu a:hover, .menu button:hover { background: var(--peach); }
    .menu .who { margin: 0; padding: 8px 14px; font-weight: 500; }
    .burger { flex-direction: column; gap: 5px; justify-content: center; align-items: center; }
    .burger span { display: block; width: 24px; height: 2px; background: var(--navy); transition: transform .2s, opacity .2s; }
    .burger[aria-expanded='true'] span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
    .burger[aria-expanded='true'] span:nth-child(2) { opacity: 0; }
    .burger[aria-expanded='true'] span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }
    .show-md { display: none; }
    .mobile-menu { position: absolute; left: 0; right: 0; top: var(--header-h); background: #fff; border-bottom: 1px solid var(--rose); display: grid; padding: 8px var(--gutter) 24px; gap: 4px; max-height: calc(100dvh - var(--header-h)); overflow-y: auto; box-shadow: 0 16px 24px rgba(0,0,0,.08); }
    .mobile-menu a:not(.btn), .mobile-menu button:not(.btn) { padding: 12px 4px; font: inherit; font-size: 1.1rem; text-decoration: none; background: none; border: 0; text-align: left; min-height: 48px; cursor: pointer; }
    .mobile-menu .btn { margin-top: 8px; }
    .mobile-menu hr { border: 0; border-top: 1px solid var(--rose); width: 100%; margin: 8px 0; }
    .search-overlay { position: fixed; inset: 0; background: rgba(0, 38, 77, .45); z-index: 60; display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px 16px; }
    .search-box { background: #fff; border-radius: 20px; width: min(640px, 100%); padding: 20px; box-shadow: 0 24px 60px rgba(0,0,0,.25); }
    .search-row { display: flex; gap: 12px; }
    .results { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 4px; max-height: 50vh; overflow-y: auto; }
    .results a { display: block; padding: 12px; border-radius: 10px; text-decoration: none; }
    .results a:hover { background: var(--peach); }
    @media (max-width: 1024px) {
      .main-nav, .hide-md { display: none !important; }
      .show-md { display: grid; }
      .burger { display: flex; }
    }
  `],
})
export class HeaderComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly el = inject(ElementRef);
  readonly open = signal(false);
  readonly acctOpen = signal(false);
  readonly searching = signal(false);
  readonly query = signal('');
  readonly hits = signal<SearchHit[]>([]);
  readonly busy = signal(false);
  readonly onHero = signal(false);
  readonly darkHero = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.open.set(false);
      this.acctOpen.set(false);
      this.updateHero();
    });
    this.updateHero();
    effect(() => { if (this.searching()) setTimeout(() => (this.el.nativeElement as HTMLElement).ownerDocument.querySelector<HTMLInputElement>('.search-box input')?.focus(), 0); });
  }

  /** On Home and Shop the header floats transparently over the top photo until you scroll. */
  private updateHero() {
    const path = this.router.url.split(/[?#]/)[0];
    const dark = path === '/blog' || path === '/contact';
    const home = path === '/' || path === '/shop' || dark;
    this.darkHero.set(dark);
    this.onHero.set(home && (typeof window === 'undefined' || window.scrollY < 12) && !this.open());
  }

  @HostListener('window:scroll') onScroll() { this.updateHero(); }

  firstName() { return (this.auth.user()?.name ?? '').split(' ')[0] || 'there'; }

  logout() {
    this.auth.logout();
    this.open.set(false);
    this.acctOpen.set(false);
    this.router.navigateByUrl('/');
  }

  openSearch() { this.open.set(false); this.searching.set(true); }
  closeSearch() { this.searching.set(false); this.query.set(''); this.hits.set([]); }

  onQuery(v: string) {
    this.query.set(v);
    clearTimeout(this.timer);
    if (v.trim().length < 2) { this.hits.set([]); return; }
    this.timer = setTimeout(() => {
      this.busy.set(true);
      this.http.get<SearchHit[]>(`${SITE.apiBase}/search`, { params: { q: v.trim() } }).subscribe({
        next: (r) => { this.hits.set(r); this.busy.set(false); },
        error: () => { this.hits.set([]); this.busy.set(false); },
      });
    }, 250);
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.open.set(false); this.acctOpen.set(false); if (this.searching()) this.closeSearch(); }

  @HostListener('document:click', ['$event'])
  onDoc(e: Event) {
    if (this.acctOpen() && !(this.el.nativeElement as HTMLElement).querySelector('.acct')?.contains(e.target as Node)) this.acctOpen.set(false);
  }
}
