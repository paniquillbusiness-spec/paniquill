import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Adds the login token to every API request. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

/** Only logged-in visitors can open the page; others are sent to /login and back. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.token() ? true : router.createUrlTree(['/login'], { queryParams: { next: state.url } });
};

/** Admin pages: the server also checks the role, this just keeps the UI tidy. */
export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .ensureUser()
    .pipe(map((u) => (u?.role === 'admin' || u?.role === 'staff' ? true : router.createUrlTree(['/']))));
};

/** Therapist portal: the server also checks the role. */
export const therapistGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .ensureUser()
    .pipe(map((u) => (u?.role === 'therapist' ? true : router.createUrlTree(['/']))));
};
