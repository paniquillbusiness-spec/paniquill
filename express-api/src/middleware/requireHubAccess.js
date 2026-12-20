'use strict';
const prisma = require('../prisma');

const STAFF_BYPASS = new Set(['OWNER', 'ADMIN', 'SUPER_ADMIN']);

async function hasActiveHubAccess(userId, role) {
  if (STAFF_BYPASS.has(String(role || '').toUpperCase())) return true;
  if (!userId) return false;
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { trialEndsAt: true, planActiveUntil: true, role: true },
  });
  if (!u) return false;
  if (STAFF_BYPASS.has(String(u.role || '').toUpperCase())) return true;
  const now = Date.now();
  const subOk = Boolean(u.planActiveUntil && new Date(u.planActiveUntil).getTime() > now);
  const trialOk = Boolean(u.trialEndsAt && new Date(u.trialEndsAt).getTime() > now);
  return subOk || trialOk;
}

/**
 * Strict server-side Hub access gate.
 * Verifies live PostgreSQL trialEndsAt / planActiveUntil on every request so expired users
 * cannot bypass the frontend paywall. Never deletes any user data.
 */
async function requireHubAccess(req, res, next) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const ok = await hasActiveHubAccess(req.user.id, req.user.role);
    if (!ok) {
      return res.status(402).json({
        code: 'PLAN_REQUIRED',
        message: 'Your free trial or membership pass has ended. Renew your pass to continue using the Journal Hub — all your saved data is safe and waiting.',
        upgradeUrl: '/hub/upgrade',
      });
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireHubAccess, hasActiveHubAccess };
