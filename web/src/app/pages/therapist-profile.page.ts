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
      <section class="hero">
        <div class="container">
          <nav class="crumbs" aria-label="Breadcrumb"><a routerLink="/therapy">Therapy</a> <span aria-hidden="true">/</span> <span>{{ t()!.name }}</span></nav>
          <div class="top">
            @if (t()!.photoUrl) { <img class="photo" [src]="t()!.photoUrl" [alt]="t()!.photoAlt || t()!.name"> } @else { <div class="photo img-ph" aria-hidden="true">Photo coming soon</div> }
            <div class="info">
              <h1>{{ t()!.name }}</h1>
              @if (t()!.credentials) { <p class="cred">{{ t()!.credentials }}</p> }
              @if (t()!.expertise.length) { <ul class="tags">@for (e of t()!.expertise; track e) { <li>{{ e }}</li> }</ul> }
              @if (t()!.shortBio) { <p class="bio">{{ t()!.shortBio }}</p> }
              <ul class="facts">
                @if (t()!.languages.length) { <li><small>Languages</small><strong>{{ t()!.languages.join(', ') }}</strong></li> }
                @if (t()!.sessionMinutes) { <li><small>Session length</small><strong>{{ t()!.sessionMinutes }} minutes</strong></li> }
                @if (t()!.feePaise) { <li><small>Fee</small><strong>{{ rupees(t()!.feePaise!) }}</strong></li> }
                @if (t()!.yearsExperience !== null) { <li><small>Experience</small><strong>{{ t()!.yearsExperience }}+ years</strong></li> }
              </ul>
              <div class="row"><a class="btn" href="#slots" (click)="jump($event, 'slots')">Book a session</a><a class="btn btn--ghost" href="#discovery" (click)="jump($event, 'discovery')">Free 15-min discovery call</a></div>
            </div>
          </div>
        </div>
      </section>
      <section class="section">
        <div class="container stack stack--lg">
          <div class="stack about">
            @if (t()!.fullBio) { <h2>About {{ t()!.name }}</h2><p class="pre">{{ t()!.fullBio }}</p> }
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
    .hero { padding-block: 22px 10px; }
    .crumbs { font-size: .8rem; color: var(--muted); display: flex; gap: 6px; align-items: center; margin-bottom: 14px; }
    .crumbs a { color: var(--muted); text-decoration: none; min-height: 44px; display: inline-flex; align-items: center; } .crumbs a:hover { text-decoration: underline; }
    .top { display: grid; grid-template-columns: minmax(0, 392px) minmax(0, 1fr); gap: clamp(24px, 3.6vw, 52px); align-items: start; }
    .photo { width: 100%; aspect-ratio: 392/462; object-fit: cover; border-radius: 20px; }
    .info { display: grid; gap: 14px; justify-items: start; padding-top: 6px; }
    .info h1 { margin: 0; font-size: clamp(2rem, 2.5vw, 2.25rem); }
    .cred { margin: 0; color: var(--muted); }
    .bio { margin: 0; color: var(--navy); max-width: 560px; }
    .pre { white-space: pre-wrap; }
    .facts { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 12px; }
    .facts li { background: var(--peach); border-radius: 12px; padding: 10px 16px; display: grid; gap: 2px; min-width: 130px; }
    .facts small { font-size: .7rem; color: var(--muted); } .facts strong { font-size: .95rem; color: var(--navy); }
    .tags { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; padding: 0; margin: 0; }
    .tags li { background: var(--peach); border-radius: 999px; padding: 4px 14px; font-size: .8rem; font-weight: 500; }
    .about { max-width: 760px; }
    .cards { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 24px; align-items: start; }
    .cards .card, .expect { background: var(--peach); border-radius: var(--radius); padding: clamp(20px, 4vw, 32px); }
    .cards h2, .expect h2 { font-size: 1.6rem; margin: 0; }
    .badge { justify-self: start; background: var(--sand); border-radius: 999px; padding: 2px 12px; font-size: .8rem; font-weight: 500; }
    .cards ul { margin: 0; padding-left: 20px; } .small { font-size: .85rem; margin: 0; }
    .btn.disabled { opacity: .5; pointer-events: none; }
    @media (max-width: 860px) { .cards, .top { grid-template-columns: minmax(0, 1fr); } .photo { aspect-ratio: 4/3; } }
    small { font-size: .8rem; font-weight: 400; }
  `],
})
export class TherapistProfilePage {
  readonly rupees = rupees;
  readonly t = signal<Therapist | null>(null);
  readonly loading = signal(true);
  readonly at = signal<string | null>(null);
  private readonly seo = inject(SeoService);
  jump(e: Event, id: string) { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  constructor() {
    const slug = inject(ActivatedRoute).snapshot.paramMap.get('slug');
    inject(HttpClient).get<Therapist>(`${SITE.apiBase}/therapists/${slug}`).subscribe({
      next: (r) => { this.t.set(r); this.loading.set(false); this.seo.set({ title: r.name, description: r.shortBio, image: r.photoUrl }); },
      error: () => this.loading.set(false),
    });
  }
}
