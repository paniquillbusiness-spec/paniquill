'use strict';
const { incrWithTtl } = require('../lib/redis');

const WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10); // 15 min
const MAX = parseInt(process.env.RATE_LIMIT_MAX || '200', 10);
const AUTH_MAX = parseInt(process.env.AUTH_RATE_LIMIT_MAX || '12', 10);

/**
 * Distributed Redis-backed rate limiter with automatic in-memory fallback.
 * Never crashes if Redis is offline.
 */
function makeRedisLimiter(bucket, windowMs, max, message) {
  const ttlSec = Math.max(1, Math.ceil(windowMs / 1000));
  return async (req, res, next) => {
    if (process.env.NODE_ENV === 'test' && req.headers['x-test-ratelimit'] !== '1') {
      return next();
    }
    const id = req.user?.id || req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `rl:${bucket}:${id}`;
    try {
      const count = await incrWithTtl(key, ttlSec);
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - count)));
      if (count > max) {
        return res.status(429).json({ message });
      }
      return next();
    } catch {
      return next();
    }
  };
}

/** General API rate limiter — 200 req / 15 min per IP */
const globalRateLimit = makeRedisLimiter('global', WINDOW_MS, MAX, 'Too many requests, please try again later.');

/** Strict auth rate limiter — 12 req / 15 min (login, register, password reset) */
const authRateLimit = makeRedisLimiter('auth', WINDOW_MS, AUTH_MAX, 'Too many authentication attempts. Please wait before trying again.');

/** Payment endpoints — 30 req / 15 min */
const paymentRateLimit = makeRedisLimiter('payment', WINDOW_MS, 30, 'Too many payment requests. Please slow down.');

/** Admin bulk ops — 120 req / 15 min */
const adminRateLimit = makeRedisLimiter('admin', WINDOW_MS, 120, 'Admin rate limit exceeded.');

/** Public write forms (contact, reviews, newsletter) — 20 req / 15 min */
const writeRateLimit = makeRedisLimiter('write', WINDOW_MS, 20, 'Too many submissions. Please try again shortly.');

module.exports = {
  makeRedisLimiter,
  globalRateLimit,
  authRateLimit,
  paymentRateLimit,
  adminRateLimit,
  writeRateLimit,
};
