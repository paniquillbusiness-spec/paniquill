import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApi } from './admin-api';

interface Role { id?: string; title: string; team: string; location: string; type: string; description: string; active: boolean; sortOrder: number }
const blank = (): Role => ({ title: '', team: '', location: '', type: '', description: '', active: true, sortOrder: 0 });

/** Open roles shown on the public Careers page. Applications arrive in Admin > Messages. */
@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="adm-head"><h2>Careers</h2><button type="button" class="btn btn--sm" (click)="edit.set(blank())">Add a role</button></div>
    <p class="muted">Roles switched on here appear on the Careers page. Applications arrive in Messages.</p>

    @if (edit(); as r) {
      <form class="card card--white stack adm-form" (ngSubmit)="save(r)" #f="ngForm">
        <h3>{{ r.id ? 'Edit role' : 'New role' }}</h3>
        <label class="field"><span>Role title</span><input name="title" [(ngModel)]="r.title" required minlength="2" maxlength="120"></label>
        <div class="two">
          <label class="field"><span>Team</span><input name="team" [(ngModel)]="r.team" maxlength="80" placeholder="For example Content"></label>
          <label class="field"><span>Location</span><input name="location" [(ngModel)]="r.location" maxlength="80" placeholder="For example Remote, India"></label>
        </div>
        <div class="two">
          <label class="field"><span>Type</span><input name="type" [(ngModel)]="r.type" maxlength="60" placeholder="For example Part-time"></label>
          <label class="field"><span>Display order (smaller first)</span><input name="sortOrder" type="number" min="0" [(ngModel)]="r.sortOrder"></label>
        </div>
        <label class="field"><span>Description (shown when someone opens the role)</span><textarea name="description" rows="6" maxlength="4000" [(ngModel)]="r.description"></textarea></label>
        <label class="check"><input type="checkbox" name="active" [(ngModel)]="r.active"> Show on the Careers page</label>
        <div class="row"><button class="btn" type="submit" [disabled]="f.invalid">Save role</button><button class="btn btn--ghost" type="button" (click)="edit.set(null)">Cancel</button></div>
      </form>
    }

    <div class="table-wrap">
      <table class="adm-table">
        <thead><tr><th>Role</th><th>Details</th><th>Shown?</th><th><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          @for (r of rows(); track r.id) {
            <tr><td>{{ r.title }}</td><td>{{ details(r) }}</td><td>{{ r.active ? 'Yes' : 'No' }}</td>
              <td class="row"><button type="button" class="btn btn--sm btn--ghost" (click)="startEdit(r)">Edit</button>
                @if (confirmId() === r.id) { <button type="button" class="btn btn--sm btn--danger" (click)="remove(r)">Yes, delete</button> } @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirmId.set(r.id!)">Delete</button> }</td></tr>
          } @empty { <tr><td colspan="4" class="muted">No roles yet. The Careers page says there are no open roles and still lets people send a note.</td></tr> }
        </tbody>
      </table>
    </div>
  `,
  styles: [`.adm-form { max-width: 760px; margin-bottom: 24px; } .adm-form h3 { margin: 0; } .check { display: flex; gap: 10px; align-items: center; min-height: 44px; }`],
})
export class CareersAdmin {
  private readonly api = inject(AdminApi);
  readonly rows = signal<Role[]>([]); readonly edit = signal<Role | null>(null); readonly confirmId = signal('');
  readonly blank = blank;
  startEdit(r: Role) { this.edit.set({ ...r }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  constructor() { this.load(); }
  details(r: Role) { return [r.team, r.location, r.type].filter(Boolean).join(' · '); }
  load() { this.api.get<Role[]>('careers/roles').subscribe({ next: (r) => this.rows.set(r), error: (e) => this.api.fail(e) }); }
  save(r: Role) {
    const { id, ...body } = r;
    const call = id ? this.api.patch(`careers/roles/${id}`, body) : this.api.post('careers/roles', body);
    call.subscribe({ next: () => { this.edit.set(null); this.api.ok('Role saved.'); this.load(); }, error: (e) => this.api.fail(e) });
  }
  remove(r: Role) { this.api.del(`careers/roles/${r.id}`).subscribe({ next: () => { this.confirmId.set(''); this.api.ok('Role deleted.'); this.load(); }, error: (e) => this.api.fail(e) }); }
}
