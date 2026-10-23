import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SITE } from '../site';

/** Small helper used by every admin screen: talks to /api/admin/... and keeps a friendly message for saves/errors. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  readonly msg = signal<{ ok: boolean; text: string } | null>(null);
  private url(p: string) { return `${SITE.apiBase}/admin/${p}`; }
  get<T>(p: string) { return this.http.get<T>(this.url(p)); }
  post<T>(p: string, b: unknown) { return this.http.post<T>(this.url(p), b); }
  patch<T>(p: string, b: unknown) { return this.http.patch<T>(this.url(p), b); }
  put<T>(p: string, b: unknown) { return this.http.put<T>(this.url(p), b); }
  del<T>(p: string) { return this.http.delete<T>(this.url(p)); }
  upload(file: File) { const f = new FormData(); f.append('file', file); return this.http.post<{ url: string }>(this.url('upload'), f); }
  ok(text: string) { this.msg.set({ ok: true, text }); setTimeout(() => this.msg.set(null), 4000); }
  fail(e: any) {
    if (e?.status === 403) { this.msg.set({ ok: false, text: 'Your team role does not include this section. Ask the owner if you need access.' }); return; }
    const m = e?.error?.message;
    this.msg.set({ ok: false, text: (Array.isArray(m) ? m.join(', ') : m) || 'Something went wrong. Please try again.' });
  }
}
