import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { ImageUpload } from './image-upload';
import { rupees } from '../site';

const blank = () => ({ id: '', name: '', credentials: '', photoUrl: null as string | null, photoAlt: '', yearsExperience: '' as string | number, expertise: '', languages: '', feeRupees: '' as string | number, sessionMinutes: '' as string | number, shortBio: '', fullBio: '', qualifications: '', active: true });

@Component({
  standalone: true,
  imports: [ImageUpload],
  template: `
    @if (!edit()) {
      <div class="adm-head"><h2>Therapists</h2><button type="button" class="btn btn--sm" (click)="open(null)">Add therapist</button></div>
      <p class="muted">Only add real therapists with their agreement. Nobody appears on the Therapy page until you add and switch them on.</p>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>Order</th><th>Name</th><th>Fee</th><th>Shown</th><th></th></tr></thead>
          <tbody>
          @for (t of items(); track t.id; let i = $index) {
            <tr><td><div class="row">
                <button type="button" class="btn btn--sm btn--ghost" [disabled]="i === 0" (click)="move(i, -1)" [attr.aria-label]="'Move ' + t.name + ' up'">↑</button>
                <button type="button" class="btn btn--sm btn--ghost" [disabled]="i === items().length - 1" (click)="move(i, 1)" [attr.aria-label]="'Move ' + t.name + ' down'">↓</button></div></td>
              <td>{{ t.name }}<br><span class="muted">{{ t.credentials }}</span></td>
              <td>{{ t.feePaise ? rupees(t.feePaise) : '—' }}</td>
              <td>{{ t.active ? 'Yes' : 'Hidden' }}</td>
              <td><div class="row">
                @if (t.userId) { <span class="adm-pill">Has login</span> }
                @else if (inviting() === t.id) {
                  <label class="sr-only" [for]="'em' + t.id">Login email for {{ t.name }}</label>
                  <input [id]="'em' + t.id" #em type="email" placeholder="their email" style="min-width:180px">
                  <button type="button" class="btn btn--sm" (click)="invite(t, em.value)">Send invite</button>
                  <button type="button" class="btn btn--sm btn--ghost" (click)="inviting.set('')">Cancel</button>
                } @else { <button type="button" class="btn btn--sm btn--ghost" (click)="inviting.set(t.id)">Create login</button> }
                <button type="button" class="btn btn--sm btn--ghost" (click)="open(t)">Edit</button>
                <button type="button" class="btn btn--sm btn--danger" (click)="remove(t)">Delete</button></div></td></tr>
          } @empty { <tr><td colspan="5" class="muted">No therapists added yet.</td></tr> }
          </tbody>
        </table>
      </div>
    } @else {
      @let f = edit()!;
      <button type="button" class="back btn-link" (click)="edit.set(null)">← Back to therapists</button>
      <h2>{{ f.id ? 'Edit therapist' : 'New therapist' }}</h2>
      <form class="adm-form" (submit)="$event.preventDefault(); save()">
        <label class="field"><span>Name</span><input [value]="f.name" (input)="set('name', $any($event.target).value)" required minlength="2" maxlength="80"></label>
        <label class="field"><span>Credentials</span><input [value]="f.credentials" (input)="set('credentials', $any($event.target).value)" maxlength="200"></label>
        @if (f.photoUrl) { <div class="adm-thumbs"><figure><img [src]="f.photoUrl" alt=""><button type="button" class="btn btn--sm btn--ghost" (click)="set('photoUrl', null)">Remove</button></figure></div> }
        <pq-image-upload label="Photo" (uploaded)="set('photoUrl', $event)" />
        <label class="field"><span>Photo description (for screen readers)</span><input [value]="f.photoAlt" (input)="set('photoAlt', $any($event.target).value)" maxlength="160"></label>
        <div class="two">
          <label class="field"><span>Years of experience</span><input type="number" min="0" max="70" [value]="f.yearsExperience" (input)="set('yearsExperience', $any($event.target).value)"></label>
          <label class="field"><span>Session fee (rupees)</span><input type="number" min="0" [value]="f.feeRupees" (input)="set('feeRupees', $any($event.target).value)"></label>
          <label class="field"><span>Session length (minutes)</span><input type="number" min="10" max="240" [value]="f.sessionMinutes" (input)="set('sessionMinutes', $any($event.target).value)"></label>
        </div>
        <label class="field"><span>Areas of expertise</span><span class="hint">Separate with commas</span><input [value]="f.expertise" (input)="set('expertise', $any($event.target).value)"></label>
        <label class="field"><span>Languages</span><span class="hint">Separate with commas</span><input [value]="f.languages" (input)="set('languages', $any($event.target).value)"></label>
        <label class="field"><span>Short bio</span><textarea style="min-height:80px" [value]="f.shortBio" (input)="set('shortBio', $any($event.target).value)" maxlength="600"></textarea></label>
        <label class="field"><span>Full bio</span><textarea [value]="f.fullBio" (input)="set('fullBio', $any($event.target).value)" maxlength="8000"></textarea></label>
        <label class="field"><span>Qualifications</span><textarea style="min-height:80px" [value]="f.qualifications" (input)="set('qualifications', $any($event.target).value)" maxlength="4000"></textarea></label>
        <label class="check"><input type="checkbox" [checked]="f.active" (change)="set('active', $any($event.target).checked)"> <span>Show on the Therapy page</span></label>
        <div class="row">
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save therapist' }}</button>
          <button class="btn btn--ghost" type="button" (click)="edit.set(null)">Cancel</button>
        </div>
      </form>
    }
  `,
})
export class TherapistsAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  readonly edit = signal<ReturnType<typeof blank> | null>(null);
  readonly saving = signal(false);
  readonly inviting = signal('');
  readonly rupees = rupees;
  constructor() { this.load(); }
  load() { this.api.get<any[]>('therapists').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  open(t: any | null) {
    this.edit.set(t ? { id: t.id, name: t.name, credentials: t.credentials ?? '', photoUrl: t.photoUrl, photoAlt: t.photoAlt ?? '', yearsExperience: t.yearsExperience ?? '', expertise: (t.expertise ?? []).join(', '), languages: (t.languages ?? []).join(', '), feeRupees: t.feePaise != null ? t.feePaise / 100 : '', sessionMinutes: t.sessionMinutes ?? '', shortBio: t.shortBio ?? '', fullBio: t.fullBio ?? '', qualifications: t.qualifications ?? '', active: t.active } : blank());
  }
  set(k: string, v: unknown) { this.edit.update((f) => ({ ...f!, [k]: v })); }
  private list(s: string) { return s.split(',').map((x) => x.trim()).filter(Boolean); }
  private num(v: string | number) { return v === '' || v == null ? null : Math.round(+v); }
  save() {
    const f = this.edit()!;
    const fee = this.num(f.feeRupees);
    const body: any = { name: f.name.trim(), credentials: f.credentials.trim(), photoUrl: f.photoUrl || null, photoAlt: f.photoAlt.trim() || null, yearsExperience: this.num(f.yearsExperience), expertise: this.list(f.expertise), languages: this.list(f.languages), feePaise: fee === null ? null : fee * 100, sessionMinutes: this.num(f.sessionMinutes), shortBio: f.shortBio, fullBio: f.fullBio, qualifications: f.qualifications, active: f.active };
    this.saving.set(true);
    (f.id ? this.api.patch(`therapists/${f.id}`, body) : this.api.post('therapists', body)).subscribe({
      next: () => { this.saving.set(false); this.api.ok('Therapist saved.'); this.edit.set(null); this.load(); },
      error: (e) => { this.saving.set(false); this.api.fail(e); },
    });
  }
  invite(t: any, email: string) {
    if (!email.trim()) return;
    this.api.post(`therapists/${t.id}/account`, { email: email.trim() }).subscribe({ next: () => { this.inviting.set(''); this.api.ok(`Invitation sent to ${email.trim()}. They choose their own password.`); this.load(); }, error: (e) => this.api.fail(e) });
  }
  move(i: number, d: number) {
    const l = [...this.items()]; const j = i + d;
    [l[i], l[j]] = [l[j], l[i]];
    this.items.set(l);
    this.api.post('therapists-reorder', { ids: l.map((t) => t.id) }).subscribe({ next: () => this.api.ok('Order saved.'), error: (e) => { this.api.fail(e); this.load(); } });
  }
  remove(t: any) {
    if (!confirm(`Delete ${t.name}? This cannot be undone.`)) return;
    this.api.del(`therapists/${t.id}`).subscribe({ next: () => { this.api.ok('Therapist deleted.'); this.load(); }, error: (e) => this.api.fail(e) });
  }
}
