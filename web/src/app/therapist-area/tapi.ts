import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SITE } from '../site';

@Injectable({ providedIn: 'root' })
export class TherapistApi {
  private readonly http = inject(HttpClient);
  readonly msg = signal<{ ok: boolean; text: string } | null>(null);
  private u(p: string) { return `${SITE.apiBase}/therapist/${p}`; }
  get<T>(p: string) { return this.http.get<T>(this.u(p)); }
  post<T>(p: string, b: unknown = {}) { return this.http.post<T>(this.u(p), b); }
  patch<T>(p: string, b: unknown) { return this.http.patch<T>(this.u(p), b); }
  put<T>(p: string, b: unknown) { return this.http.put<T>(this.u(p), b); }
  del<T>(p: string) { return this.http.delete<T>(this.u(p)); }
  upload(file: File) { const f = new FormData(); f.append('file', file); return this.http.post<{ url: string }>(`${SITE.apiBase}/admin/upload`, f); }
  ok(text: string) { this.msg.set({ ok: true, text }); setTimeout(() => this.msg.set(null), 4000); }
  fail(e: any) { const m = e?.error?.message; this.msg.set({ ok: false, text: (Array.isArray(m) ? m.join(', ') : m) || 'Something went wrong. Please try again.' }); }
}
