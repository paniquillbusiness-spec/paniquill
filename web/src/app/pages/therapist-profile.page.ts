import { Component, inject, signal } from '@angular/core';
import { SeoService } from '../seo.service';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SlotPicker } from '../booking/slot-picker.component';
import { Therapist } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [RouterLink, SlotPicker],
  template: `
    @if (loading()) { <section class="section"><p class="container center muted">Loading…</p></section> }
    @else if (!t()) {
      <section class="section"><div class="container center stack"><h1>We could not find that therapist</h1><a routerLink="/therapy" class="btn">See all therapists</a></div></section>
    } @else {
      <section class="section section--peach">
        <div class="container split">
          <div class="stack">
            <a routerLink="/therapy" class="small back">← All therapists</a>
            <h1>{{ t()!.name }}</h1>
            @if (t()!.credentials) { <p class="lead">{{ t()!.credentials }}</p> }
            <ul class="facts">
              @if (t()!.yearsExperience !== null) { <li>{{ t()!.yearsExperience }}+ years of experience</li> }
              @if (t()!.languages.length) { <li>Speaks {{ t()!.languages.join(', ') }}</li> }
              <li>{{ t()!.sessionMode }} sessions{{ t()!.sessionMinutes ? ' · ' + t()!.sessionMinutes + ' min' : '' }}{{ t()!.feePaise ? ' · ' + rupees(t()!.feePaise!) : '' }}</li>
            </ul>
            <div class="row"><a class="btn" href="#slots">Book a session</a><a class="btn btn--ghost" href="#discovery">Free 15-min discovery call</a></div>
            @if (t()!.expertise.length) { <ul class="tags">@for (e of t()!.expertise; track e) { <li>{{ e }}</li> }</ul> }
          </div>
          @if (t()!.photoUrl) { <img class="photo" [src]="t()!.photoUrl" [alt]="t()!.photoAlt || t()!.name"> } @else { <div class="photo img-ph" aria-hidden="true">Photo coming soon</div> }
        </div>
      </section>
      <section class="section">
        <div class="container stack stack--lg">
          <div class="stack about">
            <h2>About {{ t()!.name }}</h2>
            <p>{{ t()!.fullBio || t()!.shortBio }}</p>
            @if (t()!.qualifications) { <h3>Qualifications</h3><p>{{ t()!.qualifications }}</p> }
          </div>
          <div class="cards" id="slots">
            <div class="card stack">
              <h2>Pick a date and time</h2>
              @if (t()!.feePaise !== null && t()!.feePaise! >= 100) {
                <pq-slot-picker [slug]="t()!.slug" (chosen)="at.set($event.startsAt)" />
                <div><a class="btn" [class.disabled]="!at()" [attr.aria-disabled]="!at()" [routerLink]="at() ? ['/therapy', t()!.slug, 'book'] : null" [queryParams]="at() ? { type: 'session', at: at() } : null">Book full session</a></div>
                @if (!at()) { <p class="small muted">Choose a time above to continue.</p> }
              } @else {
                <p class="muted">Paid sessions with {{ t()!.name }} will open for booking soon. You can still book a free discovery call.</p>
              }
            </div>
            <div class="card stack" id="discovery">
              <span class="badge">Free</span>
              <h2>15-minute discovery call</h2>
              <p>A short, no-pressure video chat to see if you and this therapist feel like a good fit before booking a full session.</p>
              <ul><li>15 minutes, free</li><li>Video call from your account</li><li>No payment needed</li><li>Cancel free up to 24 hours before</li></ul>
              <div><a class="btn" [routerLink]="['/therapy', t()!.slug, 'book']" [queryParams]="{ type: 'discovery' }">Book discovery call</a></div>
            </div>
          </div>
          <div class="card expect stack">
            <h2>What to expect</h2>
            <p>1. Pick a time that suits you. 2. Pay securely online (discovery calls are free). 3. Join the video call from your account under My sessions. Free cancellation up to 24 hours before.</p>
            <p class="small muted">This is a self-care support service, not an emergency service. If you are in crisis, please contact someone you trust or a local helpline now.</p>
          </div>
        </div>
      </section>
    }
  `,
  styles: [`
    .facts { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
    .tags { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; }
    .tags li { background: #fff; border-radius: 999px; padding: 4px 14px; font-size: .85rem; }
    .photo { width: 100%; max-height: 520px; aspect-ratio: 4/5; object-fit: cover; border-radius: var(--radius); }
    .about { max-width: 760px; }
    .cards { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 24px; align-items: start; }
    .cards .card, .expect { background: var(--peach); border-radius: var(--radius); padding: clamp(20px, 4vw, 32px); }
    .badge { justify-self: start; background: var(--sand); border-radius: 999px; padding: 2px 12px; font-size: .8rem; font-weight: 500; }
    .cards ul { margin: 0; padding-left: 20px; } .small { font-size: .85rem; margin: 0; }
    .btn.disabled { opacity: .5; pointer-events: none; }
    @media (max-width: 860px) { .cards { grid-template-columns: minmax(0, 1fr); } }
    small { font-size: .8rem; font-weight: 400; }
  `],
})
export class TherapistProfilePage {
  readonly rupees = rupees;
  readonly t = signal<Therapist | null>(null);
  readonly loading = signal(true);
  readonly at = signal<string | null>(null);
  private readonly seo = inject(SeoService);
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug');
    inject(HttpClient).get<Therapist>(`${SITE.apiBase}/therapists/${slug}`).subscribe({
      next: (r) => { this.t.set(r); this.loading.set(false); this.seo.set({ title: r.name, description: r.shortBio, image: r.photoUrl }); },
      error: () => this.loading.set(false),
    });
  }
}
