import { provideServerRendering, withRoutes } from '@angular/ssr';
import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { HttpInterceptorFn, withFetch, withInterceptors, provideHttpClient } from '@angular/common/http';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

/** While building a page on the server, "/api/..." must point at the real API address. */
const serverApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/')) return next(req);
  let base = (process.env['API_URL'] || 'http://localhost:3000').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) base = 'http://' + base;
  const headers: Record<string, string> = {};
  if (process.env['SSR_SECRET']) headers['x-ssr-secret'] = process.env['SSR_SECRET'];
  return next(req.clone({ url: base + req.url, setHeaders: headers }));
};

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideHttpClient(withFetch(), withInterceptors([serverApiInterceptor]))],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
