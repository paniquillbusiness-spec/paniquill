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
let adminToken;
let createdAttrIds = [];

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

describe('Phase 6 — Google Ads, GA4, Meta CAPI & Marketing Attribution', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    adminUser = await prisma.user.create({
      data: {
        email: `p6-admin-${stamp}@paniquill.test`,
        name: 'P6 Admin',
        passwordHash: 'x',
        role: 'OWNER',
        trialEndsAt: new Date(Date.now() + 7 * 86400 * 1000),
      },
    });
    adminToken = issueAccess(adminUser);
  });

  after(async () => {
    if (createdAttrIds.length) {
      await prisma.marketingAttribution.deleteMany({ where: { id: { in: createdAttrIds } } }).catch(() => {});
    }
    if (adminUser) await prisma.user.delete({ where: { id: adminUser.id } }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
  });

  test('1. Records UTM / gclid / fbclid attribution touch into paniquilldb', async () => {
    const res = await req('POST', '/api/marketing/attribution', {
      body: {
        utmSource: 'google',
        utmMedium: 'cpc',
        utmCampaign: 'paniquill_anxiety_journal_q4',
        gclid: 'EAIaIQobChMI_test_gclid',
        landingPath: '/shop',
        referrer: 'https://www.google.com/',
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.data));
    assert.ok(res.data.id);
    createdAttrIds.push(res.data.id);
  });

  test('2. Queues privacy-safe CAPI/GA4 conversion with SHA-256 hashed email', async () => {
    const res = await req('POST', '/api/marketing/conversion', {
      body: {
        eventName: 'purchase',
        valuePaise: 149900,
        currency: 'INR',
        transactionId: `ord_${Date.now()}`,
        gclid: 'EAIaIQobChMI_test_gclid',
        email: 'buyer@paniquill.test',
      },
    });
    assert.equal(res.status, 202, JSON.stringify(res.data));
    assert.equal(res.data.queued, true);
    assert.equal(res.data.hashedEmailPresent, true);
  });

  test('3. Admin attribution report enforces RBAC and aggregates campaigns', async () => {
    const unauth = await req('GET', '/api/marketing/report');
    assert.equal(unauth.status, 401);

    const report = await req('GET', '/api/marketing/report?days=30', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(report.status, 200, JSON.stringify(report.data));
    assert.ok(report.data.totalTouches >= 1);
    assert.ok(report.data.byCampaign.some((c) => c.campaign === 'paniquill_anxiety_journal_q4'));
  });
});
