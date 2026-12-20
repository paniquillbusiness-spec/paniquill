'use strict';
process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'test_rzp_secret_phase3';
process.env.RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || 'test_rzp_webhook_secret';
process.env.SHIPROCKET_WEBHOOK_TOKEN = process.env.SHIPROCKET_WEBHOOK_TOKEN || 'test_sr_webhook_token';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const app = require('../src/server');
const prisma = require('../src/prisma');
const { issueAccess } = require('../src/lib/tokens');

let server;
let baseUrl;
let adminUser;
let customerUser;
let otherCustomer;
let adminToken;
let customerToken;
let otherToken;
let product;
let variant;
let coupon;
let createdOrderIds = [];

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

describe('Phase 3 — Orders, Inventory, Shiprocket, Returns (RMA) & Refunds', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;

    const stamp = Date.now();
    const trialEndsAt = new Date(Date.now() + 7 * 86400 * 1000);
    adminUser = await prisma.user.create({
      data: { email: `p3-admin-${stamp}@paniquill.test`, name: 'P3 Admin', passwordHash: 'x', role: 'OWNER', trialEndsAt },
    });
    customerUser = await prisma.user.create({
      data: { email: `p3-cust-${stamp}@paniquill.test`, name: 'P3 Customer', passwordHash: 'x', role: 'user', trialEndsAt },
    });
    otherCustomer = await prisma.user.create({
      data: { email: `p3-other-${stamp}@paniquill.test`, name: 'P3 Other', passwordHash: 'x', role: 'user', trialEndsAt },
    });
    adminToken = issueAccess(adminUser);
    customerToken = issueAccess(customerUser);
    otherToken = issueAccess(otherCustomer);

    coupon = await prisma.coupons.create({
      data: { code: `P3OFF10_${stamp}`.slice(0, 20), percentOff: 10, active: true, maxUses: 5 },
    });
  });

  after(async () => {
    if (createdOrderIds.length) {
      await prisma.refund.deleteMany({ where: { orderId: { in: createdOrderIds } } }).catch(() => {});
      await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => {});
    }
    if (product) await prisma.product.delete({ where: { id: product.id } }).catch(() => {});
    if (coupon) await prisma.coupons.delete({ where: { id: coupon.id } }).catch(() => {});
    for (const u of [adminUser, customerUser, otherCustomer]) {
      if (u) await prisma.user.delete({ where: { id: u.id } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
  });

  test('1. Products + Variants + Inventory Ledger + /admin/all route order', async () => {
    const pRes = await req('POST', '/api/products', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        name: `Phase 3 Journal ${Date.now()}`,
        tagline: 'Calm edition',
        description: 'Test journal',
        pricePaise: 99900,
        mrpPaise: 129900,
        stock: 10,
        images: ['/images/shop/journal.jpg'],
      },
    });
    assert.equal(pRes.status, 201, JSON.stringify(pRes.data));
    product = pRes.data;
    assert.ok(Array.isArray(product.images));

    const vRes = await req('POST', `/api/products/${product.id}/variants`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { sku: `PQ-P3-${Date.now()}`, title: 'Linen Blue', pricePaise: 100000, mrpPaise: 129900, stock: 5 },
    });
    assert.equal(vRes.status, 201, JSON.stringify(vRes.data));
    variant = vRes.data;

    // Negative stock adjustment rejected
    const badAdj = await req('PATCH', `/api/products/variants/${variant.id}/stock`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { delta: -99, reason: 'manual_adjust' },
    });
    assert.equal(badAdj.status, 400);

    // Valid stock adjustment (+3 => stock 8)
    const adj = await req('PATCH', `/api/products/variants/${variant.id}/stock`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { delta: 3, reason: 'restock', refId: 'PO-1' },
    });
    assert.equal(adj.status, 200);
    assert.equal(adj.data.stock, 8);

    const ledger = await req('GET', `/api/products/variants/${variant.id}/ledger`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(ledger.status, 200);
    assert.ok(ledger.data.length >= 2);

    // /api/products/admin/all must not be swallowed by /:slug
    const adminAll = await req('GET', '/api/products/admin/all', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminAll.status, 200);
    assert.ok(Array.isArray(adminAll.data.items));
  });

  test('2. Order creation + Idempotency replay + Coupon + Atomic oversell block', async () => {
    const idemKey = `order-idem-${Date.now()}`;
    const orderPayload = {
      items: [{ productId: product.id, variantId: variant.id, qty: 2 }],
      address: {
        name: 'Aarav Test',
        phone: '9876543210',
        line1: '12 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      couponCode: coupon.code,
    };

    const first = await req('POST', '/api/orders', {
      headers: { Authorization: `Bearer ${customerToken}`, 'Idempotency-Key': idemKey },
      body: orderPayload,
    });
    assert.equal(first.status, 201, JSON.stringify(first.data));
    createdOrderIds.push(first.data.id);
    assert.equal(first.data.subtotalPaise, 200000);
    assert.equal(first.data.discountPaise, 20000); // 10%
    assert.equal(first.data.orderItems.length, 1);

    // Replay with same Idempotency-Key returns exact same order without double stock deduction
    const replay = await req('POST', '/api/orders', {
      headers: { Authorization: `Bearer ${customerToken}`, 'Idempotency-Key': idemKey },
      body: orderPayload,
    });
    assert.equal(replay.status, 201);
    assert.equal(replay.data.id, first.data.id);

    const vAfter = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    assert.equal(vAfter.stock, 6, 'Stock should decrement once (8 - 2 = 6)');

    // Oversell attempt (qty 10 > 6) must fail with 409 Conflict
    const oversell = await req('POST', '/api/orders', {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { ...orderPayload, items: [{ productId: product.id, variantId: variant.id, qty: 10 }] },
    });
    assert.equal(oversell.status, 409);

    // /api/orders/admin/stats must work (not swallowed by /:id)
    const stats = await req('GET', '/api/orders/admin/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(stats.status, 200);
    assert.ok(typeof stats.data.total === 'number');
  });

  test('3. Order RBAC isolation + Timeline note + Cancel restores stock', async () => {
    const orderId = createdOrderIds[0];

    // Another customer cannot read the order
    const forbidden = await req('GET', `/api/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(forbidden.status, 403);

    // Owner can read full detail
    const own = await req('GET', `/api/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert.equal(own.status, 200);
    assert.ok(Array.isArray(own.data.events));

    // Admin adds internal timeline note
    const note = await req('POST', `/api/orders/${orderId}/events`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { message: 'Gift wrap verified by packing desk' },
    });
    assert.equal(note.status, 201);

    // Cancel order restores stock (6 + 2 = 8)
    const cancel = await req('POST', `/api/orders/${orderId}/cancel`, {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { reason: 'Changed mind' },
    });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.data.order.status, 'cancelled');

    const vRestored = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    assert.equal(vRestored.stock, 8);
  });

  test('4. Full lifecycle: Order → Payment Verify → Shiprocket Fulfil & Webhook → Return (RMA) → Partial & Full Refund', async () => {
    // Create fresh order for full lifecycle
    const createRes = await req('POST', '/api/orders', {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        items: [{ productId: product.id, variantId: variant.id, qty: 1 }],
        address: {
          name: 'Aarav Lifecycle',
          phone: '9876543210',
          line1: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560001',
        },
      },
    });
    assert.equal(createRes.status, 201);
    const order = createRes.data;
    createdOrderIds.push(order.id);

    // 4a. Payment verification rejects bad HMAC, accepts valid HMAC
    const rzpOrderId = `order_test_${Date.now()}`;
    const rzpPayId = `pay_test_${Date.now()}`;
    const badVerify = await req('POST', '/api/payments/verify', {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPayId, razorpay_signature: 'deadbeef', orderId: order.id },
    });
    assert.equal(badVerify.status, 400);

    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${rzpOrderId}|${rzpPayId}`)
      .digest('hex');
    const goodVerify = await req('POST', '/api/payments/verify', {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { razorpay_order_id: rzpOrderId, razorpay_payment_id: rzpPayId, razorpay_signature: validSig, orderId: order.id },
    });
    assert.equal(goodVerify.status, 200, JSON.stringify(goodVerify.data));

    // 4b. Shiprocket serviceability check (valid & invalid pincode)
    const badPin = await req('GET', '/api/shiprocket/serviceability?pincode=123');
    assert.equal(badPin.status, 400);
    const goodPin = await req('GET', '/api/shiprocket/serviceability?pincode=560001');
    assert.equal(goodPin.status, 200);
    assert.equal(goodPin.data.serviceable, true);

    // 4c. Manual shipment fulfilment
    const awb = `AWB-${Date.now()}`;
    const shipRes = await req('POST', `/api/shiprocket/create-shipment/${order.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { provider: 'manual', carrier: 'Delhivery', awbCode: awb, trackingUrl: `https://track.test/${awb}` },
    });
    assert.equal(shipRes.status, 201, JSON.stringify(shipRes.data));
    assert.equal(shipRes.data.shipment.awbCode, awb);

    // 4d. Shiprocket webhook rejects bad token, accepts valid token → marks delivered
    const badHook = await req('POST', '/api/shiprocket/webhook', {
      headers: { 'x-api-key': 'wrong-token' },
      body: { awb, current_status: 'DELIVERED' },
    });
    assert.equal(badHook.status, 401);

    const goodHook = await req('POST', '/api/shiprocket/webhook', {
      headers: { 'x-api-key': process.env.SHIPROCKET_WEBHOOK_TOKEN },
      body: { awb, current_status: 'DELIVERED', scans: [{ location: 'Bengaluru', activity: 'Delivered' }] },
    });
    assert.equal(goodHook.status, 200);
    assert.equal(goodHook.data.status, 'delivered');

    // 4e. Customer requests Return (RMA)
    const rmaRes = await req('POST', '/api/returns', {
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        orderId: order.id,
        items: [{ orderItemId: order.orderItems[0].id, productId: product.id, variantId: variant.id, qty: 1 }],
        reason: 'Damaged cover',
        customerNotes: 'Corner bent during transit',
        resolution: 'refund',
      },
    });
    assert.equal(rmaRes.status, 201, JSON.stringify(rmaRes.data));
    const rma = rmaRes.data;
    assert.match(rma.rmaNumber, /^RMA-\d{8}-[A-F0-9]{4}$/);

    // Admin approves & marks received + restock
    const rmaPatch = await req('PATCH', `/api/returns/${rma.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { status: 'received', reverseAwb: 'REV-999', restock: true },
    });
    assert.equal(rmaPatch.status, 200);
    assert.equal(rmaPatch.data.restocked, true);

    // 4f. Partial refund, over-refund block, then full refund
    const half = Math.floor(order.totalPaise / 2);
    const partialRef = await req('POST', '/api/payments/refund', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { orderId: order.id, amountPaise: half, reason: 'Partial goodwill', manual: true },
    });
    assert.equal(partialRef.status, 200, JSON.stringify(partialRef.data));
    assert.equal(partialRef.data.orderStatus, 'partially_refunded');

    // Over-refund rejected
    const overRef = await req('POST', '/api/payments/refund', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { orderId: order.id, amountPaise: order.totalPaise, reason: 'Too much', manual: true },
    });
    assert.equal(overRef.status, 400);

    // Refund remaining balance + link RMA
    const rest = order.totalPaise - half;
    const fullRef = await req('POST', '/api/payments/refund', {
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { orderId: order.id, amountPaise: rest, reason: 'Final RMA refund', returnRequestId: rma.id, manual: true },
    });
    assert.equal(fullRef.status, 200);
    assert.equal(fullRef.data.orderStatus, 'refunded');
  });
});
