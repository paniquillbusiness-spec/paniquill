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
let buyerUser;
let nonBuyerUser;
let adminToken;
let buyerToken;
let nonBuyerToken;
let product;
let therapist;
let plan;
const cleanupIds = { orders: [], bookings: [], reviews: [], collabs: [], plans: [], users: [] };

async function req(method, path, { body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = text;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, headers: res.headers, data };
}

describe('Phases A–F End-to-End Real-Time Verification', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    const trialEndsAt = new Date(Date.now() + 7 * 86400 * 1000);
    adminUser = await prisma.adminUser.create({
      data: { email: `e2e-admin-${stamp}@paniquill.test`, name: 'E2E Admin', passwordHash: 'x', role: 'OWNER', staffRole: 'owner' },
    });
    buyerUser = await prisma.user.create({
      data: { email: `e2e-buyer-${stamp}@paniquill.test`, name: 'E2E Buyer', passwordHash: 'x', role: 'user', trialEndsAt },
    });
    nonBuyerUser = await prisma.user.create({
      data: { email: `e2e-nonbuyer-${stamp}@paniquill.test`, name: 'E2E NonBuyer', passwordHash: 'x', role: 'user', trialEndsAt },
    });
    cleanupIds.users.push(buyerUser.id, nonBuyerUser.id);

    product = await prisma.product.findFirst({ where: { active: true } });
    therapist = await prisma.therapist.create({
      data: { name: 'Dr. Slot Lock Test', slug: `e2e-ther-${stamp}`, feePaise: 0, sessionMinutes: 50, active: true },
    });

    adminToken = issueAccess({ ...adminUser, principalType: 'admin' });
    buyerToken = issueAccess(buyerUser);
    nonBuyerToken = issueAccess(nonBuyerUser);
  });

  after(async () => {
    if (cleanupIds.reviews.length) await prisma.review.deleteMany({ where: { id: { in: cleanupIds.reviews } } }).catch(() => {});
    if (cleanupIds.bookings.length) await prisma.booking.deleteMany({ where: { id: { in: cleanupIds.bookings } } }).catch(() => {});
    if (cleanupIds.orders.length) await prisma.order.deleteMany({ where: { id: { in: cleanupIds.orders } } }).catch(() => {});
    if (cleanupIds.collabs.length) await prisma.collaboration.deleteMany({ where: { id: { in: cleanupIds.collabs } } }).catch(() => {});
    if (cleanupIds.plans.length) await prisma.plan.deleteMany({ where: { id: { in: cleanupIds.plans } } }).catch(() => {});
    if (therapist) await prisma.therapist.delete({ where: { id: therapist.id } }).catch(() => {});
    if (adminUser) {
      await prisma.audit_log.deleteMany({ where: { actorId: adminUser.id } }).catch(() => {});
      await prisma.adminUser.delete({ where: { id: adminUser.id } }).catch(() => {});
    }
    for (const id of cleanupIds.users) {
      await prisma.user.deleteMany({ where: { id } }).catch(() => {});
    }
    await new Promise((r) => server.close(r));
  });

  test('1. Phase B: Verified-Buyer Encrypted Review (blocks non-buyer 403, encrypts at rest, decrypts for admin)', async () => {
    assert.ok(product, 'At least one active product must exist');

    // Non-buyer MUST be rejected with 403
    const blocked = await req('POST', '/api/reviews', {
      headers: { Authorization: `Bearer ${nonBuyerToken}` },
      body: { productId: product.id, rating: 5, text: 'Fake unverified review' },
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, 'VERIFIED_PURCHASE_REQUIRED');

    // Create paid order for buyerUser
    const order = await prisma.order.create({
      data: {
        userId: buyerUser.id,
        address: { fullName: 'E2E Buyer', city: 'Bengaluru' },
        items: [{ productId: product.id, name: product.name, qty: 1, pricePaise: product.pricePaise }],
        totalPaise: product.pricePaise,
        status: 'paid',
        paidAt: new Date(),
        orderItems: {
          create: { productId: product.id, title: product.name, qty: 1, unitPricePaise: product.pricePaise },
        },
      },
    });
    cleanupIds.orders.push(order.id);

    // Verified buyer submits review with image
    const okRev = await req('POST', '/api/reviews', {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        productId: product.id,
        rating: 5,
        text: 'Truly calming paper quality and prompts!',
        images: ['/uploads/sample-proof.jpg'],
      },
    });
    assert.equal(okRev.status, 201, JSON.stringify(okRev.data));
    cleanupIds.reviews.push(okRev.data.id);

    // Verify encrypted at rest in SQL (plaintext `text` is empty, `textEnc` is populated)
    const rawRow = await prisma.review.findUnique({ where: { id: okRev.data.id } });
    assert.equal(rawRow.text, '');
    assert.ok(rawRow.textEnc && rawRow.textEnc.length > 20, 'Review must be encrypted in textEnc');

    // Admin list decrypts cleanly & returns timestamps + images
    const adminList = await req('GET', '/api/reviews/admin/all', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminList.status, 200);
    const found = adminList.data.items.find((r) => r.id === okRev.data.id);
    assert.equal(found.text, 'Truly calming paper quality and prompts!');
    assert.deepEqual(found.images, ['/uploads/sample-proof.jpg']);
    assert.equal(found.verifiedPurchase, true);
  });

  test('2. Phase C: Therapy Slot Locking (zero double-booking) & 1-Hour Reschedule Rule', async () => {
    const slot1 = new Date(Date.now() + 4 * 3600_000).toISOString();
    const slot2 = new Date(Date.now() + 6 * 3600_000).toISOString();

    // Customer 1 books slot1 → 201
    const b1 = await req('POST', '/api/bookings', {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { therapistSlug: therapist.slug, startsAt: slot1, type: 'discovery', customerPhone: '+919876543210' },
    });
    assert.equal(b1.status, 201, JSON.stringify(b1.data));
    cleanupIds.bookings.push(b1.data.id);

    // Customer 2 tries to book the EXACT SAME slot1 → 409 SLOT_ALREADY_BOOKED
    const b2 = await req('POST', '/api/bookings', {
      headers: { Authorization: `Bearer ${nonBuyerToken}` },
      body: { therapistSlug: therapist.slug, startsAt: slot1, type: 'discovery' },
    });
    assert.equal(b2.status, 409);
    assert.equal(b2.data.code, 'SLOT_ALREADY_BOOKED');

    // Customer 1 reschedules (> 1 hour ahead) to slot2 → 200
    const reschedOk = await req('POST', `/api/bookings/${b1.data.id}/reschedule`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { newStartsAt: slot2 },
    });
    assert.equal(reschedOk.status, 200, JSON.stringify(reschedOk.data));
    assert.equal(reschedOk.data.booking.rescheduleCount, 1);

    // Move booking to 25 minutes from now → reschedule MUST be blocked (400 RESCHEDULE_WINDOW_CLOSED)
    await prisma.booking.update({
      where: { id: b1.data.id },
      data: { startsAt: new Date(Date.now() + 25 * 60_000), endsAt: new Date(Date.now() + 40 * 60_000) },
    });
    const reschedBlocked = await req('POST', `/api/bookings/${b1.data.id}/reschedule`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { newStartsAt: new Date(Date.now() + 8 * 3600_000).toISOString() },
    });
    assert.equal(reschedBlocked.status, 400);
    assert.equal(reschedBlocked.data.code, 'RESCHEDULE_WINDOW_CLOSED');
  });

  test('3. Phase E: DB-Driven Membership Plans CRUD + Checkout + Activation', async () => {
    // Admin creates a plan in PostgreSQL
    const pRes = await req('POST', '/api/plans', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: `E2E Calm Plan ${Date.now()}`,
        description: 'Full hub access',
        periodDays: 30,
        pricePaise: 29900,
        mrpPaise: 49900,
        features: ['Anxiety Meter', 'AI Companion'],
        active: true,
      },
    });
    assert.equal(pRes.status, 201, JSON.stringify(pRes.data));
    plan = pRes.data;
    cleanupIds.plans.push(plan.id);

    // Customer initiates checkout (server looks up pricePaise from DB)
    const chk = await req('POST', '/api/plans/checkout', {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { planId: plan.id },
    });
    assert.equal(chk.status, 201, JSON.stringify(chk.data));
    assert.equal(chk.data.amountPaise, 29900);

    // Verify & activate membership
    const ver = await req('POST', '/api/plans/verify', {
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { planOrderId: chk.data.planOrderId, testConfirm: true },
    });
    assert.equal(ver.status, 200, JSON.stringify(ver.data));
    assert.ok(ver.data.planActiveUntil);
  });

  test('4. Phase D: Account Monthly Analytics & PDF/JSON Report Export', async () => {
    const an = await req('GET', '/api/account/analytics', {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(an.status, 200, JSON.stringify(an.data));
    assert.equal(an.data.membership.status, 'active');

    const pdfRes = await fetch(`${baseUrl}/api/account/export?format=pdf`, {
      headers: { Authorization: `Bearer ${buyerToken}` },
    });
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers.get('content-type') || '', /application\/pdf/);
  });

  test('5. Phase F: Collaboration Intake (separate DB table) & Smart Search', async () => {
    const col = await req('POST', '/api/collaborations', {
      body: {
        fullName: 'Dr. Partner Test',
        email: 'partner@example.com',
        phone: '+919876543210',
        collabType: 'Licensed Therapist',
        proposal: 'Would love to collaborate on anxiety workshops for college students.',
      },
    });
    assert.equal(col.status, 201, JSON.stringify(col.data));
    cleanupIds.collabs.push(col.data.id);

    const search = await req('GET', '/api/search?q=Anxiety&v=2');
    assert.equal(search.status, 200);
    assert.ok(Array.isArray(search.data.hits) && search.data.hits.length >= 1);
    assert.ok(Array.isArray(search.data.suggestions) && search.data.suggestions.length >= 1);
  });

  test('6. Phase A: OTP-Confirmed Account Deletion (rejects bad OTP, wipes user on valid OTP)', async () => {
    const reqOtp = await req('POST', '/api/account/delete/request-otp', {
      headers: { Authorization: `Bearer ${nonBuyerToken}` },
    });
    assert.equal(reqOtp.status, 200, JSON.stringify(reqOtp.data));
    assert.match(reqOtp.data._testOtp, /^\d{6}$/);

    // Wrong OTP rejected
    const badOtp = await req('POST', '/api/account/delete/confirm', {
      headers: { Authorization: `Bearer ${nonBuyerToken}` },
      body: { otp: '000000' },
    });
    assert.equal(badOtp.status, 400);

    // Correct OTP wipes user completely from PostgreSQL
    const goodOtp = await req('POST', '/api/account/delete/confirm', {
      headers: { Authorization: `Bearer ${nonBuyerToken}` },
      body: { otp: reqOtp.data._testOtp },
    });
    assert.equal(goodOtp.status, 200, JSON.stringify(goodOtp.data));
    const gone = await prisma.user.findUnique({ where: { id: nonBuyerUser.id } });
    assert.equal(gone, null, 'User row must be deleted after OTP confirmation');
  });
});
