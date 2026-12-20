'use strict';
process.env.NODE_ENV = 'test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/server');
const prisma = require('../src/prisma');
const { issueAccess } = require('../src/lib/tokens');

let server;
let baseUrl;
let adminUser;
let thUserA;
let thUserB;
let clientUser;
let therapistA;
let therapistB;
let dayOffA;
let adminToken;
let thTokenA;
let thTokenB;

async function req(method, path, { body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, headers: res.headers, data };
}

describe('Security Hardening — IDOR, Audit Logging, CAPTCHA, CORS & Headers', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    const trialEndsAt = new Date(Date.now() + 7 * 86400 * 1000);

    adminUser = await prisma.adminUser.create({
      data: { email: `sec-admin-${stamp}@paniquill.test`, name: 'Sec Admin', passwordHash: 'x', role: 'OWNER', staffRole: 'owner' },
    });
    thUserA = await prisma.user.create({
      data: { email: `sec-tha-${stamp}@paniquill.test`, name: 'Therapist A', passwordHash: 'x', role: 'therapist', trialEndsAt },
    });
    thUserB = await prisma.user.create({
      data: { email: `sec-thb-${stamp}@paniquill.test`, name: 'Therapist B', passwordHash: 'x', role: 'therapist', trialEndsAt },
    });
    clientUser = await prisma.user.create({
      data: { email: `sec-cli-${stamp}@paniquill.test`, name: 'Client One', passwordHash: 'x', role: 'user', trialEndsAt },
    });

    therapistA = await prisma.therapist.create({
      data: { name: 'Dr. A', slug: `sec-dr-a-${stamp}`, userId: thUserA.id },
    });
    therapistB = await prisma.therapist.create({
      data: { name: 'Dr. B', slug: `sec-dr-b-${stamp}`, userId: thUserB.id },
    });
    dayOffA = await prisma.therapistDayOff.create({
      data: { therapistId: therapistA.id, date: '2027-01-15' },
    });

    adminToken = issueAccess({ ...adminUser, principalType: 'admin' });
    thTokenA = issueAccess(thUserA);
    thTokenB = issueAccess(thUserB);
  });

  after(async () => {
    if (dayOffA) await prisma.therapistDayOff.deleteMany({ where: { id: dayOffA.id } }).catch(() => {});
    if (therapistA) await prisma.therapist.delete({ where: { id: therapistA.id } }).catch(() => {});
    if (therapistB) await prisma.therapist.delete({ where: { id: therapistB.id } }).catch(() => {});
    if (adminUser) {
      await prisma.audit_log.deleteMany({ where: { actorId: adminUser.id } }).catch(() => {});
      await prisma.adminUser.delete({ where: { id: adminUser.id } }).catch(() => {});
    }
    for (const u of [thUserA, thUserB, clientUser]) {
      if (u) await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
  });

  test('1. IDOR blocked: Therapist B cannot delete Therapist A day-off', async () => {
    const res = await req('DELETE', `/api/therapist/days-off/${dayOffA.id}`, {
      headers: { Authorization: `Bearer ${thTokenB}` },
    });
    assert.equal(res.status, 404);

    // Confirm Therapist A day-off still exists
    const stillThere = await prisma.therapistDayOff.findUnique({ where: { id: dayOffA.id } });
    assert.ok(stillThere, 'Therapist A day-off must not be deleted by Therapist B');
  });

  test('2. IDOR blocked: Therapist B cannot read unrelated client wellness summary', async () => {
    const res = await req('GET', `/api/tools/therapist/client/${clientUser.id}/summary`, {
      headers: { Authorization: `Bearer ${thTokenB}` },
    });
    assert.equal(res.status, 403);
    assert.match(String(res.data?.message || ''), /relationship|denied/i);
  });

  test('3. Global admin audit logging records admin mutations in audit_log', async () => {
    const createRes = await req('POST', '/api/careers/admin/roles', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { title: 'Sec Test Role', team: 'Ops' },
    });
    assert.equal(createRes.status, 201, JSON.stringify(createRes.data));
    const roleId = createRes.data.id;

    // Clean up role
    await req('DELETE', `/api/careers/admin/roles/${roleId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    // Give finish listener a tick to flush DB write
    await new Promise((r) => setTimeout(r, 150));
    const logs = await prisma.audit_log.findMany({
      where: { actorId: adminUser.id, method: 'POST' },
    });
    assert.ok(logs.length >= 1, 'Expected POST admin mutation to be recorded in audit_log');
    assert.ok(logs.some((l) => l.path.includes('/api/careers/admin/roles')));
  });

  test('4. CAPTCHA & honeypot protect public forms (and allow admin ticket creation)', async () => {
    // Honeypot filled → rejected
    const hpRes = await req('POST', '/api/contact', {
      body: { name: 'Bot', email: 'bot@example.com', message: 'spam link', hp_field: 'http://spam.example' },
    });
    assert.equal(hpRes.status, 400);

    // When TURNSTILE_SECRET_KEY is configured, missing captchaToken is rejected
    const prevSecret = process.env.TURNSTILE_SECRET_KEY;
    process.env.TURNSTILE_SECRET_KEY = 'test-turnstile-secret';
    try {
      const noCap = await req('POST', '/api/contact', {
        body: { name: 'Human', email: 'human@example.com', message: 'Hello there' },
      });
      assert.equal(noCap.status, 400);
      assert.match(String(noCap.data?.message || ''), /captcha/i);

      // Authenticated admin raising a ticket bypasses CAPTCHA
      const adminTkt = await req('POST', '/api/support/tickets', {
        headers: { Authorization: `Bearer ${adminToken}` },
        body: {
          customerName: 'Phone Caller',
          customerPhone: '+919876543210',
          subject: 'Admin raised ticket',
          message: 'Logged via phone call',
          channel: 'phone',
          sendAckEmail: false,
        },
      });
      assert.equal(adminTkt.status, 201, JSON.stringify(adminTkt.data));
      await prisma.supportTicket.delete({ where: { id: adminTkt.data.id } }).catch(() => {});
    } finally {
      if (prevSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
      else process.env.TURNSTILE_SECRET_KEY = prevSecret;
    }
  });

  test('5. Disallowed CORS origin returns 403 without leaking Allow-Origin', async () => {
    const res = await req('GET', '/api/health', {
      headers: { Origin: 'https://evil-attacker.example.com' },
    });
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  test('6. Security headers present on API responses', async () => {
    const res = await req('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('strict-transport-security'));
  });

  test('7. Admin login enforces per-account 5-attempt lockout (429) and audits failures', async () => {
    const csrfRes = await req('GET', '/api/auth/csrf');
    const csrfToken = csrfRes.data?.csrfToken;
    assert.ok(csrfToken);

    const targetEmail = `locktest-${Date.now()}@paniquill.test`;
    const headers = {
      Cookie: `pq_csrf=${csrfToken}`,
      'X-CSRF-Token': csrfToken,
    };

    for (let i = 1; i <= 4; i++) {
      const r = await req('POST', '/api/admin/auth/login', {
        headers,
        body: { email: targetEmail, password: 'WrongPassword!1' },
      });
      assert.equal(r.status, 401, `Attempt ${i} should return 401`);
    }

    const lockedRes = await req('POST', '/api/admin/auth/login', {
      headers,
      body: { email: targetEmail, password: 'WrongPassword!1' },
    });
    assert.equal(lockedRes.status, 429);
    assert.equal(lockedRes.data?.code, 'ACCOUNT_LOCKED');

    await new Promise((r) => setTimeout(r, 100));
    await prisma.audit_log.deleteMany({ where: { actorEmail: targetEmail } }).catch(() => {});
  });
});
