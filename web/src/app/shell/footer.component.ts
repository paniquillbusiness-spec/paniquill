import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SITE } from '../site';

@Component({
  selector: 'pq-footer',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <footer class="site-footer">
      <div class="band">
        <div class="left">
          <h3>Get In Touch With Us</h3>
          <form (ngSubmit)="subscribe()" class="news" aria-label="Newsletter signup">
            <label class="sr-only" for="nl-email">Email address</label>
            <input id="nl-email" class="underline" type="email" name="nl" autocomplete="email" placeholder="Enter Email Address" required [(ngModel)]="nlEmail" [attr.aria-invalid]="nlMsg().err">
            <button class="btn btn--light btn--sm" type="submit" [class.is-loading]="nlBusy()" [disabled]="nlBusy()">Subscribe Now</button>
            @if (nlMsg().text) { <p [class]="nlMsg().err ? 'error' : 'success'" role="status">{{ nlMsg().text }}</p> }
          </form>
          @if (site.hasSocial) {
            <ul class="social" aria-label="Social media">
              @for (s of site.socialLinks; track s.name) { <li><a [href]="s.url" target="_blank" rel="noopener noreferrer" [attr.aria-label]="s.name"><img [src]="'/icons/' + s.name.toLowerCase() + '.svg'" alt="" width="24" height="24"></a></li> }
            </ul>
          }
          @if (site.hasPhone) { <p class="contact-line"><a [href]="'tel:' + site.phoneRaw"><img src="/icons/phone.svg" alt="" width="26" height="27">{{ site.phone }}</a></p> }
          <p class="contact-line"><a [href]="'mailto:' + site.email"><img src="/icons/envelope.svg" alt="" width="26" height="28">{{ site.email }}</a></p>
        </div>

        <form class="enquiry card--white" (ngSubmit)="send()" aria-label="Enquiry form">
          <div class="form-grid">
            <label class="field">Full Name<input name="fn" autocomplete="given-name" required minlength="2" [(ngModel)]="f.first"></label>
            <label class="field">Last Name<input name="ln" autocomplete="family-name" [(ngModel)]="f.last"></label>
            <label class="field">Email Address<input name="em" type="email" autocomplete="email" required [(ngModel)]="f.email"></label>
            <label class="field">Contact Number<input name="ph" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" [(ngModel)]="f.phone"></label>
            <label class="field full">Your Enquiry<textarea name="msg" required minlength="5" maxlength="3000" [(ngModel)]="f.message"></textarea></label>
          </div>
          @if (msg().text) { <p [class]="msg().err ? 'error' : 'success'" role="status">{{ msg().text }}</p> }
          <button class="btn btn--sm" type="submit" [class.is-loading]="busy()" [disabled]="busy()">Submit</button>
        </form>
      </div>

      <div class="bottom">
        <nav class="explore" aria-label="Footer">
          <a routerLink="/shop">Shop</a><a routerLink="/therapy">Therapy</a><a routerLink="/journal-hub">Journal Hub</a><a routerLink="/about">About</a>
          <a routerLink="/blog">Blog</a><a routerLink="/contact">Contact</a><a routerLink="/faq">FAQ</a><a routerLink="/shipping-returns">Shipping &amp; Returns</a>
          <a routerLink="/careers">Careers</a><a routerLink="/collaborate">Collaborate</a>
        </nav>
        <div class="legal">
          <span>© {{ year }} Paniquill. All Rights Reserved.</span>
          <span class="links"><a routerLink="/privacy">Privacy Policy</a><a routerLink="/terms">Terms Of Services</a></span>
        </div>
        <div class="wordmark" aria-hidden="true">PANIQUILL</div>
      </div>
    </footer>
  `,
  styles: [`
    .site-footer { margin-top: 0; overflow: hidden; }
    .band { background: var(--cream); padding: clamp(36px, 4.5vw, 64px) var(--gutter); display: grid; grid-template-columns: minmax(0, 520px) minmax(0, 1fr); gap: clamp(32px, 5.5vw, 80px); max-width: none; }
    .left { display: grid; gap: 18px; align-content: start; }
    .left h3 { margin: 0; font-size: clamp(1.7rem, 2.5vw, 2.25rem); }
    .news { display: grid; gap: 18px; justify-items: start; }
    .underline { background: transparent; border: 0; border-bottom: 1px solid #9a9a9a; border-radius: 0; padding: 8px 0; max-width: 440px; min-height: 44px; }
    .underline:focus { background: transparent; outline-offset: 4px; border-color: var(--navy); }
    .social { display: flex; gap: 14px; list-style: none; padding: 0; margin: 0; }
    .social { gap: 0; margin-left: -10px; }
    .social a { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; text-decoration: none; }
    .social a:hover { background: rgba(0,51,102,.08); }
    .contact-line { margin: 0; color: var(--ink); } .contact-line a { display: inline-flex; align-items: center; min-height: 44px; }
    .contact-line a { text-decoration: none; gap: 12px; padding: 4px 0; min-height: 44px; color: #000; }
    .contact-line a:hover { text-decoration: underline; }
    .enquiry { border-radius: 20px; padding: clamp(20px, 2.5vw, 32px); display: grid; gap: 16px; background: #fff; }
    .bottom { padding: 20px var(--gutter) 0; background: var(--cream); }
    .explore { display: flex; flex-wrap: wrap; gap: 4px 22px; font-size: .9rem; padding-bottom: 8px; }
    .explore a { text-decoration: none; padding: 10px 0; min-height: 44px; display: inline-flex; align-items: center; }
    .explore a:hover, .legal a:hover { text-decoration: underline; }
    .legal { display: flex; justify-content: space-between; align-items: center; gap: 4px 32px; flex-wrap: wrap; font-size: .8125rem; color: var(--ink); padding-bottom: 4px; }
    .legal .links { display: flex; gap: 32px; flex-wrap: wrap; }
    .legal a { text-decoration: none; padding: 12px 0; display: inline-block; min-height: 44px; }
    .wordmark { font: 700 min(17vw, 340px)/.94 var(--font-head); text-align: center; color: var(--navy); white-space: nowrap; margin: 0 calc(var(--gutter) * -1); letter-spacing: -.005em; height: .8em; overflow: hidden; padding-top: 0; text-shadow: 0 4px 4px rgba(0,0,0,.25); }
    @media (max-width: 860px) {
      .band { grid-template-columns: minmax(0, 1fr); }
      .wordmark { height: .72em; }
    }
  `],
})
export class FooterComponent {
  readonly site = SITE;
  readonly year = new Date().getFullYear();
  private readonly http = inject(HttpClient);
  nlEmail = '';
  readonly nlBusy = signal(false);
  readonly nlMsg = signal<{ text: string; err: boolean }>({ text: '', err: false });
  f = { first: '', last: '', email: '', phone: '', message: '' };
  readonly busy = signal(false);
  readonly msg = signal<{ text: string; err: boolean }>({ text: '', err: false });

  subscribe() {
    if (!this.nlEmail) return;
    this.nlBusy.set(true);
    this.http.post(`${SITE.apiBase}/newsletter/subscribe`, { email: this.nlEmail }).subscribe({
      next: () => { this.nlBusy.set(false); this.nlEmail = ''; this.nlMsg.set({ text: 'Thank you! Please check your inbox to confirm your email.', err: false }); },
      error: (e) => { this.nlBusy.set(false); this.nlMsg.set({ text: e.error?.message?.toString() || 'Something went wrong. Please try again.', err: true }); },
    });
  }

  send() {
    this.busy.set(true);
    const name = `${this.f.first} ${this.f.last}`.trim();
    this.http.post(`${SITE.apiBase}/contact`, { topic: 'general', name, email: this.f.email, phone: this.f.phone || undefined, message: this.f.message }).subscribe({
      next: () => { this.busy.set(false); this.f = { first: '', last: '', email: '', phone: '', message: '' }; this.msg.set({ text: 'Thank you! We have your message and will reply by email.', err: false }); },
      error: (e) => { this.busy.set(false); this.msg.set({ text: Array.isArray(e.error?.message) ? e.error.message[0] : e.error?.message || 'Could not send. Please try again.', err: true }); },
    });
  }
}
