import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Access } from '../models';
import { SITE } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="section section--peach">
      <div class="container">
        <h1>Journal Hub</h1>

        @if (access(); as a) {
          @if (a.status === 'trial') {
            <p class="notice">Your free trial is on: <strong>{{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left</strong>.</p>
          } @else if (a.status === 'active') {
            <p class="notice">Your plan is active for {{ a.daysLeft }} more day{{ a.daysLeft === 1 ? '' : 's' }}.</p>
          } @else {
            <div class="notice">
              <strong>Your free week has ended.</strong> Choose a plan to keep using the Hub tools.
              <p></p>
              <button class="btn" type="button" disabled>Plans and payment arrive in the next phase</button>
            </div>
          }
        } @else if (error()) {
          <p class="error">We could not load your account. Please log in again.</p>
        }
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>Your tools</h2>
        <div class="grid grid--2">
          @for (t of tools; track t.name) {
            <article class="card" [class.locked]="access() && !access()!.hasHubAccess">
              <h3>{{ t.name }}</h3>
              <p>{{ t.text }}</p>
              <span class="badge">{{ access() && !access()!.hasHubAccess ? 'Locked' : 'Coming in the next phase' }}</span>
            </article>
          }
        </div>
        <p class="muted">Your journal entries and check-ins will be private to your account. Staff can never read them.</p>
      </div>
    </section>

    <section class="section section--cream center">
      <div class="container">
        <h2>Prefer paper?</h2>
        <a routerLink="/shop" class="btn">Shop the Anxiety Management Journal</a>
      </div>
    </section>
  `,
  styles: [`.locked { opacity: .55; }`],
})
export class HubPage {
  readonly access = signal<Access | null>(null);
  readonly error = signal(false);
  readonly tools = [
    { name: 'Anxiety Meter Test', text: 'A 2-minute private check-in to understand your anxiety levels.' },
    { name: 'Sample Journal Pages', text: 'Peek inside the 90-day journal and try a prompt.' },
    { name: 'Reflection Prompts', text: 'One gentle question a day to write about.' },
    { name: 'Mood Mirror', text: 'Name what you feel and watch your week take shape.' },
  ];

  constructor() {
    inject(HttpClient)
      .get<Access>(`${SITE.apiBase}/hub/status`)
      .subscribe({ next: (a) => this.access.set(a), error: () => this.error.set(true) });
  }
}
