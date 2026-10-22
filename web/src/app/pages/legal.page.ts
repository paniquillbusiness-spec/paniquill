import { Component } from '@angular/core';

@Component({
  standalone: true,
  template: `
    <section class="section">
      <div class="container narrow">
        <h1>Privacy Policy &amp; Terms of Service</h1>
        <p class="notice">Placeholder text. Replace it with your final policies, reviewed by a legal professional. Because Paniquill stores personal writing and health-related information, the policy should cover India's DPDP Act, consent, data retention and deletion.</p>
        @for (s of sections; track s) {
          <h2>{{ s }}</h2>
          <p>Write this section here.</p>
        }
      </div>
    </section>
  `,
  styles: [`.narrow { max-width: 800px; }`],
})
export class LegalPage {
  readonly sections = ['What we collect', 'How we use it', 'Sharing and storage', 'Your choices and deleting your data', 'Payments and refunds', 'Contact us'];
}
