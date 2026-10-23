import { Component, inject, input, output, signal } from '@angular/core';
import { AdminApi } from './admin-api';

/** Choose an image, it is checked and stored by the server; emits the new /uploads/... address. */
@Component({
  selector: 'pq-image-upload',
  standalone: true,
  template: `
    <div class="field">
      <span>{{ label() }}</span>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" [attr.aria-label]="label()" (change)="pick($event)" [disabled]="busy()">
      <span class="hint">{{ busy() ? 'Uploading…' : 'JPG, PNG, WebP or GIF, up to 4 MB.' }}</span>
    </div>
  `,
})
export class ImageUpload {
  private readonly api = inject(AdminApi);
  readonly label = input('Image');
  readonly uploaded = output<string>();
  readonly busy = signal(false);
  pick(ev: Event) {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0];
    if (!f) return;
    this.busy.set(true);
    this.api.upload(f).subscribe({
      next: (r) => { this.busy.set(false); el.value = ''; this.uploaded.emit(r.url); },
      error: (e) => { this.busy.set(false); el.value = ''; this.api.fail(e); },
    });
  }
}
