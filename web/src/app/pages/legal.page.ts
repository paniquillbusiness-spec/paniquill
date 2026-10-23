import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

interface Doc { title: string; sections: string[] }

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section">
      <div class="container container--narrow stack">
        <nav class="row" aria-label="Legal pages">
          <a routerLink="/privacy" class="chip" [class.active]="kind === 'privacy'">Privacy Policy</a>
          <a routerLink="/terms" class="chip" [class.active]="kind === 'terms'">Terms of Service</a>
          <a routerLink="/shipping-returns" class="chip" [class.active]="kind === 'shipping-returns'">Shipping &amp; Returns</a>
        </nav>
        <h1>{{ doc.title }}</h1>
        <p class="notice notice--warn">Placeholder text. The final wording must be written and reviewed by a legal professional before launch. Paniquill handles personal writing and health-related information, so the final policy must cover India's DPDP Act 2023, consent, retention and deletion.</p>
        @for (s of doc.sections; track s) { <h2 class="h">{{ s }}</h2><p class="muted">Final text to be added by the owner.</p> }
      </div>
    </section>
  `,
  styles: [`.h { font-size: 1.5rem; margin: .8em 0 0; }`],
})
export class LegalPage {
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as string;
  private readonly docs: Record<string, Doc> = {
    privacy: { title: 'Privacy Policy', sections: ['What we collect', 'How we use it', 'How your journal and chats are protected', 'Sharing and storage', 'Your choices: export and delete your data', 'Contact us'] },
    terms: { title: 'Terms of Service', sections: ['Using Paniquill', 'Not a medical service or diagnosis', 'Accounts, free trial and plans', 'Payments', 'Therapy sessions', 'Contact us'] },
    'shipping-returns': { title: 'Shipping & Returns', sections: ['Shipping within India (free)', 'Delivery times', 'Returns and refunds', 'Cancelling an order', 'Contact us'] },
  };
  readonly doc = this.docs[this.kind] ?? this.docs['privacy'];
}
