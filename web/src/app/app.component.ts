import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { SITE } from './site';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="site-header">
      <div class="container bar">
        <a routerLink="/" class="brand" aria-label="Paniquill home" (click)="open.set(false)">Paniquill</a>

        <button class="burger" type="button" aria-label="Menu" [attr.aria-expanded]="open()" (click)="open.set(!open())">
          <span></span><span></span><span></span>
        </button>

        <nav [class.open]="open()" aria-label="Main">
          <a routerLink="/shop" routerLinkActive="active" (click)="open.set(false)">Shop</a>
          <a routerLink="/therapy" routerLinkActive="active" (click)="open.set(false)">Therapy</a>
          <a routerLink="/hub" routerLinkActive="active" (click)="open.set(false)">Journal Hub</a>
          <a routerLink="/about" routerLinkActive="active" (click)="open.set(false)">About</a>
          <a routerLink="/blog" routerLinkActive="active" (click)="open.set(false)">Blog</a>
          <a routerLink="/contact" class="pill" (click)="open.set(false)">Contact Us</a>
          @if (auth.isAdmin()) { <a routerLink="/admin" routerLinkActive="active" (click)="open.set(false)">Admin</a> }
          @if (auth.loggedIn()) {
            <a href="#" (click)="logout($event)">Log out</a>
          } @else {
            <a routerLink="/login" routerLinkActive="active" (click)="open.set(false)">Log in</a>
          }
          <a routerLink="/cart" class="bag" (click)="open.set(false)" aria-label="Bag">
            Bag @if (cart.count() > 0) { <span class="count">{{ cart.count() }}</span> }
          </a>
        </nav>
      </div>
    </header>

    <main><router-outlet /></main>

    <footer class="site-footer">
      <div class="container foot-grid">
        <div>
          <h3>Get in touch with us</h3>
          <p>{{ site.email }}<br>{{ site.phone }}</p>
        </div>
        <div>
          <h3>Explore</h3>
          <p class="links">
            <a routerLink="/shop">Shop</a> <a routerLink="/therapy">Therapy</a> <a routerLink="/hub">Journal Hub</a>
            <a routerLink="/about">About</a> <a routerLink="/blog">Blog</a> <a routerLink="/contact">Contact</a>
          </p>
        </div>
      </div>
      <div class="container legal">
        <span>© {{ year }} Paniquill. All Rights Reserved.</span>
        <span><a routerLink="/privacy">Privacy Policy</a> &nbsp; <a routerLink="/privacy">Terms of Service</a></span>
      </div>
      <div class="wordmark" aria-hidden="true">PANIQUILL</div>
    </footer>
  `,
  styles: [`
    .site-header { position: sticky; top: 0; z-index: 20; background: #fff; border-bottom: 1px solid var(--peach); }
    .bar { display: flex; align-items: center; justify-content: space-between; min-height: 70px; gap: 16px; }
    .brand { font: 700 1.6rem var(--font-head); text-decoration: none; }
    nav { display: flex; align-items: center; gap: 22px; }
    nav a { text-decoration: none; font-size: .95rem; }
    nav a.active { font-weight: 500; text-decoration: underline; text-underline-offset: 6px; }
    nav a.pill { background: var(--peach); padding: 6px 16px; border-radius: 999px; }
    .count { background: var(--navy); color: #fff; border-radius: 999px; padding: 0 7px; font-size: .75rem; margin-left: 2px; }
    .burger { display: none; background: none; border: 0; padding: 8px; cursor: pointer; }
    .burger span { display: block; width: 24px; height: 2px; background: var(--navy); margin: 5px 0; }
    main { min-height: 60vh; }
    .site-footer { background: var(--cream); padding-top: 60px; overflow: hidden; }
    .foot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
    .links { display: flex; gap: 14px 22px; flex-wrap: wrap; }
    .legal { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; font-size: .9rem; margin-top: 30px; }
    .wordmark { font: 700 clamp(3rem, 17vw, 15rem) var(--font-head); line-height: .9; text-align: center; letter-spacing: -.01em; margin-top: 8px; transform: translateY(8%); }
    @media (max-width: 900px) {
      .burger { display: block; }
      nav { display: none; position: absolute; top: 70px; left: 0; right: 0; background: #fff; flex-direction: column; align-items: flex-start; padding: 16px 20px 24px; gap: 14px; border-bottom: 1px solid var(--peach); }
      nav.open { display: flex; }
      .foot-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly router = inject(Router);
  readonly site = SITE;
  readonly year = new Date().getFullYear();
  readonly open = signal(false);

  logout(e: Event) {
    e.preventDefault();
    this.auth.logout();
    this.open.set(false);
    this.router.navigateByUrl('/');
  }
}
