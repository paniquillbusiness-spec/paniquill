import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

let API_URL = (process.env['API_URL'] || 'http://localhost:3000').replace(/\/+$/, '');
if (!/^https?:\/\//.test(API_URL)) API_URL = 'http://' + API_URL; // Render hands over just host:port
// Comma-separated list of your real domains, for example "paniquill.com,www.paniquill.com". On other hosts the site still works, but pages are built in the browser instead of on the server (no search-engine benefit).
const allowedHosts = (process.env['ALLOWED_HOSTS'] || 'localhost').split(',').map((h) => h.trim()).filter(Boolean);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', Number(process.env['TRUST_PROXY'] ?? 1));
const angularApp = new AngularNodeAppEngine({ allowedHosts });

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

/** Health check for the hosting platform. */
app.get('/healthz', (_req, res) => { res.type('text').send('ok'); });

/** The API and uploaded photos live in the API service; this server just passes those requests along. */
app.use(createProxyMiddleware({ target: API_URL, changeOrigin: false, xfwd: true, pathFilter: ['/api', '/uploads'] }));
/** Cookie-free visitor counting (Plausible or Umami). Off unless ANALYTICS_PROVIDER is set. No personal data, no cookies. */
app.get('/analytics-config.json', (_req, res) => {
  const provider = process.env['ANALYTICS_PROVIDER'] || '';
  const src = process.env['ANALYTICS_SRC'] || (provider === 'plausible' ? 'https://plausible.io/js/script.js' : '');
  const id = process.env['ANALYTICS_ID'] || '';
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(provider && src && id ? { provider, src, id } : {});
});
app.get('/robots.txt', (req, res) => {
  const site = (process.env['SITE_URL'] || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  res.type('text/plain').send(['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /account', 'Disallow: /hub', 'Disallow: /journal-hub', 'Disallow: /checkout', 'Disallow: /order', 'Disallow: /therapist-area', 'Disallow: /api/', '', `Sitemap: ${site}/sitemap.xml`, ''].join('\n'));
});
app.get('/sitemap.xml', (req, res, next) => {
  const host = req.get('host') ?? '';
  fetch(`${API_URL}/api/sitemap.xml`, { headers: { 'x-forwarded-host': host } })
    .then(async (r) => (r.ok ? res.type('application/xml').send(await r.text()) : next()))
    .catch(next);
});

/** Serve the built files (scripts, styles, images). Hashed files can be cached for a year; everything else for an hour. */
app.use(
  express.static(browserDistFolder, {
    index: false,
    redirect: false,
    setHeaders: (res, path) => {
      const hashed = /-[A-Z0-9]{8}\.(js|css)$/.test(path) || /media\//.test(path);
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : path.endsWith('ngsw.json') || path.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600');
    },
  }),
);

/** Everything else is built into a page on the server. */
app.use('/**', (req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () => console.log(`Paniquill web server listening on port ${port}`));
}

export const reqHandler = createNodeRequestHandler(app);
