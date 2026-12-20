'use strict';

/** Convert paise (integer) to rupee string: "₹1,299" */
function rupees(paise) {
  return '₹' + (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/** Paginate a Prisma query result */
function paginate(page, limit = 20) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  return { skip: (p - 1) * l, take: l, page: p, limit: l };
}

/** Build Prisma orderBy from sort query param: "name:asc" or "createdAt:desc" */
function parseSort(sort, allowed, defaultSort = { createdAt: 'desc' }) {
  if (!sort) return defaultSort;
  const [field, dir] = sort.split(':');
  if (!allowed.includes(field)) return defaultSort;
  return { [field]: dir === 'asc' ? 'asc' : 'desc' };
}

/** Safely parse JSON, return null on failure */
function safeJson(str) {
  try { return JSON.parse(str); } catch { return null; }
}

/** Slugify a string */
function slugify(str) {
  return str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Strip sensitive fields from a user object before sending to client */
function safeUser(user) {
  if (!user) return null;
  const { passwordHash, totpSecret, ...safe } = user;
  return safe;
}

module.exports = { rupees, paginate, parseSort, safeJson, slugify, safeUser };

