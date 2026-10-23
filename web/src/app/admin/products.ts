import { Component, inject, signal } from '@angular/core';
import { AdminApi } from './admin-api';
import { ImageUpload } from './image-upload';
import { rupees } from '../site';

const blank = () => ({ id: '', slug: '', name: '', tagline: '', description: '', price: 0, mrp: 0, stock: 0, images: [] as string[], active: true });

@Component({
  standalone: true,
  imports: [ImageUpload],
  template: `
    @if (!edit()) {
      <div class="adm-head"><h2>Products</h2><button type="button" class="btn btn--sm" (click)="open(null)">Add product</button></div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Shown</th><th></th></tr></thead>
          <tbody>
          @for (p of items(); track p.id) {
            <tr><td>{{ p.name }}<br><span class="muted">{{ p.slug }}</span></td>
              <td>{{ rupees(p.pricePaise) }}@if (p.mrpPaise > p.pricePaise) { <br><span class="muted">was {{ rupees(p.mrpPaise) }}</span> }</td>
              <td>{{ p.stock }}@if (p.stock < 5) { <span class="adm-pill adm-pill--warn">low</span> }</td>
              <td>{{ p.active ? 'Yes' : 'Hidden' }}</td>
              <td><button type="button" class="btn btn--sm btn--ghost" (click)="open(p)">Edit</button></td></tr>
          } @empty { <tr><td colspan="5" class="muted">No products yet.</td></tr> }
          </tbody>
        </table>
      </div>
    } @else {
      @let f = edit()!;
      <button type="button" class="back btn-link" (click)="edit.set(null)">← Back to products</button>
      <h2>{{ f.id ? 'Edit product' : 'New product' }}</h2>
      <form class="adm-form" (submit)="$event.preventDefault(); save()">
        <label class="field"><span>Name</span><input [value]="f.name" (input)="set('name', $any($event.target).value)" required maxlength="120"></label>
        <label class="field"><span>Web address ending (letters, numbers, dashes)</span><input [value]="f.slug" (input)="set('slug', $any($event.target).value)" required pattern="[a-z0-9-]+" maxlength="80"></label>
        <label class="field"><span>Tagline</span><input [value]="f.tagline" (input)="set('tagline', $any($event.target).value)" required></label>
        <label class="field"><span>Description</span><textarea [value]="f.description" (input)="set('description', $any($event.target).value)" required></textarea></label>
        <div class="two">
          <label class="field"><span>Price (rupees)</span><input type="number" min="0" step="1" [value]="f.price" (input)="set('price', +$any($event.target).value)" required></label>
          <label class="field"><span>Original price (rupees, same as price if no offer)</span><input type="number" min="0" step="1" [value]="f.mrp" (input)="set('mrp', +$any($event.target).value)" required></label>
          <label class="field"><span>Stock</span><input type="number" min="0" step="1" [value]="f.stock" (input)="set('stock', +$any($event.target).value)" required></label>
        </div>
        <label class="check"><input type="checkbox" [checked]="f.active" (change)="set('active', $any($event.target).checked)"> <span>Show in the shop</span></label>
        <div class="field"><span>Photos</span>
          <div class="adm-thumbs">
            @for (im of f.images; track im; let i = $index) {
              <figure><img [src]="im" alt=""><button type="button" class="btn btn--sm btn--ghost" (click)="removeImage(i)">Remove</button></figure>
            }
          </div>
        </div>
        <pq-image-upload label="Add a photo" (uploaded)="addImage($event)" />
        <div class="row">
          <button class="btn" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Save product' }}</button>
          <button class="btn btn--ghost" type="button" (click)="edit.set(null)">Cancel</button>
        </div>
      </form>
    }
  `,
})
export class ProductsAdmin {
  private readonly api = inject(AdminApi);
  readonly items = signal<any[]>([]);
  readonly edit = signal<ReturnType<typeof blank> | null>(null);
  readonly saving = signal(false);
  readonly rupees = rupees;
  constructor() { this.load(); }
  load() { this.api.get<any[]>('products').subscribe({ next: (r) => this.items.set(r), error: (e) => this.api.fail(e) }); }
  open(p: any | null) {
    this.edit.set(p ? { id: p.id, slug: p.slug, name: p.name, tagline: p.tagline, description: p.description, price: p.pricePaise / 100, mrp: p.mrpPaise / 100, stock: p.stock, images: [...(p.images ?? [])], active: p.active } : blank());
  }
  set(k: string, v: unknown) { this.edit.update((f) => ({ ...f!, [k]: v })); }
  addImage(url: string) { this.edit.update((f) => ({ ...f!, images: [...f!.images, url] })); }
  removeImage(i: number) { this.edit.update((f) => ({ ...f!, images: f!.images.filter((_, j) => j !== i) })); }
  save() {
    const f = this.edit()!;
    const body = { slug: f.slug.trim(), name: f.name.trim(), tagline: f.tagline.trim(), description: f.description.trim(), pricePaise: Math.round(f.price * 100), mrpPaise: Math.round(f.mrp * 100), stock: Math.round(f.stock), images: f.images, active: f.active };
    this.saving.set(true);
    const req = f.id ? this.api.patch(`products/${f.id}`, body) : this.api.post('products', body);
    req.subscribe({
      next: () => { this.saving.set(false); this.api.ok('Product saved.'); this.edit.set(null); this.load(); },
      error: (e) => { this.saving.set(false); this.api.fail(e); },
    });
  }
}
