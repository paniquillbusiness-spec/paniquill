import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Public pages are built on the server so Google and social previews can read them.
 * Anything private (accounts, Journal Hub, admin, checkout, therapist area) is built in the browser only:
 * it depends on the signed-in person, and it must never be cached or shown to a search engine.
 */
const privatePaths = [
  'checkout', 'order/*', 'account', 'account/*', 'journal-hub', 'upgrade', 'hub', 'hub/*',
  'therapist-area', 'therapist-area/*', 'admin', 'admin/*', 'therapy/*/book', 'login', 'signup',
  'forgot-password', 'reset-password', 'newsletter/*',
];

export const serverRoutes: ServerRoute[] = [
  ...privatePaths.map((path): ServerRoute => ({ path, renderMode: RenderMode.Client })),
  { path: '**', renderMode: RenderMode.Server } as ServerRoute,
];
