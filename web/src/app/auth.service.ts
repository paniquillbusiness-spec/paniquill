import { Injectable, computed, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { AuthUser } from './models';
import { SITE } from './site';

const TOKEN_KEY = 'paniquill_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly user = signal<AuthUser | null>(null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly isTherapist = computed(() => this.user()?.role === 'therapist');
  readonly loggedIn = computed(() => !!this.token());
  readonly token = signal<string | null>(this.readToken());

  constructor(private readonly http: HttpClient) {
    // Deferred: the HTTP interceptor itself injects AuthService, so calling HttpClient while this constructor is still running would be a circular dependency.
    if (this.token()) queueMicrotask(() => this.ensureUser().subscribe());
  }

  signup(body: { name: string; email: string; password: string; consent: boolean }) {
    return this.http
      .post<{ accessToken: string; user: AuthUser }>(`${SITE.apiBase}/auth/signup`, body)
      .pipe(tap((r) => this.setSession(r.accessToken, r.user)));
  }

  googleLogin(credential: string) {
    return this.http
      .post<{ accessToken: string; user: AuthUser }>(`${SITE.apiBase}/auth/google`, { credential })
      .pipe(tap((r) => this.setSession(r.accessToken, r.user)));
  }

  login(body: { email: string; password: string }) {
    return this.http
      .post<{ accessToken: string; user: AuthUser }>(`${SITE.apiBase}/auth/login`, body)
      .pipe(tap((r) => this.setSession(r.accessToken, r.user)));
  }

  logout() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ }
    this.token.set(null);
    this.user.set(null);
  }

  /** Returns the current user, loading it from the API if we only have a token. */
  ensureUser(): Observable<AuthUser | null> {
    if (this.user()) return of(this.user());
    if (!this.token()) return of(null);
    return this.http.get<AuthUser>(`${SITE.apiBase}/auth/me`).pipe(
      tap((u) => this.user.set(u)),
      map((u) => u as AuthUser | null),
      catchError(() => {
        this.logout();
        return of(null);
      }),
    );
  }

  private setSession(token: string, user: AuthUser) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* storage unavailable */ }
    this.token.set(token);
    this.user.set(user);
  }

  private readToken(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  }
}
