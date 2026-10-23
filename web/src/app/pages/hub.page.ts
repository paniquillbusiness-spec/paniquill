import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Access } from '../models';
import { HubApi, apiMessage } from '../hub/hub-api';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="section section--peach">
      <div class="container stack">
        <h1>Journal Hub</h1>
        @if (access(); as a) {
          @if (a.status === 'trial') { <p class="notice">Your free trial is on: <strong>{{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left</strong>.</p> }
          @else if (a.status === 'active') { <p class="notice">Your plan is active for {{ a.daysLeft }} more day{{ a.daysLeft === 1 ? '' : 's' }}.</p> }
          @else { <div class="notice stack"><strong>Your free week has ended.</strong> Choose a plan to keep using the Hub tools.<a routerLink="/upgrade" class="btn" style="justify-self:start">See plans</a></div> }
        } @else if (error()) { <p class="error">We could not load your account. Please log in again.</p> }
      </div>
    </section>

    <section class="section">
      <div class="container stack stack--lg">
        <h2>Your tools</h2>
        <div class="grid grid--2">
          @for (t of tools; track t.name) {
            <a class="card tool stack" [routerLink]="t.link" [class.locked]="access() && !access()!.hasHubAccess">
              <h3>{{ t.name }}</h3><p>{{ t.text }}</p><span class="tag">{{ access() && !access()!.hasHubAccess ? 'Locked' : 'Open' }}</span>
            </a>
          }
        </div>
        <p class="muted">Your journal entries and check-ins are private to your account and stored encrypted. Staff cannot read them.</p>
      </div>
    </section>

    @if (access()?.hasHubAccess) {
      <section class="section section--cream">
        <div class="container container--narrow stack">
          <h2>Daily reminder</h2>
          <p>Get one gentle email a day, at the time you choose. You can switch it off any time, or with the link in each email.</p>
          <form class="card card--white stack" (ngSubmit)="saveReminder()">
            <label class="check"><input type="checkbox" name="on" [(ngModel)]="rEnabled"> Send me a daily reminder</label>
            <label class="field"><span>Time</span><input type="time" name="time" [(ngModel)]="rTime" required></label>
            @if (rMsg()) { <p [class]="rErr() ? 'error' : 'success'" role="status">{{ rMsg() }}</p> }
            <button class="btn" type="submit" style="justify-self:start">Save reminder</button>
          </form>
        </div>
      </section>
    }

    <section class="section center">
      <div class="container stack" style="justify-items:center"><h2>Prefer paper?</h2><a routerLink="/shop" class="btn">Shop the Anxiety Management Journal</a></div>
    </section>
  `,
  styles: [`.tool { text-decoration: none; justify-items: start; } .tool h3, .tool p { margin: 0; } .tool:hover { box-shadow: 0 8px 24px rgba(0,0,0,.08); } .locked { opacity: .6; }`],
})
export class HubPage {
  private readonly api = inject(HubApi);
  readonly access = signal<Access | null>(null); readonly error = signal(false);
  readonly rMsg = signal(''); readonly rErr = signal(false);
  rEnabled = false; rTime = '20:00'; private tz = 'Asia/Kolkata';
  readonly tools = [
    { name: 'Anxiety Meter Test', text: 'A 2-minute private check-in to understand your anxiety levels.', link: '/hub/anxiety-meter' },
    { name: 'Sample Journal Pages', text: 'Peek inside the 90-day journal and try a prompt.', link: '/hub/sample-pages' },
    { name: 'Reflection Prompts', text: 'One gentle question a day to write about.', link: '/hub/reflection-prompts' },
    { name: 'Your Companion', text: 'A gentle AI listener for how you feel. Not a therapist.', link: '/hub/companion' },
    { name: 'Mood Mirror', text: 'Name what you feel and watch your week take shape.', link: '/hub/mood-mirror' },
    { name: 'My Progress', text: 'See your check-ins and Anxiety Meter results over time.', link: '/hub/progress' },
  ];
  constructor() {
    try { this.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || this.tz; } catch { /* keep default */ }
    this.api.get<Access>('status').subscribe({
      next: (a) => { this.access.set(a); if (a.hasHubAccess) this.api.get<{ enabled: boolean; time: string }>('reminder').subscribe((r) => { this.rEnabled = r.enabled; this.rTime = r.time; }); },
      error: () => this.error.set(true),
    });
  }
  saveReminder() {
    this.api.put('reminder', { enabled: this.rEnabled, time: this.rTime, timezone: this.tz }).subscribe({
      next: () => { this.rErr.set(false); this.rMsg.set(this.rEnabled ? 'Reminder saved.' : 'Reminders are off.'); },
      error: (e: HttpErrorResponse) => { this.rErr.set(true); this.rMsg.set(apiMessage(e)); },
    });
  }
}
