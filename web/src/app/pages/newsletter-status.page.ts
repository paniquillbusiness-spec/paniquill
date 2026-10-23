import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach center">
      <div class="container stack" style="justify-items:center">
        <h1>{{ msg.title }}</h1><p>{{ msg.text }}</p>
        <a routerLink="/" class="btn">Back to home</a>
      </div>
    </section>
  `,
})
export class NewsletterStatusPage {
  private readonly s = inject(ActivatedRoute).snapshot.paramMap.get('status');
  readonly msg = this.s === 'confirmed' ? { title: 'You are subscribed', text: 'Thank you for confirming. We will write to you with gentle reads and updates.' }
    : this.s === 'reminders-off' ? { title: 'Reminders are off', text: 'You will not get daily reminder emails any more. You can turn them back on in the Journal Hub.' }
    : this.s === 'unsubscribed' ? { title: 'You have been unsubscribed', text: 'You will not receive any more newsletters from us.' }
    : { title: 'This link is not valid', text: 'It may have expired. Please try subscribing again from the footer.' };
}
