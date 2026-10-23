import { Component, signal } from '@angular/core';

/** FAQ page (Figma Final Version "New / FAQ" 3004:643). */
@Component({
  standalone: true,
  template: `
    <section class="section faq-sec">
      <div class="container faq-in">
        <h1>Frequently asked questions</h1>
        @for (q of faqs; track q.q; let i = $index) {
          <div class="faq" [class.open]="openFaq() === i">
            <h2><button type="button" [attr.aria-expanded]="openFaq() === i" [attr.aria-controls]="'faq-' + i" (click)="openFaq.set(openFaq() === i ? -1 : i)">{{ q.q }}</button></h2>
            <div class="ans" [id]="'faq-' + i" [hidden]="openFaq() !== i"><p>{{ q.a }}</p></div>
          </div>
        }
      </div>
    </section>
  `,
  styles: [`
    .faq-sec { padding-block: clamp(40px, 5vw, 70px) clamp(48px, 5vw, 64px); }
    .faq-in { max-width: 1240px; }
    h1 { font-size: clamp(2rem, 3.3vw, 3rem); margin: 0 0 22px; }
    .faq { background: var(--peach); border-radius: 18px; margin-top: 20px; transition: background .2s; }
    .faq.open { background: #f2cd9e; }
    .faq h2 { margin: 0; font: 600 1.1rem/1.4 var(--font-body); color: var(--navy); }
    .faq button { all: unset; box-sizing: border-box; width: 100%; min-height: 74px; padding: 22px 24px; cursor: pointer; border-radius: 18px; }
    .faq.open button { padding-bottom: 8px; min-height: 0; }
    .faq button:focus-visible { outline: 3px solid #2f6fd0; }
    .ans { padding: 0 24px 22px; } .ans p { margin: 0; color: #5a6476; font-size: .95rem; }
  `],
})
export class FaqPage {
  /* Answers use only facts from the owner's brief; delivery time and returns wording still need the owner's confirmation. */
  readonly faqs = [
    { q: 'How does the 7-day free trial work?', a: 'Every new account gets 7 days of free access to the Journal Hub tools. You can see how many days are left in your account. After that, you can choose a plan to keep using the Hub.' },
    { q: 'Can I cancel my plan?', a: 'Yes. You can cancel any time from the My Plan page in your account. You keep access until the end of the period you paid for.' },
    { q: 'Is the companion a therapist?', a: 'No. The Paniquill Companion is an AI that offers gentle emotional support. It is not a therapist and does not give medical advice. For professional help, please visit our Therapy page.' },
    { q: 'Is my journal private?', a: 'Yes. Your journal entries, moods and chats are private to you and are stored encrypted. Our team cannot read them.' },
    { q: 'How long does delivery take?', a: 'We are confirming delivery times. They will be shown at checkout. Shipping within India is free.' },
    { q: 'What is your return policy?', a: 'If your order arrives damaged or you received the wrong item, write to us within 7 days of delivery with a photo and we will arrange a refund or replacement.' },
  ];
  readonly openFaq = signal(0);
}
