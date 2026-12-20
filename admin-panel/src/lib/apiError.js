'use client';

export function emitAdminError(message) {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent('pq-admin-error', { detail: { message: String(message).trim() } }));
}

/**
 * Extracts the exact error message & validation field details from an API Response
 * and triggers the global admin error popup.
 */
export async function parseApiError(res, fallback = 'Unexpected server error') {
  let msg = `${fallback} (HTTP ${res.status})`;
  try {
    const text = await res.text();
    if (text) {
      try {
        const data = JSON.parse(text);
        const base = data.message || data.error || fallback;
        if (Array.isArray(data.errors) && data.errors.length > 0) {
          const details = data.errors
            .map((e) => (e.path ? `${e.path}: ${e.message}` : e.message || String(e)))
            .join(' • ');
          msg = `${base} — ${details}`;
        } else {
          msg = `${base} (HTTP ${res.status})`;
        }
      } catch {
        msg = `${text.slice(0, 220)} (HTTP ${res.status})`;
      }
    }
  } catch {
    // keep default msg
  }
  emitAdminError(msg);
  return msg;
}
