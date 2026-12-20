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
let therapistUserA;
let therapistUserB;
let clientUser;
let adminToken;
let therapistTokenA;
let therapistTokenB;
let clientToken;
let therapistA;
let therapistB;
let bookingA;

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
  return { status: res.status, data };
}

describe('Phase 4 — Admin Panel, Staff Invites, Cmd+K Search & Therapy Admin Security', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    const trialEndsAt = new Date(Date.now() + 7 * 86400 * 1000);
    adminUser = await prisma.user.create({
      data: { email: `p4-admin-${stamp}@paniquill.test`, name: 'P4 Admin', passwordHash: 'x', role: 'OWNER', trialEndsAt },
    });
    therapistUserA = await prisma.user.create({
      data: { email: `p4-thera-${stamp}@paniquill.test`, name: 'Dr Alpha', passwordHash: 'x', role: 'THERAPIST', trialEndsAt },
    });
    therapistUserB = await prisma.user.create({
      data: { email: `p4-therb-${stamp}@paniquill.test`, name: 'Dr Beta', passwordHash: 'x', role: 'THERAPIST', trialEndsAt },
    });
    clientUser = await prisma.user.create({
      data: { email: `p4-client-${stamp}@paniquill.test`, name: 'Client P4', passwordHash: 'x', role: 'user', trialEndsAt },
    });

    adminToken = issueAccess(adminUser);
    therapistTokenA = issueAccess(therapistUserA);
    therapistTokenB = issueAccess(therapistUserB);
    clientToken = issueAccess(clientUser);
  });

  after(async () => {
    if (bookingA) await prisma.booking.delete({ where: { id: bookingA.id } }).catch(() => {});
    if (therapistA) await prisma.therapist.delete({ where: { id: therapistA.id } }).catch(() => {});
    if (therapistB) await prisma.therapist.delete({ where: { id: therapistB.id } }).catch(() => {});
    for (const u of [adminUser, therapistUserA, therapistUserB, clientUser]) {
      if (u) await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
  });

  test('1. Admin Executive Stats, Queue Health & Global Cmd+K Search', async () => {
    const stats = await req('GET', '/api/admin/stats', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(stats.status, 200);
    assert.equal(stats.data.system.db, 'connected');
    assert.ok(typeof stats.data.openReturns === 'number');
    assert.ok(typeof stats.data.openTickets === 'number');

    const queues = await req('GET', '/api/admin/queues', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(queues.status, 200);
    assert.ok(queues.data.queues.email);

    const search = await req('GET', '/api/admin/search?q=P4', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(search.status, 200);
    assert.ok(Array.isArray(search.data.users));
    assert.ok(search.data.users.some((u) => u.id === adminUser.id));
  });

  test('2. Staff Invites CRUD', async () => {
    const inv = await req('POST', '/api/admin/staff/invite', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { email: `invite-${Date.now()}@paniquill.test`, staffRole: 'ORDERS' },
    });
    assert.equal(inv.status, 201, JSON.stringify(inv.data));

    const list = await req('GET', '/api/admin/staff/invites', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(list.status, 200);
    assert.ok(list.data.items.some((i) => i.id === inv.data.id));

    const del = await req('DELETE', `/api/admin/staff/invites/${inv.data.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(del.status, 200);
  });

  test('3. Therapy Admin + Therapist Portal isolation & Payouts', async () => {
    const stamp = Date.now();
    // Admin creates two therapists
    const tA = await req('POST', '/api/therapists', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: `Dr Alpha ${stamp}`,
        slug: `dr-alpha-${stamp}`,
        credentials: 'Clinical Psychologist',
        feePaise: 150000,
        sessionMinutes: 50,
        userId: therapistUserA.id,
        active: true,
      },
    });
    assert.equal(tA.status, 201, JSON.stringify(tA.data));
    therapistA = tA.data;

    const tB = await req('POST', '/api/therapists', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: `Dr Beta ${stamp}`,
        slug: `dr-beta-${stamp}`,
        credentials: 'Counselor',
        feePaise: 120000,
        sessionMinutes: 50,
        userId: therapistUserB.id,
        active: true,
      },
    });
    assert.equal(tB.status, 201);
    therapistB = tB.data;

    // /api/therapists/admin/all must work (not swallowed by /:slug)
    const allT = await req('GET', '/api/therapists/admin/all', { headers: { Authorization: `Bearer ${adminToken}` } });
    assert.equal(allT.status, 200);
    assert.ok(allT.data.items.some((t) => t.id === therapistA.id));

    // Create a booking for Therapist A
    const startsAt = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    const bRes = await req('POST', '/api/bookings', {
      headers: { Authorization: `Bearer ${clientToken}` },
      body: { therapistSlug: therapistA.slug, startsAt, type: 'session' },
    });
    assert.equal(bRes.status, 201, JSON.stringify(bRes.data));
    bookingA = bRes.data;

    // Therapist B MUST NOT be able to modify Therapist A's booking (403)
    const crossUpdate = await req('PATCH', `/api/bookings/${bookingA.id}`, {
      headers: { Authorization: `Bearer ${therapistTokenB}` },
      body: { meetingLink: 'https://evil.test/meet' },
    });
    assert.equal(crossUpdate.status, 403);

    // Therapist A CAN update own booking
    const ownUpdate = await req('PATCH', `/api/bookings/${bookingA.id}`, {
      headers: { Authorization: `Bearer ${therapistTokenA}` },
      body: { meetingLink: 'https://meeting.zoho.in/paniquill-room', status: 'completed' },
    });
    assert.equal(ownUpdate.status, 200);
    assert.equal(ownUpdate.data.status, 'completed');

    // Therapist portal endpoints (/me, /summary, /bookings)
    const me = await req('GET', '/api/therapist/me', { headers: { Authorization: `Bearer ${therapistTokenA}` } });
    assert.equal(me.status, 200);
    assert.equal(me.data.id, therapistA.id);

    const summary = await req('GET', '/api/therapist/summary', { headers: { Authorization: `Bearer ${therapistTokenA}` } });
    assert.equal(summary.status, 200);
    assert.ok(typeof summary.data.netMonthPaise === 'number');

    // Admin Payouts report
    const month = new Date().toISOString().slice(0, 7);
    const payouts = await req('GET', `/api/admin/payouts?month=${month}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(payouts.status, 200);
    assert.ok(payouts.data.report.some((r) => r.therapistId === therapistA.id));
  });

  test('4. Isolated admin_users table: customer cannot login to admin auth, admin CRUD & deactivation revokes session', async () => {
    const staffEmail = `p4-op-${Date.now()}@paniquill.test`;
    const created = await req('POST', '/api/admin/staff', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { email: staffEmail, name: 'Ops Staff', password: 'StrongOpPassword!1', role: 'STAFF', staffRole: 'ORDERS' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const staffId = created.data.id;

    try {
      // Obtain CSRF cookie + token
      const csrfRes = await fetch(`${baseUrl}/api/auth/csrf`);
      const csrfCookie = csrfRes.headers.get('set-cookie')?.split(';')[0] || '';
      const { csrfToken } = await csrfRes.json();

      // Customer from `users` table MUST be rejected (401) by `/api/admin/auth/login`
      const custAttempt = await req('POST', '/api/admin/auth/login', {
        headers: { Cookie: csrfCookie, 'X-CSRF-Token': csrfToken },
        body: { email: clientUser.email, password: 'x' },
      });
      assert.equal(custAttempt.status, 401);

      // Operator from `admin_users` table logs in cleanly (200)
      const opLogin = await req('POST', '/api/admin/auth/login', {
        headers: { Cookie: csrfCookie, 'X-CSRF-Token': csrfToken },
        body: { email: staffEmail, password: 'StrongOpPassword!1' },
      });
      assert.equal(opLogin.status, 200, JSON.stringify(opLogin.data));
      const opToken = opLogin.data.accessToken;

      // Deactivating operator immediately revokes their active JWT
      const deact = await req('PATCH', `/api/admin/staff/${staffId}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
        body: { active: false },
      });
      assert.equal(deact.status, 200);

      const afterDeact = await req('GET', '/api/admin/auth/me', {
        headers: { Authorization: `Bearer ${opToken}` },
      });
      assert.equal(afterDeact.status, 401);
    } finally {
      await prisma.adminUser.delete({ where: { id: staffId } }).catch(() => {});
    }
  });
});
