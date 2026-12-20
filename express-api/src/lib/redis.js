'use strict';
const Redis = require('ioredis');

const REDIS_URL = process.env.REDIS_URL || '';
const MAX_MEM_KEYS = 5000;

// Bounded in-memory fallback so the website/API NEVER crash if Redis is offline or unconfigured
const memStore = new Map();

function memCleanup() {
  if (memStore.size <= MAX_MEM_KEYS) return;
  const now = Date.now();
  for (const [k, v] of memStore.entries()) {
    if (v.exp && v.exp <= now) memStore.delete(k);
  }
  while (memStore.size > MAX_MEM_KEYS) {
    const firstKey = memStore.keys().next().value;
    memStore.delete(firstKey);
  }
}

let client = null;
let connected = false;
let loggedFallback = false;

function initRedis() {
  if (!REDIS_URL) {
    if (!loggedFallback && process.env.NODE_ENV !== 'test') {
      console.log('ℹ️  REDIS_URL not set — using resilient in-memory fallback for cache/locks/rate-limits.');
      loggedFallback = true;
    }
    return null;
  }
  if (client) return client;

  try {
    client = new Redis(REDIS_URL, {
      maxRetriesPerRequest: null, // required by BullMQ
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 500, 10000),
    });

    client.on('ready', () => {
      connected = true;
      if (process.env.NODE_ENV !== 'test') console.log('✅  Redis connected');
    });
    client.on('error', (err) => {
      connected = false;
      if (!loggedFallback && process.env.NODE_ENV !== 'test') {
        console.warn('⚠️  Redis unavailable, using in-memory fallback:', err.message);
        loggedFallback = true;
      }
    });
    client.on('close', () => {
      connected = false;
    });

    client.connect().catch(() => {
      connected = false;
    });
  } catch {
    client = null;
    connected = false;
  }
  return client;
}

initRedis();

function getRedis() {
  return connected && client ? client : null;
}

function getBullMQConnection() {
  if (!REDIS_URL) return null;
  return { url: REDIS_URL, maxRetriesPerRequest: null };
}

function isRedisConnected() {
  return Boolean(connected && client);
}

async function cacheGet(key) {
  const r = getRedis();
  if (r) {
    try {
      const raw = await r.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      // fall through
    }
  }
  const hit = memStore.get(key);
  if (!hit) return null;
  if (hit.exp && hit.exp <= Date.now()) {
    memStore.delete(key);
    return null;
  }
  return hit.val;
}

async function cacheSet(key, val, ttlSec = 300) {
  const r = getRedis();
  if (r) {
    try {
      await r.set(key, JSON.stringify(val), 'EX', ttlSec);
      return true;
    } catch {
      // fall through
    }
  }
  memCleanup();
  memStore.set(key, { val, exp: ttlSec > 0 ? Date.now() + ttlSec * 1000 : 0 });
  return true;
}

async function cacheDel(key) {
  const r = getRedis();
  if (r) {
    try {
      await r.del(key);
    } catch {
      // ignore
    }
  }
  memStore.delete(key);
}

async function cacheDelPrefix(prefix) {
  const r = getRedis();
  if (r) {
    try {
      let cursor = '0';
      do {
        const [next, keys] = await r.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = next;
        if (keys.length) await r.del(...keys);
      } while (cursor !== '0');
    } catch {
      // ignore
    }
  }
  for (const k of memStore.keys()) {
    if (k.startsWith(prefix)) memStore.delete(k);
  }
}

async function incrWithTtl(key, ttlSec) {
  const r = getRedis();
  if (r) {
    try {
      const count = await r.incr(key);
      if (count === 1) await r.expire(key, ttlSec);
      return count;
    } catch {
      // fall through
    }
  }
  const now = Date.now();
  const hit = memStore.get(key);
  if (!hit || (hit.exp && hit.exp <= now)) {
    memCleanup();
    memStore.set(key, { val: 1, exp: now + ttlSec * 1000 });
    return 1;
  }
  hit.val += 1;
  return hit.val;
}

async function acquireLock(key, ttlSec = 600) {
  const lockKey = `lock:${key}`;
  const r = getRedis();
  if (r) {
    try {
      const res = await r.set(lockKey, '1', 'EX', ttlSec, 'NX');
      return res === 'OK';
    } catch {
      // fall through
    }
  }
  const now = Date.now();
  const hit = memStore.get(lockKey);
  if (hit && hit.exp > now) return false;
  memCleanup();
  memStore.set(lockKey, { val: '1', exp: now + ttlSec * 1000 });
  return true;
}

async function releaseLock(key) {
  await cacheDel(`lock:${key}`);
}

async function revokeJti(jti, ttlSec = 7 * 24 * 3600) {
  if (!jti) return;
  await cacheSet(`sess:revoked:${jti}`, 1, ttlSec);
}

async function isJtiRevoked(jti) {
  if (!jti) return false;
  const hit = await cacheGet(`sess:revoked:${jti}`);
  return Boolean(hit);
}

module.exports = {
  getRedis,
  getBullMQConnection,
  isRedisConnected,
  cacheGet,
  cacheSet,
  cacheDel,
  cacheDelPrefix,
  incrWithTtl,
  acquireLock,
  releaseLock,
  revokeJti,
  isJtiRevoked,
};
