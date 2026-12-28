// Server side: call the Express API directly under /api. Browser side: call /api, which Next.js proxies.
const RAW_API = process.env.API_URL || 'http://localhost:4000';
const SERVER_API = /^https?:\/\//.test(RAW_API) ? RAW_API : `https://${RAW_API}`;

function withApiPrefix(path) {
  if (!path) return '/api';
  if (path.startsWith('/api/') || path === '/api') return path;
  const p = path.startsWith('/') ? path : '/' + path;
  // Auth, Plans, Search, Account, and Bookings sub-routes (/bookings/my, /bookings/:id/reschedule) go directly to core /api
  if (
    p.startsWith('/auth/') ||
    p === '/auth' ||
    p.startsWith('/plans') ||
    p.startsWith('/search') ||
    p.startsWith('/account') ||
    p.startsWith('/settings') ||
    p.startsWith('/bookings/')
  ) {
    return '/api' + p;
  }
  return '/api/sf' + p;
}

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : '';
}

async function ensureCsrf() {
  let tok = readCookie('pq_csrf');
  if (tok) return tok;
  try {
    const r = await fetch('/api/auth/csrf', { credentials: 'include' });
    const d = await r.json().catch(() => ({}));
    return d.csrfToken || readCookie('pq_csrf') || '';
  } catch {
    return '';
  }
}

export async function api(path, { cookie, revalidate = 60, ...init } = {}) {
  const res = await fetch(SERVER_API + withApiPrefix(path), {
    ...init,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(init.headers || {}) },
    ...(cookie ? { cache: 'no-store' } : { next: { revalidate } }),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} failed with ${res.status}`);
  return res.json();
}

export async function safeApi(path, fallback, opts) {
  try {
    return (await api(path, opts)) ?? fallback;
  } catch (e) {
    console.error(e.message);
    return fallback;
  }
}

export const DEFAULT_PUBLIC_SETTINGS = {
  seller_name: 'Paniquill',
  site_email: 'support@paniquill.com',
  site_phone: '',
  support_hours: 'Mon–Sat, 10am–6pm IST',
  helpline_name: 'Tele-MANAS',
  helpline_number: '14416 / 1800-891-4416',
};

export async function getPublicSettings() {
  const data = await safeApi('/api/settings/public', DEFAULT_PUBLIC_SETTINGS, { revalidate: 0 });
  return { ...DEFAULT_PUBLIC_SETTINGS, ...(data || {}) };
}

let refreshPromise = null;
async function trySilentRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

// Browser helper used by client components.
export async function call(path, { method = 'GET', body, _retried = false } = {}) {
  const upper = method.toUpperCase();
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (upper !== 'GET' && upper !== 'HEAD') {
    const csrf = await ensureCsrf();
    if (csrf) headers['x-csrf-token'] = csrf;
  }
  const url = withApiPrefix(path);
  const res = await fetch(url, {
    method: upper,
    credentials: 'include',
    cache: 'no-store',
    headers: Object.keys(headers).length ? headers : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !_retried && !url.includes('/auth/login') && !url.includes('/auth/refresh') && !url.includes('/auth/logout')) {
    const refreshed = await trySilentRefresh();
    if (refreshed) return call(path, { method, body, _retried: true });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    err.code = data.code || null;
    err.data = data;
    throw err;
  }
  return data;
}

export const rupees = (paise) => '₹' + Math.round((Number(paise) || 0) / 100).toLocaleString('en-IN');
