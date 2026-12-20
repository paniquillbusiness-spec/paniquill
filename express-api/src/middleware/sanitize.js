'use strict';

const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
// Fields that may legitimately contain raw password characters or sanitized rich HTML
const SKIP_TAG_STRIP_KEYS = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'confirmPassword',
  'body',
  'bodyHtml',
  'description',
  'fullBio',
]);

function stripDangerous(str) {
  return str
    .replace(/\0/g, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '');
}

function sanitizeValue(val, key = '', depth = 0) {
  if (depth > 12) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/\0/g, '');
    if (SKIP_TAG_STRIP_KEYS.has(key)) return cleaned;
    return stripDangerous(cleaned);
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeValue(item, key, depth + 1));
  }
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizeValue(v, k, depth + 1);
    }
    return out;
  }
  return val;
}

/**
 * Global input protection middleware:
 * - Blocks prototype pollution keys (__proto__, constructor, prototype)
 * - Strips null bytes and inline <script> / javascript: / event-handler payloads
 * - Preserves password fields untouched and allows blog rich-text fields (which use sanitize-html)
 */
function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
}

module.exports = { sanitizeInput, sanitizeValue };
