import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth.service';
import { SlotPicker, istLabel } from '../booking/slot-picker.component';
import { PayService, Start } from '../pay.service';
import { BookingView, Therapist } from '../models';
import { SITE, rupees } from '../site';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, SlotPicker],
  template: `
    <section class="section section--peach">
      <div class="container stack">
        <nav class="crumbs small" aria-label="Breadcrumb"><a routerLink="/therapy">Therapy</a> / <a [routerLink]="['/therapy', slug]">{{ t()?.name || 'Therapist' }}</a> / Book a session</nav>
        <h1>Book a session</h1>
        @if (!t() && !loading()) {
          <div class="card card--white stack"><h2>We could not find that therapist</h2><a routerLink="/therapy" class="btn" style="justify-self:start">See all therapists</a></div>
        } @else if (t()) {
          @if (step() < 4) {
            <ol class="steps" aria-label="Booking steps">
              <li [class.on]="step() >= 1">1 Time</li><li [class.on]="step() >= 2">2 Your details</li><li [class.on]="step() >= 3">3 {{ type() === 'session' ? 'Pay' : 'Confirm' }}</li>
            </ol>
          }

          @if (step() === 4 && done()) {
            <div class="card card--white stack" role="status">
              <h2>{{ type() === 'discovery' ? 'Your discovery call is booked' : 'Your session is booked' }}</h2>
              <p><strong>{{ label(done()!.startsAt) }}</strong> with {{ t()!.name }}.</p>
              <p>We have emailed you the details. You will find the video call link under My sessions, and you can cancel free of charge up to 24 hours before.</p>
              <div class="row"><a class="btn" routerLink="/account/sessions">My sessions</a><a class="btn btn--ghost" routerLink="/therapy">Back to therapy</a></div>
            </div>
          } @else {
            <div class="cols">
              <div class="card card--white stack">
                @if (step() === 1) {
                  <h2>Choose a day and time</h2>
                  <div class="row" role="group" aria-label="Type of booking">
                    <button type="button" class="chip" [class.on]="type() === 'discovery'" [attr.aria-pressed]="type() === 'discovery'" [disabled]="!t()!.discoveryEnabled || discoveryUsed()" (click)="setType('discovery')">Free 15-min discovery call</button>
                    <button type="button" class="chip" [class.on]="type() === 'session'" [attr.aria-pressed]="type() === 'session'" [disabled]="!hasFee()" (click)="setType('session')">Full session (paid)</button>
                  </div>
                  @if (discoveryUsed()) { <p class="small muted">You have already booked your free discovery call with {{ t()!.name }}.</p> }
                  @if (!hasFee()) { <p class="small muted">Paid sessions with {{ t()!.name }} are not open for booking yet.</p> }
                  <pq-slot-picker [slug]="slug" [selected]="at()" (chosen)="at.set($event.startsAt)" />
                  <p class="small muted">Times come from the therapist's real availability. Shown in IST.</p>
                } @else if (step() === 2) {
                  <h2>Your details</h2>
                  <form class="form-grid" #f="ngForm" (ngSubmit)="step.set(3)">
                    <label class="field"><span>Full name</span><input name="name" [(ngModel)]="name" required minlength="2" autocomplete="name"></label>
                    <label class="field"><span>Phone</span><input type="tel" name="phone" [(ngModel)]="phone" required pattern="[0-9+\\s-]{10,15}" autocomplete="tel"></label>
                    <label class="check full"><input type="checkbox" name="adult" [(ngModel)]="adult" required> I am 18 or older and I understand this is a self-care support service, not an emergency service.</label>
                    <label class="check full"><input type="checkbox" name="consent" [(ngModel)]="consent" required> I agree to the <a routerLink="/terms" target="_blank">Terms</a> and <a routerLink="/privacy" target="_blank">Privacy Policy</a>, including the 24-hour cancellation rule.</label>
                    <div class="full row"><button class="btn btn--ghost" type="button" (click)="step.set(1)">Back</button><button class="btn" type="submit" [disabled]="f.invalid">Continue</button></div>
                  </form>
                } @else {
                  <h2>{{ type() === 'session' ? 'Review and pay' : 'Confirm your free call' }}</h2>
                  <p>{{ label(at()!) }} with {{ t()!.name }}</p>
                  @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
                  <div class="row"><button class="btn btn--ghost" type="button" (click)="step.set(2)" [disabled]="busy()">Back</button>
                    <button class="btn" type="button" (click)="submit()" [disabled]="busy()" [class.is-loading]="busy()">{{ type() === 'session' ? 'Pay ' + rupees(t()!.feePaise!) : 'Confirm booking' }}</button></div>
                  @if (type() === 'session') { <p class="small muted">Payments are processed securely by Razorpay. Your time is held for 15 minutes while you pay.</p> }
                }
              </div>
              <aside class="card card--white stack sum">
                <h3>Summary</h3>
                <p class="m0">{{ t()!.name }}</p>
                <p class="m0">{{ type() === 'discovery' ? 'Video call, 15 minutes' : 'Video session, ' + (t()!.sessionMinutes || 50) + ' minutes' }}</p>
                <p class="m0">Fee: {{ type() === 'discovery' ? 'Free' : (hasFee() ? rupees(t()!.feePaise!) : '—') }}</p>
                @if (at()) { <p class="m0"><strong>{{ label(at()!) }}</strong></p> }
                @if (step() === 1) { <button class="btn" type="button" [disabled]="!at()" (click)="step.set(2)">Continue</button> }
                <p class="small muted m0">Free cancellation up to 24 hours before.</p>
              </aside>
            </div>
          }
        } @else { <p class="muted">Loading…</p> }
      </div>
    </section>
  `,
  styles: [`
    .crumbs { margin: 0; } .small { font-size: .85rem; margin: 0; } .m0 { margin: 0; }
    .steps { list-style: none; display: flex; gap: 8px; padding: 0; margin: 0; flex-wrap: wrap; } .steps li { background: #fff; border-radius: 999px; padding: 6px 16px; font-size: .85rem; } .steps li.on { background: var(--sand); }
    .cols { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 24px; align-items: start; }
    .chip { min-height: 44px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--navy); background: transparent; color: var(--navy); font: inherit; font-size: .9rem; cursor: pointer; }
    .chip.on { background: var(--navy); color: #fff; } .chip:disabled { opacity: .5; cursor: not-allowed; } .chip:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
    @media (max-width: 860px) { .cols { grid-template-columns: minmax(0, 1fr); } }
  `],
})
export class TherapistBookPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly pay = inject(PayService);
  private readonly route = inject(ActivatedRoute);
  readonly slug = this.route.snapshot.paramMap.get('slug')!;
  readonly rupees = rupees; readonly label = istLabel;
  readonly t = signal<Therapist | null>(null);
  readonly loading = signal(true);
  readonly discoveryUsed = signal(false);
  readonly type = signal<'session' | 'discovery'>('session');
  readonly at = signal<string | null>(this.route.snapshot.queryParamMap.get('at'));
  readonly step = signal(1);
  readonly busy = signal(false); readonly error = signal('');
  readonly done = signal<{ startsAt: string } | null>(null);
  readonly hasFee = computed(() => (this.t()?.feePaise ?? 0) >= 100);
  name = ''; phone = ''; adult = false; consent = false;

  constructor() {
    const wanted = this.route.snapshot.queryParamMap.get('type');
    this.http.get<Therapist>(`${SITE.apiBase}/therapists/${this.slug}`).subscribe({
      next: (r) => {
        this.t.set(r); this.loading.set(false);
        this.type.set(wanted === 'discovery' || !((r.feePaise ?? 0) >= 100) ? 'discovery' : 'session');
        this.http.get<{ used: boolean }>(`${SITE.apiBase}/bookings/discovery/${r.id}`).subscribe((d) => {
          this.discoveryUsed.set(d.used);
          if (d.used && this.type() === 'discovery' && this.hasFee()) this.type.set('session');
        });
      },
      error: () => this.loading.set(false),
    });
    this.auth.ensureUser().subscribe((u) => { if (u && !this.name) this.name = u.name; });
  }

  setType(t: 'session' | 'discovery') { this.type.set(t); }

  submit() {
    this.busy.set(true); this.error.set('');
    const body = { therapistId: this.t()!.id, type: this.type(), startsAt: this.at() };
    this.http.post<{ booking?: BookingView } & Partial<Start>>(`${SITE.apiBase}/bookings`, body).subscribe({
      next: async (r) => {
        if (r.booking) { this.done.set({ startsAt: r.booking.startsAt }); this.step.set(4); this.busy.set(false); return; }
        const who = { name: this.name, phone: this.phone, email: this.auth.user()?.email ?? '' };
        try {
          const res = await this.pay.payStarted(r as Start, `${SITE.apiBase}/bookings/${r.bookingId}/verify`, who);
          if (res === 'paid') { this.done.set({ startsAt: this.at()! }); this.step.set(4); }
          else {
            // release the held time right away so it can be picked again
            this.http.post(`${SITE.apiBase}/bookings/${r.bookingId}/cancel`, {}).subscribe({ error: () => undefined });
            this.error.set(res === 'failed' ? 'Your payment did not go through, so nothing was charged. Please try again.' : 'Payment was not completed. Your time has been released; please choose it again to retry.');
            if (res === 'cancelled') this.step.set(1);
          }
        } catch (e) { this.error.set((e as Error).message); }
        this.busy.set(false);
      },
      error: (e) => { const m = e.error?.message; this.error.set((Array.isArray(m) ? m.join(', ') : m) || 'Something went wrong. Please try again.'); this.busy.set(false); if (e.status === 400) this.step.set(1); },
    });
  }
}
