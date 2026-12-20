'use strict';

const ADMIN_ROLES = new Set(['ADMIN', 'OWNER', 'STAFF', 'SUPER_ADMIN']);

/**
 * Cloudflare Turnstile CAPTCHA + honeypot protection for public forms.
 * - Authenticated admin/staff operators bypass CAPTCHA (e.g. raising tickets from Admin Panel).
 * - Always rejects bot submissions that fill hidden honeypot fields (`hp_field` / `website_hp`).
 * - Verifies Turnstile token whenever `TURNSTILE_SECRET_KEY` is configured (or fails closed in
 *   production when `TURNSTILE_ENFORCE_IN_PROD=true`).
 */
async function verifyCaptcha(req, res, next) {
  if (req.user) {
    const role = String(req.user.role || '').toUpperCase();
    if (req.user.principalType === 'admin' || ADMIN_ROLES.has(role)) {
      return next();
    }
  }

  // Honeypot trap for automated spam bots
  const hp = req.body?.hp_field || req.body?.website_hp;
  if (typeof hp === 'string' && hp.trim().length > 0) {
    return res.status(400).json({ message: 'Submission rejected.' });
  }

  const secret = process.env.TURNSTILE_SECRET_KEY || '';
  const enforceProd = process.env.NODE_ENV === 'production' && process.env.TURNSTILE_ENFORCE_IN_PROD === 'true';

  if (!secret) {
    if (enforceProd) {
      return res.status(503).json({ message: 'CAPTCHA verification is not configured.' });
    }
    return next();
  }

  // Test hook so automated security tests can assert missing/invalid CAPTCHA rejection
  const token = String(
    req.body?.captchaToken ||
    req.body?.['cf-turnstile-response'] ||
    req.headers['x-captcha-token'] ||
    ''
  ).trim();

  if (!token) {
    return res.status(400).json({ message: 'Please complete the CAPTCHA verification.' });
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (req.ip) body.set('remoteip', req.ip);

    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.success) {
      return res.status(403).json({ message: 'CAPTCHA verification failed. Please try again.' });
    }
    return next();
  } catch {
    return res.status(502).json({ message: 'Unable to verify CAPTCHA right now. Please try again.' });
  }
}

module.exports = { verifyCaptcha };
