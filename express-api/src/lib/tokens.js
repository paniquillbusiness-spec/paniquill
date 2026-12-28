'use strict';
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const authStore = require('./authStore');
const { revokeJti, isJtiRevoked, cacheGet, cacheSet } = require('./redis');

const ACCESS_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-jwt-secret-change-me');
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-refresh-secret-change-me');
if (process.env.NODE_ENV === 'production' && (ACCESS_SECRET.length < 32 || REFRESH_SECRET.length < 32)) {
  throw new Error('FATAL: JWT_SECRET and JWT_REFRESH_SECRET must be >= 32 characters in production.');
}
const ACCESS_EXPIRES = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

function issueAccess(user, expiresInOverride) {
  return jwt.sign(
    {
      sub: user.id,
      jti: uuidv4(),
      sv: user.sessionVersion || 1,
      pt: user.principalType || 'user',
      email: user.email,
      role: user.role,
      staffRole: user.staffRole || null,
      emailVerified: Boolean(user.emailVerified),
    },
    ACCESS_SECRET,
    { expiresIn: expiresInOverride || ACCESS_EXPIRES }
  );
}

async function issueRefresh(userId, sessionVersion = 1) {
  return jwt.sign(
    { sub: userId, jti: uuidv4(), sv: sessionVersion },
    REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );
}

async function rotateRefresh(token) {
  try {
    const payload = jwt.verify(token, REFRESH_SECRET);
    if (payload.jti && (await isJtiRevoked(payload.jti))) {
      // Allow a 10-second grace window for concurrent tab/StrictMode refreshes using the same jti
      const grace = await cacheGet(`refresh:grace:${payload.jti}`).catch(() => null);
      if (grace && grace.accessToken && grace.refreshToken && grace.user) {
        return grace;
      }
      // Refresh token reuse outside grace window — revoke all sessions for this user immediately
      if (typeof authStore.bumpSessionVersion === 'function') {
        await authStore.bumpSessionVersion(payload.sub).catch(() => {});
      }
      throw Object.assign(new Error('Refresh token reuse detected. Please log in again.'), { status: 401 });
    }
    const user = await authStore.findUserById(payload.sub);
    if (!user) throw Object.assign(new Error('User not found'), { status: 401 });
    if (payload.sv && user.sessionVersion && payload.sv !== user.sessionVersion) {
      throw Object.assign(new Error('Session revoked'), { status: 401 });
    }
    const accessToken = issueAccess(user);
    const refreshToken = await issueRefresh(user.id, user.sessionVersion || 1);
    if (payload.jti) {
      await Promise.all([
        revokeJti(payload.jti, 7 * 24 * 3600),
        cacheSet(`refresh:grace:${payload.jti}`, { accessToken, refreshToken, user }, 10).catch(() => {}),
      ]);
    }
    return { accessToken, refreshToken, user };
  } catch (err) {
    if (err.status === 401) throw err;
    throw Object.assign(new Error('Invalid or expired refresh token'), { status: 401 });
  }
}

function setAccessCookie(res, token) {
  res.cookie('pq_access', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000, // 15 minutes
    path: '/',
  });
}

function setRefreshCookie(res, token) {
  res.cookie('pq_refresh', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/api/auth',
  });
}

function clearAuthCookies(res) {
  res.clearCookie('pq_access', { path: '/' });
  res.clearCookie('pq_refresh', { path: '/api/auth' });
}

module.exports = {
  issueAccess,
  issueRefresh,
  rotateRefresh,
  setAccessCookie,
  setRefreshCookie,
  clearAuthCookies,
};
