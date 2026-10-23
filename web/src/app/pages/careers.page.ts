import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { SITE } from '../site';

interface Role { id: string; title: string; team: string; location: string; type: string; description: string }

/** Careers (Figma Redesign v2 "Careers" 3056:2039). Roles come from Admin > Careers. */
@Component({
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="hero">
      <div class="container">
        <p class="eyebrow-s">Join us</p>
        <h1>Careers at Paniquill</h1>
        <p class="lead">We are a small team building calm, careful tools for people living with anxiety. Roles are listed here when they open.</p>
        <div class="banner" aria-hidden="true"></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <h2>Open roles</h2>
        @for (r of roles(); track r.id) {
          <article class="role">
            <div><h3>{{ r.title }}</h3><p class="meta">{{ meta(r) }}</p>
              @if (open() === r.id && r.description) { <p class="desc">{{ r.description }}</p> }</div>
            <div class="role-btns">
              @if (r.description) { <button type="button" class="btn btn--ghost btn--sm" (click)="open.set(open() === r.id ? '' : r.id)" [attr.aria-expanded]="open() === r.id">{{ open() === r.id ? 'Hide role' : 'View role' }}</button> }
              <button type="button" class="btn btn--sm" (click)="applyFor(r)">Apply</button>
            </div>
          </article>
        } @empty {
          @if (loaded()) { <div class="none"><h3>No open roles right now</h3><p>You can still send a note below and we will keep it on file. Therapists can also reach us through the <a routerLink="/collaborate">collaboration form</a>.</p></div> }
          @else { <p class="muted">Loading…</p> }
        }
      </div>
    </section>

    <section class="section apply-sec" id="apply">
      <div class="container">
        <h2>Apply or say hello</h2>
        @if (sent()) {
          <p class="success" role="status">Thank you! We have your note and will write to you if there is a fit.</p>
        } @else {
          <form class="apply" (ngSubmit)="send()" #f="ngForm">
            <div class="two">
              <label class="field"><span>Full name</span><input name="name" [(ngModel)]="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Your name"></label>
              <label class="field"><span>Email</span><input name="email" type="email" [(ngModel)]="email" required autocomplete="email" placeholder="you@example.com"></label>
            </div>
            <label class="field"><span>Role you are interested in</span>
              <select name="role" [(ngModel)]="roleId"><option value="">General</option>@for (r of roles(); track r.id) { <option [value]="r.id">{{ r.title }}</option> }</select></label>
            <label class="field"><span>Resume or portfolio link (optional)</span><input name="link" type="url" [(ngModel)]="link" maxlength="300" placeholder="https://"></label>
            <label class="field"><span>A few words about you</span><textarea name="note" [(ngModel)]="note" required minlength="10" maxlength="3000" rows="5" placeholder="Tell us a little about yourself"></textarea></label>
            <label class="check"><input type="checkbox" name="consent" [(ngModel)]="consent" required><span>I agree to Paniquill storing my details to contact me about roles. (See our <a routerLink="/privacy">Privacy Policy</a>.)</span></label>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <button class="btn" type="submit" [disabled]="busy() || f.invalid" [class.is-loading]="busy()">Send application</button>
          </form>
        }
      </div>
    </section>
  `,
  styles: [`
    .hero { background: var(--peach); padding-block: clamp(40px, 4.4vw, 63px); }
    .eyebrow-s { margin: 0 0 8px; font-weight: 500; font-size: .75rem; text-transform: uppercase; color: #d4533b; }
    h1 { margin: 0 0 14px; font-size: clamp(2.2rem, 3.3vw, 3rem); }
    .hero .lead { margin: 0 0 24px; max-width: 640px; color: var(--navy); }
    .banner { border-radius: 20px; min-height: clamp(160px, 21vw, 300px); background: linear-gradient(135deg, #6c8bb0, #2f5586 60%, #1f4577); }
    h2 { font-size: clamp(1.8rem, 2.5vw, 2.25rem); margin: 0 0 22px; }
    .role { border: 1px solid var(--rose); border-radius: 16px; padding: 18px 22px; display: flex; justify-content: space-between; gap: 18px; align-items: center; margin-bottom: 14px; flex-wrap: wrap; }
    .role h3 { margin: 0; font-size: 1.2rem; } .meta { margin: 4px 0 0; font-size: .85rem; color: var(--muted); }
    .desc { margin: 12px 0 0; white-space: pre-wrap; max-width: 760px; }
    .role-btns { display: flex; gap: 10px; }
    .none { background: #f2e9e4; border-radius: 16px; padding: 20px 22px; } .none h3 { margin: 0 0 6px; font-size: 1.1rem; } .none p { margin: 0; font-size: .9rem; }
    .apply-sec { background: #faf6f3; }
    .apply { background: #fff; border-radius: 20px; padding: clamp(20px, 2.6vw, 32px); max-width: 720px; display: grid; gap: 14px; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .check { display: flex; gap: 10px; align-items: flex-start; font-size: .9rem; } .check input { width: 20px; height: 20px; flex: none; margin-top: 2px; }
    .apply .btn { justify-self: start; }
    @media (max-width: 600px) { .two { grid-template-columns: minmax(0, 1fr); } .role-btns { width: 100%; } .role-btns .btn { flex: 1; } }
  `],
})
export class CareersPage {
  private readonly http = inject(HttpClient);
  readonly roles = signal<Role[]>([]); readonly loaded = signal(false); readonly open = signal('');
  readonly busy = signal(false); readonly sent = signal(false); readonly error = signal('');
  name = ''; email = ''; roleId = ''; link = ''; note = ''; consent = false;
  constructor() { this.http.get<Role[]>(`${SITE.apiBase}/careers/roles`).subscribe({ next: (r) => { this.roles.set(r); this.loaded.set(true); }, error: () => this.loaded.set(true) }); }
  meta(r: Role) { return [r.team, r.location, r.type].filter(Boolean).join(' · '); }
  applyFor(r: Role) { this.roleId = r.id; document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' }); }
  send() {
    this.busy.set(true); this.error.set('');
    this.http.post(`${SITE.apiBase}/careers/apply`, { roleId: this.roleId || undefined, name: this.name, email: this.email, link: this.link || undefined, note: this.note, consent: this.consent }).subscribe({
      next: () => { this.busy.set(false); this.sent.set(true); },
      error: (e: HttpErrorResponse) => { this.busy.set(false); const m = e.error?.message; this.error.set((Array.isArray(m) ? m.join(', ') : m) || 'Could not send. Please try again.'); },
    });
  }
}
