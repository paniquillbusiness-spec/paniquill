import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

interface Doc { title: string; sections: { h: string; p?: string }[] }

const TODO = 'Placeholder text. A lawyer must review the real policy before launch.';

/** Privacy, Terms, Shipping & Returns (Figma Final Version "New / Policy and Terms" 3004:718). All text is placeholder until a lawyer reviews it. */
@Component({
  standalone: true,
  template: `
    <section class="legal">
      <div class="col">
        <h1>{{ doc.title }}</h1>
        <p class="updated">Last updated: to be set when the final text is approved</p>
        @for (s of doc.sections; track s.h; let i = $index) {
          <h2>{{ i + 1 }}. {{ s.h }}</h2>
          <p>{{ s.p || todo }}</p>
        }
        <p class="note">Privacy Policy, Terms of Service and Shipping &amp; Returns use the same layout.</p>
      </div>
    </section>
  `,
  styles: [`
    .legal { padding-block: 40px 70px; }
    .col { max-width: 840px; margin-inline: auto; padding-inline: var(--gutter); box-sizing: content-box; }
    h1 { font-size: clamp(2rem, 2.5vw, 2.25rem); margin: 0 0 6px; }
    .updated { margin: 0 0 22px; font-size: .8rem; color: var(--muted); }
    h2 { font-size: 1.375rem; margin: 26px 0 10px; }
    p { margin: 0; color: var(--navy); font-size: 1rem; line-height: 1.6; }
    .note { margin-top: 22px; font-size: .8rem; color: var(--muted); }
  `],
})
export class LegalPage {
  readonly kind = inject(ActivatedRoute).snapshot.data['kind'] as string;
  readonly todo = TODO;
  private readonly docs: Record<string, Doc> = {
    privacy: { title: 'Privacy Policy', sections: [{ h: 'What we collect' }, { h: 'How we use it' }, { h: 'Your rights (access, export, delete)', p: 'You can download all your data or delete your account and everything in it from the My Data page in your account. ' + TODO }, { h: 'Contact' }] },
    terms: { title: 'Terms of Service', sections: [{ h: 'Using Paniquill' }, { h: 'Not a medical service or diagnosis', p: 'Paniquill tools, including the Anxiety Meter and the Paniquill Companion, are for self-reflection. They are not a diagnosis or medical advice. ' + TODO }, { h: 'Accounts, free trial and plans' }, { h: 'Payments' }, { h: 'Therapy sessions' }, { h: 'Contact' }] },
    'shipping-returns': { title: 'Shipping & Returns', sections: [
      { h: 'Shipping', p: 'We ship within India only, and shipping is free on every order. ' + TODO },
      { h: 'Delivery times', p: 'Delivery times will be shown at checkout once confirmed. ' + TODO },
      { h: 'Returns', p: 'We accept returns only if your order arrived damaged or you received the wrong item. Please write to us within 7 days of delivery and include a photo. We will then arrange a refund or a replacement. ' + TODO },
      { h: 'Cancelling an order' },
      { h: 'Contact' },
    ] },
  };
  readonly doc = this.docs[this.kind] ?? this.docs['privacy'];
}
