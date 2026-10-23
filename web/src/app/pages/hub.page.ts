import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Access } from '../models';
import { AuthService } from '../auth.service';
import { HubApi, apiMessage } from '../hub/hub-api';
import { HttpErrorResponse } from '@angular/common/http';

/** Journal Hub home (Figma Redesign v2 "Hub Home" 3060:1798). */
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="container hub">
      <h1>Hi {{ firstName() }}</h1>
      <p class="sub">What would you like to do today?</p>

      @if (access(); as a) {
        <div class="plan" [class.ended]="!a.hasHubAccess">
          @if (a.status === 'trial') { <h2>Free trial: {{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left</h2><p>Enjoy every Hub tool. Choose a plan any time to keep going.</p> }
          @else if (a.status === 'active') { <h2>Plan active: {{ a.daysLeft }} day{{ a.daysLeft === 1 ? '' : 's' }} left</h2><p>Thank you for being here.</p> }
          @else { <h2>Your free week has ended</h2><p>Choose a plan to keep using the Hub tools.</p> }
          <a routerLink="/upgrade" class="btn">See plans</a>
        </div>
      } @else if (error()) { <p class="error">We could not load your account. Please log in again.</p> }

      @if (access()?.hasHubAccess && prompt()) {
        <div class="today">
          <p class="eyebrow-s">Today's reflection</p>
          <h2>{{ prompt() }}</h2>
          <a routerLink="/hub/reflection-prompts" class="btn">Write now</a>
        </div>
      }

      <ul class="tiles">
        @for (t of tools; track t.name) {
          <li><a [routerLink]="t.link" [class.locked]="access() && !access()!.hasHubAccess">
            <span class="dot" [style.background]="t.color" aria-hidden="true"></span>
            <span class="txt"><strong>{{ t.name }}</strong><small>{{ t.text }}</small></span>
            <span class="arr" aria-hidden="true">→</span>
          </a></li>
        }
      </ul>
      <p class="priv">Your journal entries and check-ins are private to your account and stored encrypted. Staff cannot read them.</p>

      @if (access()?.hasHubAccess) {
        <form class="remind" (ngSubmit)="saveReminder()">
          <h2>Daily reminder</h2>
          <p>Get one gentle email a day, at the time you choose. Switch it off any time, or with the link in each email.</p>
          <div class="r-row">
            <label class="check"><input type="checkbox" name="on" [(ngModel)]="rEnabled"> Send me a daily reminder</label>
            <label class="field t"><span>Time</span><input type="time" name="time" [(ngModel)]="rTime" required></label>
            <button class="btn" type="submit">Save reminder</button>
          </div>
          @if (rMsg()) { <p [class]="rErr() ? 'error' : 'success'" role="status">{{ rMsg() }}</p> }
        </form>
      }
    </section>
  `,
  styles: [`
    .hub { padding-block: clamp(28px, 3.5vw, 50px) clamp(40px, 4vw, 60px); padding-inline: clamp(20px, 8.3vw, 120px); max-width: 1440px; }
    h1 { margin: 0 0 10px; font-size: clamp(2rem, 2.5vw, 2.25rem); }
    .sub { margin: 0 0 24px; color: var(--muted); }
    .plan { background: var(--sand); border-radius: 20px; padding: 24px 24px; display: grid; gap: 8px; justify-items: start; max-width: 1200px; }
    .plan.ended { background: var(--rose); }
    .plan h2 { margin: 0; font-size: 1.3rem; } .plan p { margin: 0 0 8px; font-size: .85rem; color: var(--navy); }
    .today { margin-top: 30px; border: 1px solid var(--rose); border-radius: 20px; padding: 24px; display: grid; gap: 10px; justify-items: start; max-width: 1200px; }
    .eyebrow-s { margin: 0; font-weight: 500; font-size: .7rem; text-transform: uppercase; color: #d4533b; }
    .today h2 { margin: 0; font-size: 1.3rem; }
    .tiles { list-style: none; margin: 30px 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 16px; max-width: 1200px; }
    .tiles a { display: flex; align-items: center; gap: 14px; background: var(--peach); border-radius: 14px; padding: 12px 16px; text-decoration: none; min-height: 58px; transition: background .15s, transform .15s; }
    .tiles a:hover { background: var(--rose); transform: translateY(-2px); }
    .tiles a.locked { opacity: .6; }
    .dot { width: 36px; height: 36px; border-radius: 50%; flex: none; }
    .txt { flex: 1; display: grid; } .txt strong { font-family: var(--font-head); font-size: .95rem; } .txt small { font-size: .75rem; color: var(--navy); }
    .arr { color: #d4533b; }
    .priv { margin: 18px 0 0; font-size: .8rem; color: var(--muted); }
    .remind { margin-top: 40px; background: var(--cream); border-radius: 20px; padding: 24px; display: grid; gap: 10px; max-width: 1200px; }
    .remind h2 { margin: 0; font-size: 1.3rem; } .remind p { margin: 0; font-size: .9rem; color: var(--navy); }
    .r-row { display: flex; gap: 20px; flex-wrap: wrap; align-items: flex-end; }
    .check { display: flex; gap: 10px; align-items: center; min-height: 44px; } .check input { width: 20px; height: 20px; }
    .t { width: 160px; } .t input { background: #fff; }
    @media (max-width: 860px) { .tiles { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class HubPage {
  private readonly api = inject(HubApi);
  private readonly auth = inject(AuthService);
  readonly access = signal<Access | null>(null); readonly error = signal(false);
  readonly prompt = signal('');
  readonly rMsg = signal(''); readonly rErr = signal(false);
  rEnabled = false; rTime = '20:00'; private tz = 'Asia/Kolkata';
  readonly tools = [
    { name: 'Anxiety Meter', text: 'A private 7-question check-in', link: '/hub/anxiety-meter', color: '#f3d5c7' },
    { name: 'Sample Journal Pages', text: 'Peek inside the 90-day journal', link: '/hub/sample-pages', color: '#f3cfa0' },
    { name: 'Reflection Prompts', text: 'Write privately, with a timer', link: '/hub/reflection-prompts', color: '#c9cbea' },
    { name: 'Mood Mirror', text: 'Track how you feel each day', link: '/hub/mood-mirror', color: '#f3d5c7' },
    { name: 'Companion chat', text: 'Talk to Paniquill Companion (AI)', link: '/hub/companion', color: '#f3cfa0' },
    { name: 'My progress', text: 'See your check-ins over time', link: '/hub/progress', color: '#c9cbea' },
  ];
  firstName() { return (this.auth.user()?.name ?? '').split(' ')[0] || 'there'; }
  constructor() {
    try { this.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || this.tz; } catch { /* keep default */ }
    this.auth.ensureUser().subscribe();
    this.api.get<Access>('status').subscribe({
      next: (a) => {
        this.access.set(a);
        if (!a.hasHubAccess) return;
        this.api.get<{ enabled: boolean; time: string }>('reminder').subscribe((r) => { this.rEnabled = r.enabled; this.rTime = r.time; });
        this.api.get<{ prompt: string }>('prompts/today').subscribe((r) => this.prompt.set(r.prompt));
      },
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
