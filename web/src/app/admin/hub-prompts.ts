import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApi } from './admin-api';

interface P { id: string; category: string; text: string; status: 'draft' | 'approved' | 'archived' }

/** Review the drafted reflection prompts. Members only ever see approved ones. */
@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="adm-head"><h2>Hub prompts</h2></div>
    <p class="muted">These reflection prompts were drafted for you. None are shown to members until you approve them. A licensed therapist should read them first. You can edit any prompt, add your own, or archive ones you don't want.</p>
    <p><strong>{{ count('approved') }}</strong> approved · {{ count('draft') }} drafts waiting · {{ count('archived') }} archived</p>

    <div class="row filters">
      <label class="field inline"><span>Category</span><select [ngModel]="cat()" (ngModelChange)="cat.set($event)"><option value="">All</option>@for (c of cats(); track c) { <option [value]="c">{{ c }}</option> }</select></label>
      <label class="field inline"><span>Status</span><select [ngModel]="st()" (ngModelChange)="st.set($event)"><option value="">All</option><option value="draft">Drafts</option><option value="approved">Approved</option><option value="archived">Archived</option></select></label>
      @if (count('draft')) {
        @if (confirmAll()) { <button type="button" class="btn btn--sm" (click)="approveAll()">Yes, approve {{ cat() ? 'all ' + cat() + ' drafts' : 'all drafts' }}</button><button type="button" class="btn btn--sm btn--ghost" (click)="confirmAll.set(false)">Cancel</button> }
        @else { <button type="button" class="btn btn--sm btn--ghost" (click)="confirmAll.set(true)">Approve all {{ cat() ? cat() + ' ' : '' }}drafts…</button> }
      }
    </div>

    <form class="card card--white stack add" (ngSubmit)="add()" #f="ngForm">
      <h3>Add your own prompt</h3>
      <div class="adm-form"><div class="two">
        <label class="field"><span>Category</span><select name="nc" [(ngModel)]="newCat" required>@for (c of cats(); track c) { <option [value]="c">{{ c }}</option> }</select></label>
        <label class="field"><span>Prompt</span><input name="nt" [(ngModel)]="newText" required minlength="5" maxlength="400"></label>
      </div></div>
      <button class="btn btn--sm" type="submit" [disabled]="f.invalid">Add as approved</button>
    </form>

    <ul class="list">
      @for (p of shown(); track p.id) {
        <li class="card card--white" [class.ok]="p.status === 'approved'" [class.off]="p.status === 'archived'">
          <p class="meta"><span class="tag">{{ p.category }}</span> <span class="st">{{ label(p.status) }}</span></p>
          @if (editing() === p.id) {
            <label class="sr-only" [for]="'e-' + p.id">Edit prompt</label>
            <textarea [id]="'e-' + p.id" rows="2" maxlength="400" [(ngModel)]="draft"></textarea>
            <div class="row"><button type="button" class="btn btn--sm" (click)="saveText(p)">Save</button><button type="button" class="btn btn--sm btn--ghost" (click)="editing.set('')">Cancel</button></div>
          } @else {
            <p class="txt">{{ p.text }}</p>
            <div class="row">
              @if (p.status !== 'approved') { <button type="button" class="btn btn--sm" (click)="set(p, 'approved')">Approve</button> }
              @if (p.status === 'approved') { <button type="button" class="btn btn--sm btn--ghost" (click)="set(p, 'draft')">Back to draft</button> }
              <button type="button" class="btn btn--sm btn--ghost" (click)="startEdit(p)">Edit</button>
              @if (p.status !== 'archived') { <button type="button" class="btn btn--sm btn--ghost" (click)="set(p, 'archived')">Archive</button> }
            </div>
          }
        </li>
      } @empty { <li class="muted">{{ loaded() ? 'Nothing here.' : 'Loading…' }}</li> }
    </ul>
  `,
  styles: [`
    .filters { align-items: flex-end; margin: 10px 0 18px; } .inline { min-width: 180px; }
    .add { max-width: 820px; margin-bottom: 20px; } .add h3 { margin: 0; }
    .list { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
    .list li { display: grid; gap: 8px; } .list li.ok { border-color: var(--sage); } .list li.off { opacity: .6; }
    .meta { margin: 0; display: flex; gap: 10px; align-items: center; } .st { font-size: .8rem; color: var(--muted); }
    .txt { margin: 0; font-family: var(--font-head); font-size: 1.1rem; color: var(--navy); }
  `],
})
export class HubPromptsAdmin {
  private readonly api = inject(AdminApi);
  readonly rows = signal<P[]>([]); readonly cats = signal<string[]>([]); readonly loaded = signal(false);
  readonly cat = signal(''); readonly st = signal('draft'); readonly editing = signal(''); readonly confirmAll = signal(false);
  newCat = ''; newText = ''; draft = '';
  readonly shown = computed(() => this.rows().filter((p) => (!this.cat() || p.category === this.cat()) && (!this.st() || p.status === this.st())));
  constructor() {
    this.api.get<string[]>('hub-prompts/categories').subscribe((c) => { this.cats.set(c); this.newCat = c[0] ?? ''; });
    this.load();
  }
  count(s: string) { return this.rows().filter((p) => p.status === s).length; }
  label(s: string) { return s === 'approved' ? 'Approved, live' : s === 'archived' ? 'Archived' : 'Draft, not shown'; }
  load() { this.api.get<P[]>('hub-prompts').subscribe({ next: (r) => { this.rows.set(r); this.loaded.set(true); }, error: (e) => this.api.fail(e) }); }
  set(p: P, status: P['status']) { this.api.patch(`hub-prompts/${p.id}`, { status }).subscribe({ next: () => { this.rows.update((l) => l.map((x) => (x.id === p.id ? { ...x, status } : x))); this.api.ok(status === 'approved' ? 'Approved. Members can now see it.' : 'Saved.'); }, error: (e) => this.api.fail(e) }); }
  startEdit(p: P) { this.draft = p.text; this.editing.set(p.id); }
  saveText(p: P) { this.api.patch(`hub-prompts/${p.id}`, { text: this.draft }).subscribe({ next: () => { this.rows.update((l) => l.map((x) => (x.id === p.id ? { ...x, text: this.draft } : x))); this.editing.set(''); this.api.ok('Prompt updated.'); }, error: (e) => this.api.fail(e) }); }
  add() { this.api.post('hub-prompts', { category: this.newCat, text: this.newText, status: 'approved' }).subscribe({ next: () => { this.newText = ''; this.api.ok('Prompt added and live.'); this.load(); }, error: (e) => this.api.fail(e) }); }
  approveAll() { this.api.post('hub-prompts/approve-all', { category: this.cat() || undefined }).subscribe({ next: () => { this.confirmAll.set(false); this.api.ok('Drafts approved.'); this.load(); }, error: (e) => this.api.fail(e) }); }
}
