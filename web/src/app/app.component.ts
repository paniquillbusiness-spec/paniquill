import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './shell/header.component';
import { FooterComponent } from './shell/footer.component';
import { ChatBubbleComponent } from './shell/chat-bubble.component';
import { HubTabsComponent } from './shell/hub-tabs.component';
import { Router, NavigationEnd } from '@angular/router';
import { PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { filter } from 'rxjs';
import { SeoService } from './seo.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ChatBubbleComponent, HubTabsComponent],
  template: `
    <a class="skip-link" href="#main">Skip to content</a>
    @if (!bare()) { <pq-header /> }
    <main id="main" tabindex="-1"><router-outlet /></main>
    @if (!bare()) { <pq-footer /> }
    <pq-hub-tabs />
    <pq-chat-bubble />
  `,
  styles: [`main { min-height: 60vh; display: block; outline: none; }`],
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  /** Admin and therapist-area screens have their own layout (header and footer hidden). */
  readonly bare = signal(/^\/(admin|therapist-area)/.test(this.router.url));
  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) this.seo.loadAnalytics();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.bare.set(/^\/(admin|therapist-area)/.test(url));
      this.seo.onNavigate(url, /^\/(admin|therapist-area|account|hub|checkout|order|upgrade|login|signup|forgot-password|reset-password|newsletter|therapy\/[^/]+\/book)(\/|$|\?)/.test(url));
    });
  }
}
