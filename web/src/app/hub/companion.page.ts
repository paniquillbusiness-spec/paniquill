import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanionChatComponent } from './companion-chat.component';

@Component({
  standalone: true,
  imports: [RouterLink, CompanionChatComponent],
  template: `
    <section class="section section--peach">
      <div class="container container--narrow stack stack--lg">
        <a routerLink="/hub" class="back small">← Journal Hub</a>
        <h1>Your Companion</h1>
        <div class="card card--white"><pq-companion-chat /></div>
        <p class="notice">The companion is an AI, not a therapist. It cannot diagnose or give medical advice. For professional support, visit <a routerLink="/therapy">Therapy</a>.</p>
      </div>
    </section>
  `,
  styles: [`.small { font-size: .9rem; }`],
})
export class CompanionPage {}
