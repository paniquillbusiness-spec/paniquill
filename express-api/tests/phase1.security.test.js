'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

process.env.NODE_ENV = 'test';
const app = require('../src/server');
const redis = require('../src/lib/redis');
const tokens = require('../src/lib/tokens');
const { sanitizeValue } = require('../src/middleware/sanitize');
const { requireRole, requireStaffRole, requirePermission, requireSelf } = require('../src/middleware/rbac');
const { makeRedisLimiter } = require('../src/middleware/rateLimit');
const { idempotent } = require('../src/middleware/idempotency');

let server;
let baseUrl;

function req(method, urlPath, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : null;
    const opts = {
      method,
      headers: {
        ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...headers,
      },
    };
    const r = http.request(`${baseUrl}${urlPath}`, opts, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(data); } catch {}
        resolve({ status: res.statusCode, headers: res.headers, text: data, json });
      });
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('1. Health endpoint & hardened security headers', async () => {
  const res = await req('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
  assert.ok(['connected', 'fallback'].includes(res.json.db));
  assert.ok(['connected', 'memory-fallback'].includes(res.json.redis));
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('2. Input sanitizer blocks XSS, null bytes & prototype pollution while preserving passwords', () => {
  const dirty = JSON.parse(
    '{"name":"<b>Dinesh</b><script>alert(1)</script>\\u0000","note":"javascript:evil()","password":"P@ss<script>123!","__proto__":{"polluted":true},"nested":{"constructor":{"x":1},"ok":"safe"}}'
  );
  const clean = sanitizeValue(dirty);
  assert.equal(clean.name.includes('<script>'), false);
  assert.equal(clean.name.includes('\0'), false);
  assert.equal(clean.note.includes('javascript:'), false);
  assert.equal(clean.password, 'P@ss<script>123!');
  assert.equal(({}).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean.nested, 'constructor'), false);
  assert.equal(clean.nested.ok, 'safe');
});

test('3. Global 100kb JSON payload limit rejects oversized DoS bodies (413)', async () => {
  const bigStr = 'A'.repeat(130 * 1024);
  const res = await req('POST', '/api/contact', { body: { name: 'Test', email: 'a@b.com', message: bigStr } });
  assert.equal(res.status, 413);
});

test('4. Redis / fallback cache, prefix invalidation, locks & JTI revocation', async () => {
  await redis.cacheSet('test:p1:a', { v: 1 }, 60);
  await redis.cacheSet('test:p1:b', { v: 2 }, 60);
  assert.deepEqual(await redis.cacheGet('test:p1:a'), { v: 1 });
  await redis.cacheDelPrefix('test:p1:');
  assert.equal(await redis.cacheGet('test:p1:a'), null);
  assert.equal(await redis.cacheGet('test:p1:b'), null);

  assert.equal(await redis.acquireLock('slot-test-1', 30), true);
  assert.equal(await redis.acquireLock('slot-test-1', 30), false);
  await redis.releaseLock('slot-test-1');
  assert.equal(await redis.acquireLock('slot-test-1', 30), true);
  await redis.releaseLock('slot-test-1');

  assert.equal(await redis.isJtiRevoked('jti-abc'), false);
  await redis.revokeJti('jti-abc', 60);
  assert.equal(await redis.isJtiRevoked('jti-abc'), true);
});

test('5. Protected routes reject unauthenticated & revoked JWTs', async () => {
  const unauth = await req('GET', '/api/admin/stats');
  assert.equal(unauth.status, 401);

  const jwt = require('jsonwebtoken');
  const access = tokens.issueAccess({ id: '00000000-0000-4000-8000-000000000099', email: 'rev@paniquill.com', role: 'USER', sessionVersion: 1 });
  const decoded = jwt.decode(access);
  await redis.revokeJti(decoded.jti, 60);

  const revokedRes = await req('GET', '/api/admin/stats', { headers: { Authorization: `Bearer ${access}` } });
  assert.equal(revokedRes.status, 401);
  assert.match(revokedRes.json.message, /revoked/i);
});

test('6. RBAC case-insensitivity & granular staff permission matrix', () => {
  const runMw = (mw, user, params = {}) => {
    let status = 200;
    let passed = false;
    mw(
      { user, params },
      { status: (s) => { status = s; return { json: () => {} }; } },
      () => { passed = true; }
    );
    return { status, passed };
  };

  assert.equal(runMw(requireStaffRole('OPS_FULFILMENT'), { id: '1', role: 'admin', staffRole: null }).passed, true);
  assert.equal(runMw(requirePermission('orders:write'), { id: '2', role: 'STAFF', staffRole: 'OPS_FULFILMENT' }).passed, true);
  assert.equal(runMw(requirePermission('orders:refund'), { id: '2', role: 'STAFF', staffRole: 'OPS_FULFILMENT' }).status, 403);
  assert.equal(runMw(requirePermission('orders:refund'), { id: '3', role: 'STAFF', staffRole: 'FINANCE' }).passed, true);
  assert.equal(runMw(requirePermission('blog:write'), { id: '3', role: 'STAFF', staffRole: 'FINANCE' }).status, 403);
  assert.equal(runMw(requireRole('ADMIN'), { id: '4', role: 'user' }).status, 403);
  assert.equal(runMw(requireSelf, { id: 'u1', role: 'user' }, { userId: 'u2' }).status, 403);
  assert.equal(runMw(requireSelf, { id: 'u1', role: 'user' }, { userId: 'u1' }).passed, true);
  assert.equal(runMw(requireSelf, { id: 'a1', role: 'admin' }, { userId: 'u2' }).passed, true);
});

test('7. Idempotency middleware replays cached response and rejects malformed keys', async () => {
  const mw = idempotent('test-orders', 60);
  // Malformed key
  let badStatus = 0;
  await mw(
    { headers: { 'idempotency-key': 'bad key!@#' }, ip: '1.1.1.1' },
    { status: (s) => { badStatus = s; return { json: () => {} }; }, setHeader: () => {}, on: () => {} },
    () => {}
  );
  assert.equal(badStatus, 400);

  // Valid key: first call runs handler, second replays
  let executions = 0;
  const invoke = async () => {
    let sent = null;
    let replayed = false;
    const res = {
      statusCode: 201,
      setHeader: (k, v) => { if (k === 'X-Idempotent-Replayed' && v === 'true') replayed = true; },
      status(s) { this.statusCode = s; return this; },
      json(b) { sent = b; return this; },
      on: () => {},
    };
    await mw({ headers: { 'idempotency-key': 'order-idem-test-12345' }, ip: '2.2.2.2' }, res, () => {
      executions += 1;
      res.status(201).json({ orderId: 'ord_1', run: executions });
    });
    return { sent, replayed };
  };

  const first = await invoke();
  const second = await invoke();
  assert.equal(executions, 1);
  assert.deepEqual(first.sent, { orderId: 'ord_1', run: 1 });
  assert.deepEqual(second.sent, { orderId: 'ord_1', run: 1 });
  assert.equal(second.replayed, true);
});

test('8. Redis-backed rate limiter enforces 429 threshold', async () => {
  const lim = makeRedisLimiter('unit-rl', 60000, 2, 'Slow down');
  const hit = async () => {
    let status = 200;
    await lim(
      { headers: { 'x-test-ratelimit': '1' }, ip: '9.9.9.9' },
      { setHeader: () => {}, status: (s) => { status = s; return { json: () => {} }; } },
      () => {}
    );
    return status;
  };
  assert.equal(await hit(), 200);
  assert.equal(await hit(), 200);
  assert.equal(await hit(), 429);
});

test('9. Upload route rejects spoofed .jpg containing script (magic-byte check) and accepts valid PNG', async () => {
  const adminToken = tokens.issueAccess({ id: '00000000-0000-4000-8000-000000000001', email: 'admin@paniquill.com', role: 'ADMIN', sessionVersion: 1 });

  const uploadMultipart = (filename, contentType, buf) => new Promise((resolve, reject) => {
    const boundary = '----PqTestBoundary999';
    const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`);
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([head, buf, tail]);
    const r = http.request(`${baseUrl}/api/uploads`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
      },
    }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(data) }));
    });
    r.on('error', reject);
    r.write(body);
    r.end();
  });

  // Spoofed JPG with <script>
  const fakeRes = await uploadMultipart('evil.jpg', 'image/jpeg', Buffer.from('<script>alert(1)</script>'));
  assert.equal(fakeRes.status, 400);

  // Valid minimal PNG magic bytes
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
  const okRes = await uploadMultipart('valid.png', 'image/png', pngBuf);
  assert.equal(okRes.status, 200);
  assert.match(okRes.json.url, /^\/uploads\/[0-9a-f-]+\.png$/);

  // Clean up test upload
  const uploadedPath = path.resolve(__dirname, '../uploads', okRes.json.filename);
  if (fs.existsSync(uploadedPath)) fs.unlinkSync(uploadedPath);
});

test('10. Auth CSRF, 404 handling & live route availability', async () => {
  const csrf = await req('GET', '/api/auth/csrf');
  assert.equal(csrf.status, 200);
  assert.ok(csrf.json && csrf.json.csrfToken);

  const health = await req('GET', '/api/health');
  assert.equal(health.status, 200);
  if (health.json.db === 'connected') {
    for (const route of ['/api/products', '/api/therapists', '/api/blog', '/api/plans']) {
      const res = await req('GET', route);
      assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
    }
  }

  const notFound = await req('GET', '/api/does-not-exist-xyz');
  assert.equal(notFound.status, 404);
});
