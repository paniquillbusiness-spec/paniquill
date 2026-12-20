'use client';

export async function parseApiError(res, fallback = 'Unexpected server error') {
  try {
    const text = await res.text();
    if (!text) return `${fallback} (HTTP ${res.status})`;
    try {
      const data = JSON.parse(text);
      const base = data.message || data.error || fallback;
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        const details = data.errors
          .map((e) => (e.path ? `${e.path}: ${e.message}` : e.message || String(e)))
          .join(' • ');
        return `${base} — ${details}`;
      }
      return `${base} (HTTP ${res.status})`;
    } catch {
      return `${text.slice(0, 220)} (HTTP ${res.status})`;
    }
  } catch {
    return `${fallback} (HTTP ${res.status})`;
  }
}
