import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CompanionChatComponent } from './companion-chat.component';

/** Companion chat (Figma Final Version "AI chat" 3002:243). */
@Component({
  standalone: true,
  imports: [RouterLink, CompanionChatComponent],
  template: `
    <section class="chat-sec">
      <div class="container in">
        <a routerLink="/hub" class="back">← Journal Hub</a>
        <h1>Companion</h1>
        <p class="sub">A friendly space to talk. This is an AI companion, not a therapist, and it cannot diagnose.</p>
        <div class="box"><pq-companion-chat /></div>
        <p class="note">Messages are private and encrypted. You can view and delete what the companion remembers below the chat. For professional support, visit <a routerLink="/therapy">Therapy</a>.</p>
      </div>
    </section>
  `,
  styles: [`
    .chat-sec { padding-block: clamp(28px, 3.5vw, 50px) clamp(40px, 4vw, 60px); }
    .in { max-width: 1440px; padding-inline: clamp(20px, 8.3vw, 120px); }
    .back { font-size: .85rem; display: inline-flex; min-height: 44px; align-items: center; }
    h1 { margin: 0 0 10px; font-size: clamp(2rem, 2.5vw, 2.25rem); }
    .sub { margin: 0 0 20px; color: var(--muted); font-size: .9rem; }
    .box { max-width: 1200px; border: 1px solid var(--rose); border-radius: 20px; padding: clamp(16px, 2.2vw, 32px); background: #fff; }
    .note { margin: 18px 0 0; font-size: .8rem; color: var(--muted); max-width: 1200px; }
  `],
})
export class CompanionPage {}
