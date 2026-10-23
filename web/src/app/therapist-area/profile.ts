import { Component, inject, signal } from '@angular/core';
import { TherapistApi } from './tapi';
import { rupees } from '../site';

@Component({
  standalone: true,
  template: `
    <div><h1>My profile</h1><p class="muted">This is what clients see on your public page</p></div>
    @if (f(); as p) {
      <form class="adm-form card card--white" (submit)="$event.preventDefault(); save()">
        <p class="muted small">Name: <strong>{{ p.name }}</strong>@if (p.feePaise) { · Fee: <strong>{{ rupees(p.feePaise) }}</strong> }. To change your name or fee, please contact the Paniquill team.</p>
        <label class="field"><span>Credentials</span><input [value]="p.credentials" (input)="set('credentials', $any($event.target).value)" maxlength="200"></label>
        @if (p.photoUrl) { <div class="adm-thumbs"><figure><img [src]="p.photoUrl" alt=""><button type="button" class="btn btn--sm btn--ghost" (click)="set('photoUrl', null)">Remove</button></figure></div> }
        <label class="field"><span>Photo</span><input type="file" accept="image/jpeg,image/png,image/webp" (change)="photo($event)"><span class="hint">JPG, PNG or WebP up to 4 MB.</span></label>
        <label class="field"><span>Photo description (for screen readers)</span><input [value]="p.photoAlt" (input)="set('photoAlt', $any($event.target).value)" maxlength="160"></label>
        <label class="field"><span>Short bio</span><textarea style="min-height:90px" [value]="p.shortBio" (input)="set('shortBio', $any($event.target).value)" maxlength="600"></textarea></label>
        <label class="field"><span>Full bio</span><textarea [value]="p.fullBio" (input)="set('fullBio', $any($event.target).value)" maxlength="8000"></textarea></label>
        <label class="field"><span>Qualifications</span><textarea style="min-height:90px" [value]="p.qualifications" (input)="set('qualifications', $any($event.target).value)" maxlength="4000"></textarea></label>
        <label class="field"><span>Areas of expertise</span><span class="hint">Separate with commas</span><input [value]="p.expertise" (input)="set('expertise', $any($event.target).value)"></label>
        <label class="field"><span>Languages</span><span class="hint">Separate with commas</span><input [value]="p.languages" (input)="set('languages', $any($event.target).value)"></label>
        <label class="field"><span>Standing video call link (Google Meet or Zoom)</span><span class="hint">Used for every session unless you add a different link to a specific session. Must start with https://</span>
          <input type="url" [value]="p.meetingLink" (input)="set('meetingLink', $any($event.target).value)" placeholder="https://meet.google.com/…"></label>
        <div><button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save profile' }}</button></div>
      </form>
    } @else { <p class="muted">Loading…</p> }
  `,
  styles: [`.small { font-size: .9rem; margin: 0; }`],
})
export class ProfilePage {
  private readonly api = inject(TherapistApi);
  readonly f = signal<any | null>(null);
  readonly saving = signal(false);
  readonly rupees = rupees;
  constructor() {
    this.api.get<any>('me').subscribe({
      next: (t) => this.f.set({ ...t, photoAlt: t.photoAlt ?? '', meetingLink: t.meetingLink ?? '', expertise: (t.expertise ?? []).join(', '), languages: (t.languages ?? []).join(', ') }),
      error: (e) => this.api.fail(e),
    });
  }
  set(k: string, v: unknown) { this.f.update((p) => ({ ...p, [k]: v })); }
  photo(ev: Event) {
    const el = ev.target as HTMLInputElement; const file = el.files?.[0]; if (!file) return;
    this.api.upload(file).subscribe({ next: (r) => { this.set('photoUrl', r.url); this.api.ok('Photo uploaded. Remember to save.'); }, error: (e) => this.api.fail(e) });
    el.value = '';
  }
  private list(s: string) { return s.split(',').map((x) => x.trim()).filter(Boolean); }
  save() {
    const p = this.f(); this.saving.set(true);
    const body = { credentials: p.credentials, shortBio: p.shortBio, fullBio: p.fullBio, qualifications: p.qualifications, expertise: this.list(p.expertise), languages: this.list(p.languages), photoUrl: p.photoUrl || null, photoAlt: p.photoAlt || null, meetingLink: p.meetingLink?.trim() || null };
    this.api.patch('me', body).subscribe({ next: () => { this.saving.set(false); this.api.ok('Profile saved.'); }, error: (e) => { this.saving.set(false); this.api.fail(e); } });
  }
}
