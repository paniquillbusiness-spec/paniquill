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
let custUser;
let otherUser;
let adminToken;
let custToken;
let otherToken;
let createdTicketIds = [];
let createdContactIds = [];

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

describe('Phase 5 — CRM Customer 360, Unified Support Inbox & Contact-to-Ticket Wiring', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    const trialEndsAt = new Date(Date.now() + 7 * 86400 * 1000);
    adminUser = await prisma.adminUser.create({
      data: { email: `p5-admin-${stamp}@paniquill.test`, name: 'P5 Admin', passwordHash: 'x', role: 'OWNER', staffRole: 'owner' },
    });
    custUser = await prisma.user.create({
      data: { email: `p5-cust-${stamp}@paniquill.test`, name: 'P5 Customer', passwordHash: 'x', role: 'user', trialEndsAt },
    });
    otherUser = await prisma.user.create({
      data: { email: `p5-other-${stamp}@paniquill.test`, name: 'P5 Other', passwordHash: 'x', role: 'user', trialEndsAt },
    });

    adminToken = issueAccess({ ...adminUser, principalType: 'admin' });
    custToken = issueAccess(custUser);
    otherToken = issueAccess(otherUser);
  });

  after(async () => {
    if (createdTicketIds.length) {
      await prisma.supportTicket.deleteMany({ where: { id: { in: createdTicketIds } } }).catch(() => {});
    }
    if (createdContactIds.length) {
      await prisma.contactMessage.deleteMany({ where: { id: { in: createdContactIds } } }).catch(() => {});
    }
    if (adminUser) await prisma.adminUser.delete({ where: { id: adminUser.id } }).catch(() => {});
    for (const u of [custUser, otherUser]) {
      if (u) await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
  });

  test('1. CRM Customer 360: profile, tags, lifecycle stage, activity & segments', async () => {
    const patch = await req('PATCH', `/api/crm/customers/${custUser.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { tags: ['vip-journaler', 'bengaluru'], lifecycleStage: 'vip', notes: 'Prefers evening delivery' },
    });
    assert.equal(patch.status, 200, JSON.stringify(patch.data));
    assert.equal(patch.data.lifecycleStage, 'vip');

    const act = await req('POST', `/api/crm/customers/${custUser.id}/activities`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { type: 'call', summary: 'Follow-up onboarding call completed' },
    });
    assert.equal(act.status, 201);

    const profile = await req('GET', `/api/crm/customers/${custUser.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(profile.status, 200);
    assert.equal(profile.data.crm.lifecycleStage, 'vip');
    assert.ok(profile.data.activities.length >= 2);

    const segments = await req('GET', '/api/crm/segments', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(segments.status, 200);
    assert.ok(segments.data.stages.some((s) => s.stage === 'vip'));
  });

  test('2. Support Inbox: ticket creation, staff reply, internal note privacy & RBAC isolation', async () => {
    const created = await req('POST', '/api/support/tickets', {
      headers: { Authorization: `Bearer ${custToken}` },
      body: {
        customerName: custUser.name,
        customerEmail: custUser.email,
        subject: 'Where is my journal delivery?',
        message: 'Checking delivery status for my order.',
        category: 'shipping',
        priority: 'high',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const ticket = created.data;
    createdTicketIds.push(ticket.id);
    assert.match(ticket.ticketNumber, /^TKT-\d{8}-[A-F0-9]{4}$/);

    // Another customer cannot read this ticket (403)
    const forbidden = await req('GET', `/api/support/tickets/${ticket.id}`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(forbidden.status, 403);

    // Staff posts an internal note (allowed before mandatory ticket details)
    const noteRes = await req('POST', `/api/support/tickets/${ticket.id}/messages`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { body: 'Internal: checked Shiprocket AWB, out for delivery', internal: true },
    });
    assert.equal(noteRes.status, 201);

    // Public staff reply MUST be blocked until mandatory Issue Type & Reason are saved
    const blockedReply = await req('POST', `/api/support/tickets/${ticket.id}/messages`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { body: 'Trying to reply before saving mandatory details', internal: false },
    });
    assert.equal(blockedReply.status, 400);

    // Save mandatory ticket details ONCE
    const saveDetails = await req('PATCH', `/api/support/tickets/${ticket.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { issueType: 'Delivery Delay', reason: 'Courier hub delay' },
    });
    assert.equal(saveDetails.status, 200);
    assert.equal(saveDetails.data.issueType, 'Delivery Delay');
    assert.equal(saveDetails.data.reason, 'Courier hub delay');

    // Public staff reply now succeeds with automatic logged-in employee identity
    const replyRes = await req('POST', `/api/support/tickets/${ticket.id}/messages`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { body: 'Hi! Your journal is out for delivery today.', internal: false },
    });
    assert.equal(replyRes.status, 201, JSON.stringify(replyRes.data));
    assert.equal(replyRes.data.senderName, adminUser.name);
    assert.equal(replyRes.data.senderEmail, adminUser.email);

    // Follow-up reply succeeds without needing to re-enter ticket details
    const followUpRes = await req('POST', `/api/support/tickets/${ticket.id}/messages`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { body: 'Sharing your tracking link as well.', internal: false },
    });
    assert.equal(followUpRes.status, 201);

    // Customer reading the ticket MUST NOT see the internal_note!
    const custView = await req('GET', `/api/support/tickets/${ticket.id}`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(custView.status, 200);
    assert.equal(custView.data.messages.some((m) => m.senderType === 'internal_note'), false);
    assert.equal(custView.data.messages.length, 3);

    // Admin sees all 4 messages with employee identity & auto-assignment
    const adminView = await req('GET', `/api/support/tickets/${ticket.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminView.data.messages.length, 4);
    assert.equal(adminView.data.assignedTo?.email, adminUser.email);
    const staffMsg = adminView.data.messages.find((m) => m.senderType === 'staff');
    assert.equal(staffMsg.senderName, adminUser.name);
    assert.equal(staffMsg.senderEmail, adminUser.email);
  });

  test('3. Contact Us form automatically mirrors into Support Inbox', async () => {
    const contactRes = await req('POST', '/api/contact', {
      body: {
        topic: 'Therapy',
        name: 'Meera Contact',
        email: custUser.email,
        message: 'Looking for an evening anxiety therapist.',
      },
    });
    assert.equal(contactRes.status, 201, JSON.stringify(contactRes.data));
    createdContactIds.push(contactRes.data.id);
    assert.ok(contactRes.data.ticketNumber, 'Contact submission should auto-create a SupportTicket');

    const mirrored = await prisma.supportTicket.findUnique({ where: { ticketNumber: contactRes.data.ticketNumber } });
    assert.ok(mirrored);
    createdTicketIds.push(mirrored.id);
  });
});
