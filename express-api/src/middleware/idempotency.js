'use strict';
const { cacheGet, cacheSet, acquireLock, releaseLock } = require('../lib/redis');

/**
 * Idempotency-Key middleware for critical mutations (orders, payments, refunds).
 * If a client sends `Idempotency-Key`, duplicate retries within 24h replay the exact
 * cached JSON response instead of double-charging or creating duplicate orders.
 */
function idempotent(scope = 'default', ttlSec = 24 * 3600) {
  return async (req, res, next) => {
    const rawKey = req.headers['idempotency-key'];
    if (!rawKey || typeof rawKey !== 'string') return next();

    const safeKey = rawKey.trim().slice(0, 128);
    if (!/^[a-zA-Z0-9._:-]{6,128}$/.test(safeKey)) {
      return res.status(400).json({ message: 'Invalid Idempotency-Key header format.' });
    }

    const actor = req.user?.id || req.ip || 'anon';
    const cacheKey = `idem:${scope}:${actor}:${safeKey}`;

    const cached = await cacheGet(cacheKey);
    if (cached) {
      res.setHeader('X-Idempotent-Replayed', 'true');
      return res.status(cached.status).json(cached.body);
    }

    const locked = await acquireLock(cacheKey, 30);
    if (!locked) {
      return res.status(409).json({ message: 'A request with this Idempotency-Key is already in progress.' });
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      const status = res.statusCode || 200;
      if (status >= 200 && status < 500) {
        cacheSet(cacheKey, { status, body }, ttlSec).catch(() => {});
      }
      releaseLock(cacheKey).catch(() => {});
      return originalJson(body);
    };

    res.on('close', () => {
      releaseLock(cacheKey).catch(() => {});
    });

    next();
  };
}

module.exports = { idempotent, idempotency: idempotent };
