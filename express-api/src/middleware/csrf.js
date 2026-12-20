'use strict';
const crypto = require('crypto');

const CSRF_COOKIE = 'pq_csrf';

function issueCsrfToken(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false, // readable by frontend JS for double-submit header
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return token;
}

/**
 * Double-submit CSRF protection for state-changing auth routes.
 * Requires matching `pq_csrf` cookie and `x-csrf-token` header.
 */
function requireCsrf(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || typeof headerToken !== 'string') {
    return res.status(403).json({ message: 'Missing CSRF token.' });
  }
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ message: 'Invalid CSRF token.' });
  }
  next();
}

module.exports = { CSRF_COOKIE, issueCsrfToken, requireCsrf };
