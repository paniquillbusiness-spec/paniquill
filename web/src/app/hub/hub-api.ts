import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { SITE } from '../site';

/** Calls the Hub API; if the trial has ended (HTTP 402) it sends the person to the upgrade page. */
@Injectable({ providedIn: 'root' })
export class HubApi {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private guard<T>(o: Observable<T>) {
    return o.pipe(catchError((e: HttpErrorResponse) => { if (e.status === 402) this.router.navigateByUrl('/upgrade'); return throwError(() => e); }));
  }
  get<T>(path: string, params?: Record<string, string>) { return this.guard(this.http.get<T>(`${SITE.apiBase}/hub/${path}`, { params })); }
  post<T>(path: string, body: unknown) { return this.guard(this.http.post<T>(`${SITE.apiBase}/hub/${path}`, body)); }
  put<T>(path: string, body: unknown) { return this.guard(this.http.put<T>(`${SITE.apiBase}/hub/${path}`, body)); }
  delete<T>(path: string) { return this.guard(this.http.delete<T>(`${SITE.apiBase}/hub/${path}`)); }
}

export function apiMessage(e: HttpErrorResponse, fallback = 'Something went wrong. Please try again.') {
  const m = e.error?.message;
  return (Array.isArray(m) ? m.join(', ') : m) || fallback;
}
