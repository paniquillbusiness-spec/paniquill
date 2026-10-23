import { Component, ElementRef, ViewChild, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { SITE } from '../site';
import { HubApi, apiMessage } from './hub-api';

interface Msg { role: 'user' | 'assistant'; text: string; emotion?: string; safety?: boolean }
interface Mem { id: string; createdAt: string; text: string }

@Component({
  selector: 'pq-companion-chat',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="chat" [class.compact]="compact()">
      <p class="intro small msg">I'm your Paniquill Companion, an AI that listens without judgment. I'm not a therapist and I can't give medical advice.</p>
      <div class="log" #log role="log" aria-live="polite" aria-label="Conversation">
        @for (m of msgs(); track $index) {
          @if (m.safety) {
            <div class="safety" role="alert">
              <p>{{ m.text }}</p>
              @if (site.helpline.number) { <p><strong>{{ site.helpline.name }}:</strong> {{ site.helpline.number }}</p> }
              <p><strong>Please contact someone you trust now.</strong></p>
              <a routerLink="/therapy" class="btn btn--sm">Talk to a therapist</a>
            </div>
          } @else {
            <div class="msg" [class.me]="m.role === 'user'"><p>{{ m.text }}</p>@if (m.emotion && m.role === 'assistant' && m.emotion !== 'neutral') { <span class="emo">Sounds like: {{ m.emotion }}</span> }</div>
          }
        }
        @if (busy()) { <div class="msg"><p class="muted">…</p></div> }
      </div>
      @if (error()) { <p class="error small" role="alert">{{ error() }}</p> }
      <form class="send" (ngSubmit)="send()">
        <label class="sr-only" for="cmsg">Message</label>
        <textarea id="cmsg" name="m" [(ngModel)]="text" rows="2" maxlength="1500" placeholder="Write how you feel…" (keydown.enter)="onEnter($event)"></textarea>
        <button class="btn" type="submit" [disabled]="!text.trim() || busy()">Send</button>
      </form>
      <div class="row small">
        <button class="link-btn" type="button" (click)="fresh()">Start a new conversation</button>
        <button class="link-btn" type="button" (click)="toggleMem()">{{ showMem() ? 'Hide' : 'What you remember about me' }}</button>
      </div>
      @if (showMem()) {
        <div class="mem">
          <p class="small muted">These short notes help me remember you between chats. They are private, and you can delete them any time.</p>
          @if (!mems().length) { <p class="small">Nothing saved yet.</p> }
          @for (e of mems(); track e.id) { <p class="small item">{{ e.text }} <button class="link-btn" type="button" (click)="del(e.id)">Delete</button></p> }
          @if (mems().length) { <button class="link-btn small" type="button" (click)="delAll()">Delete everything the companion remembers</button> }
        </div>
      }
    </div>
  `,
  styles: [`
    .chat { display: grid; gap: 12px; } .small { font-size: .85rem; margin: 0; } .intro { color: var(--muted); }
    .log { display: grid; gap: 10px; max-height: 50vh; min-height: 160px; overflow-y: auto; padding: 4px; align-content: start; }
    .compact .log { max-height: 280px; }
    .msg { background: var(--peach); border-radius: 16px 16px 16px 4px; padding: 10px 14px; max-width: 88%; justify-self: start; } .msg p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .msg.me { background: var(--navy); color: #fff; border-radius: 16px 16px 4px 16px; justify-self: end; }
    .emo { display: block; font-size: .75rem; color: var(--muted); margin-top: 4px; }
    .safety { background: #fff4e0; border: 2px solid #c27a00; border-radius: 16px; padding: 14px 16px; display: grid; gap: 8px; } .safety p { margin: 0; }
    .send { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: end; } .send textarea { min-height: 52px; resize: none; }
    .mem { background: var(--cream); border-radius: 12px; padding: 12px 14px; display: grid; gap: 6px; } .item { display: flex; justify-content: space-between; gap: 10px; }
  `],
})
export class CompanionChatComponent {
  private readonly api = inject(HubApi);
  readonly compact = input(false);
  readonly site = SITE;
  readonly msgs = signal<Msg[]>([]); readonly busy = signal(false); readonly error = signal('');
  readonly showMem = signal(false); readonly mems = signal<Mem[]>([]);
  text = '';
  @ViewChild('log') log?: ElementRef<HTMLElement>;

  constructor() {
    this.api.get<{ role: 'user' | 'assistant'; text: string; emotion?: string }[]>('../companion/history').subscribe({
      next: (h) => { this.msgs.set(h.map((m) => ({ ...m, safety: m.emotion === 'safety' }))); this.scroll(); },
      error: () => this.error.set('The companion is not available right now.'),
    });
  }
  private scroll() { setTimeout(() => { const l = this.log?.nativeElement; if (l) l.scrollTop = l.scrollHeight; }, 30); }
  onEnter(e: Event) { const k = e as KeyboardEvent; if (!k.shiftKey) { e.preventDefault(); this.send(); } }
  send() {
    const t = this.text.trim(); if (!t || this.busy()) return;
    this.text = ''; this.error.set(''); this.busy.set(true);
    this.msgs.update((l) => [...l, { role: 'user', text: t }]); this.scroll();
    this.api.post<{ reply: string; emotion: string; safety: boolean }>('../companion/chat', { message: t }).subscribe({
      next: (r) => { this.msgs.update((l) => [...l, { role: 'assistant', text: r.reply, emotion: r.emotion, safety: r.safety }]); this.busy.set(false); this.scroll(); },
      error: (e: HttpErrorResponse) => { this.error.set(e.status === 429 ? 'You are sending messages very quickly. Please wait a moment.' : apiMessage(e)); this.busy.set(false); },
    });
  }
  fresh() { this.api.post('../companion/new', {}).subscribe(() => { this.msgs.set([]); if (this.showMem()) this.loadMem(); }); }
  toggleMem() { this.showMem.set(!this.showMem()); if (this.showMem()) this.loadMem(); }
  private loadMem() { this.api.get<Mem[]>('../companion/memory').subscribe((m) => this.mems.set(m)); }
  del(id: string) { this.api.delete(`../companion/memory/${id}`).subscribe(() => this.mems.update((l) => l.filter((x) => x.id !== id))); }
  delAll() { this.api.delete('../companion/memory').subscribe(() => { this.mems.set([]); this.msgs.set([]); }); }
}
