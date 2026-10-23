import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AdminApi } from './admin-api';
import { ImageUpload } from './image-upload';

const blank = () => ({ id: '', title: '', slug: '', category: 'General', coverImage: '' as string | null, coverAlt: '', excerpt: '', body: '', status: 'draft' as 'draft' | 'published', seoTitle: '', seoDescription: '' });

@Component({
  standalone: true,
  imports: [DatePipe, ImageUpload],
  template: `
    @if (!edit()) {
      <div class="adm-head"><h2>Blog posts</h2><button type="button" class="btn btn--sm" (click)="open(null)">Write a post</button></div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Updated</th><th></th></tr></thead>
          <tbody>
          @for (p of items(); track p.id) {
            <tr><td>{{ p.title }}</td><td>{{ p.category }}</td>
              <td><span class="adm-pill" [class.adm-pill--warn]="p.status === 'draft'">{{ p.status }}</span></td>
              <td>{{ p.updatedAt | date: 'mediumDate' }}</td>
              <td><div class="row"><button type="button" class="btn btn--sm btn--ghost" (click)="open(p)">Edit</button>
                <button type="button" class="btn btn--sm btn--danger" (click)="remove(p)">Delete</button></div></td></tr>
          } @empty { <tr><td colspan="5" class="muted">No posts yet.</td></tr> }
          </tbody>
        </table>
      </div>
    } @else {
      @let f = edit()!;
      <button type="button" class="back btn-link" (click)="edit.set(null)">← Back to posts</button>
      <h2>{{ f.id ? 'Edit post' : 'New post' }}</h2>
      <form class="adm-form" (submit)="$event.preventDefault(); save()">
        <label class="field"><span>Title</span><input [value]="f.title" (input)="set('title', $any($event.target).value)" required minlength="3" maxlength="160"></label>
        <div class="two">
          <label class="field"><span>Category</span><input [value]="f.category" (input)="set('category', $any($event.target).value)" maxlength="60"></label>
          <label class="field"><span>Status</span>
            <select (change)="set('status', $any($event.target).value)">
              <option value="draft" [selected]="f.status === 'draft'">Draft (not public)</option>
              <option value="published" [selected]="f.status === 'published'">Published</option>
            </select></label>
        </div>
        <label class="field"><span>Short summary</span><textarea style="min-height:80px" [value]="f.excerpt" (input)="set('excerpt', $any($event.target).value)" maxlength="400"></textarea></label>
        @if (f.coverImage) { <div class="adm-thumbs"><figure><img [src]="f.coverImage" alt=""><button type="button" class="btn btn--sm btn--ghost" (click)="set('coverImage', null)">Remove</button></figure></div> }
        <pq-image-upload label="Cover photo" (uploaded)="set('coverImage', $event)" />
        <label class="field"><span>Cover photo description (for screen readers)</span><input [value]="f.coverAlt" (input)="set('coverAlt', $any($event.target).value)" maxlength="160"></label>
        <label class="field"><span>Article</span><span class="hint">Write in Markdown: # Heading, ## Smaller heading, **bold**, *italic*, - list item, [text](https://link), ![description](/uploads/photo.png)</span>
          <textarea style="min-height:320px" [value]="f.body" (input)="set('body', $any($event.target).value)" maxlength="60000"></textarea></label>
        <div class="two">
          <label class="field"><span>Search title (optional)</span><input [value]="f.seoTitle" (input)="set('seoTitle', $any($event.target).value)" maxlength="70"></label>
          <label class="field"><span>Search description (optional)</span><input [value]="f.seoDescription" (input)="set('seoDescription', $any($event.target).value)" maxlength="170"></label>
        </div>
        <div class="row">
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save post' }}</button>
          <button class="btn btn--ghost" type="button" (click)="edit.set(null)">Cancel</button>
        </div>
      </form>
    }
  `,
})
export class BlogAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  readonly edit = signal<ReturnType<typeof blank> | null>(null);
  readonly saving = signal(false);
  constructor() { this.load(); }
  load() { this.api.get<any[]>('blog').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  open(p: any | null) {
    this.edit.set(p ? { id: p.id, title: p.title, slug: p.slug, category: p.category, coverImage: p.coverImage, coverAlt: p.coverAlt ?? '', excerpt: p.excerpt, body: p.body, status: p.status, seoTitle: p.seoTitle ?? '', seoDescription: p.seoDescription ?? '' } : blank());
  }
  set(k: string, v: unknown) { this.edit.update((f) => ({ ...f!, [k]: v })); }
  save() {
    const f = this.edit()!;
    const body: any = { title: f.title.trim(), category: f.category.trim() || 'General', coverImage: f.coverImage || null, coverAlt: f.coverAlt.trim() || null, excerpt: f.excerpt, body: f.body, status: f.status, seoTitle: f.seoTitle.trim() || null, seoDescription: f.seoDescription.trim() || null };
    if (f.id) body.slug = f.slug;
    this.saving.set(true);
    (f.id ? this.api.patch(`blog/${f.id}`, body) : this.api.post('blog', body)).subscribe({
      next: () => { this.saving.set(false); this.api.ok(f.status === 'published' ? 'Post saved and published.' : 'Draft saved.'); this.edit.set(null); this.load(); },
      error: (e) => { this.saving.set(false); this.api.fail(e); },
    });
  }
  remove(p: any) {
    if (!confirm(`Delete "${p.title}"? This cannot be undone.`)) return;
    this.api.del(`blog/${p.id}`).subscribe({ next: () => { this.api.ok('Post deleted.'); this.load(); }, error: (e) => this.api.fail(e) });
  }
}
