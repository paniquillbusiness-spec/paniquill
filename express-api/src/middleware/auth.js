'use strict';
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const authStore = require('../lib/authStore');
const { isJtiRevoked } = require('../lib/redis');

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-jwt-secret-change-me');
if (process.env.NODE_ENV === 'production' && (!JWT_SECRET || JWT_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET must be set and at least 32 characters in production.');
}

/**
 * Verifies the JWT from HttpOnly session cookie (preferred) or Authorization Bearer header.
 * Enforces sessionVersion check so password resets immediately revoke all prior sessions.
 * Derives req.user.id exclusively from the verified server session.
 */
async function authenticate(req, res, next) {
  let token = null;

  // 1. Explicit Authorization: Bearer header takes priority (used by Admin & Therapist portals)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7);
  }

  // 2. Otherwise use HttpOnly session cookie scoped by route family so admin & customer sessions never collide on localhost
  if (!token && req.cookies) {
    const isAdminRoute = String(req.originalUrl || '').startsWith('/api/admin');
    if (isAdminRoute) {
      token = req.cookies.pq_admin_access || req.cookies.pq_access || null;
    } else {
      token = req.cookies.pq_access || req.cookies.pq_admin_access || null;
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.jti && (await isJtiRevoked(payload.jti))) {
      return res.status(401).json({ message: 'Session has been revoked. Please log in again.' });
    }
    if (payload.pt === 'admin') {
      const admin = await prisma.adminUser.findUnique({
        where: { id: payload.sub },
        select: { active: true, sessionVersion: true },
      });
      if (!admin || !admin.active || (payload.sv && admin.sessionVersion !== payload.sv)) {
        return res.status(401).json({ message: 'Admin session has been revoked or deactivated.' });
      }
    } else if (payload.sv) {
      const currentSv = await authStore.getSessionVersion(payload.sub);
      if (currentSv !== null && payload.sv !== currentSv) {
        return res.status(401).json({ message: 'Session has been revoked. Please log in again.' });
      }
    }
    req.user = {
      id: payload.sub,
      jti: payload.jti || null,
      principalType: payload.pt || 'user',
      email: payload.email,
      role: payload.role,
      staffRole: payload.staffRole || null,
      emailVerified: Boolean(payload.emailVerified),
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired.', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ message: 'Invalid token.' });
  }
}

/**
 * Optional auth — attaches req.user if valid session is present, never rejects.
 */
async function optionalAuth(req, _res, next) {
  let token = req.cookies?.pq_access || null;
  if (!token) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) token = authHeader.slice(7);
  }

  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const currentSv = payload.sv ? await authStore.getSessionVersion(payload.sub) : null;
      if (currentSv === null || !payload.sv || payload.sv === currentSv) {
        req.user = {
          id: payload.sub,
          email: payload.email,
          role: payload.role,
          staffRole: payload.staffRole || null,
          emailVerified: Boolean(payload.emailVerified),
        };
      }
    } catch {
      // ignore invalid token in optional auth
    }
  }
  next();
}

/**
 * Middleware to gate sensitive Journal Hub features until emailVerified === true.
 */
function requireVerifiedEmail(req, res, next) {
  if (!req.user?.emailVerified) {
    return res.status(403).json({
      message: 'Please verify your email address before accessing this feature.',
      code: 'EMAIL_VERIFICATION_REQUIRED',
    });
  }
  next();
}

module.exports = { authenticate, optionalAuth, requireVerifiedEmail };
