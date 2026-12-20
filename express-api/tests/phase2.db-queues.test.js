'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

process.env.NODE_ENV = 'test';
require('dotenv').config();
const prisma = require('../src/prisma');
const { QUEUE_NAMES, enqueueJob, getQueuesHealth } = require('../src/lib/queues');
const { sendCliqAlert } = require('../src/lib/zohoCliq');

test.after(async () => {
  await prisma.$disconnect();
});

test('1. All Phase 1 & Phase 2 PostgreSQL tables exist in paniquilldb', async () => {
  const rows = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  `;
  const names = new Set(rows.map((r) => r.tablename));

  const requiredTables = [
    'users', 'products', 'orders', 'therapists', 'bookings', 'blog_posts', 'reviews',
    'refresh_tokens', 'security_events', 'staff_invites', 'addresses',
    'product_variants', 'inventory_ledger', 'order_items', 'shipments',
    'return_requests', 'refunds', 'order_events',
    'support_tickets', 'ticket_messages', 'crm_customers', 'crm_activities',
    'marketing_attributions',
  ];
  for (const t of requiredTables) {
    assert.ok(names.has(t), `Missing PostgreSQL table: ${t}`);
  }
});

test('2. End-to-end relational CRUD across products, variants, inventory, orders, shipments, returns, refunds, support & marketing', async () => {
  const tag = crypto.randomBytes(4).toString('hex');

  const product = await prisma.product.create({
    data: {
      slug: `test-prod-${tag}`,
      name: 'Test Journal',
      tagline: 'Test',
      description: 'Test desc',
      pricePaise: 170000,
      mrpPaise: 250000,
      stock: 10,
    },
  });

  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      sku: `SKU-${tag}`,
      title: 'Hardcover A5',
      pricePaise: 170000,
      mrpPaise: 250000,
      stock: 10,
    },
  });

  const ledger = await prisma.inventoryLedger.create({
    data: { variantId: variant.id, delta: -1, reason: 'order_reserved', refId: `ord-${tag}` },
  });

  const order = await prisma.order.create({
    data: {
      items: [{ sku: variant.sku, qty: 1, pricePaise: 170000 }],
      address: { fullName: 'Test Buyer', city: 'Bengaluru', pincode: '560001' },
      totalPaise: 170000,
      subtotalPaise: 170000,
      status: 'paid',
    },
  });

  const orderItem = await prisma.orderItem.create({
    data: {
      orderId: order.id,
      productId: product.id,
      variantId: variant.id,
      sku: variant.sku,
      title: product.name,
      qty: 1,
      unitPricePaise: 170000,
    },
  });

  const shipment = await prisma.shipment.create({
    data: { orderId: order.id, awbCode: `AWB-${tag}`, courierName: 'Delhivery', status: 'in_transit' },
  });

  const ret = await prisma.returnRequest.create({
    data: {
      orderId: order.id,
      rmaNumber: `RMA-${tag}`,
      items: [{ sku: variant.sku, qty: 1 }],
      reason: 'Damaged cover',
    },
  });

  const refund = await prisma.refund.create({
    data: { orderId: order.id, returnRequestId: ret.id, amountPaise: 170000, reason: 'RMA approved', status: 'processed' },
  });

  const evt = await prisma.orderEvent.create({
    data: { orderId: order.id, type: 'refund_processed', message: 'Full refund issued' },
  });

  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber: `TKT-${tag}`,
      customerEmail: `buyer-${tag}@example.com`,
      customerName: 'Test Buyer',
      subject: 'Order help',
      orderId: order.id,
      messages: {
        create: [{ senderType: 'customer', body: 'Need help with my journal delivery.' }],
      },
    },
    include: { messages: true },
  });

  const attr = await prisma.marketingAttribution.create({
    data: { orderId: order.id, utmSource: 'google', utmMedium: 'cpc', utmCampaign: 'anxiety-journal', gclid: `gclid-${tag}` },
  });

  // Verify relational read
  const hydratedOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { orderItems: true, shipments: true, returnRequests: true, refunds: true, events: true },
  });
  assert.equal(hydratedOrder.orderItems.length, 1);
  assert.equal(hydratedOrder.shipments[0].awbCode, `AWB-${tag}`);
  assert.equal(hydratedOrder.returnRequests[0].rmaNumber, `RMA-${tag}`);
  assert.equal(hydratedOrder.refunds[0].amountPaise, 170000);
  assert.equal(hydratedOrder.events[0].type, 'refund_processed');
  assert.equal(ticket.messages.length, 1);
  assert.equal(attr.utmSource, 'google');
  assert.equal(ledger.delta, -1);
  assert.equal(orderItem.qty, 1);

  // Clean up test rows
  await prisma.marketingAttribution.delete({ where: { id: attr.id } });
  await prisma.supportTicket.delete({ where: { id: ticket.id } });
  await prisma.refund.delete({ where: { id: refund.id } });
  await prisma.order.delete({ where: { id: order.id } });
  await prisma.product.delete({ where: { id: product.id } });
});

test('3. BullMQ queue registry & graceful inline fallback execution', async () => {
  assert.deepEqual(QUEUE_NAMES, ['email', 'fulfilment', 'payments', 'reminders', 'marketing', 'alerts']);
  let ran = false;
  const res = await enqueueJob('email', 'test-mail', { to: 'a@b.com' }, {}, async () => {
    ran = true;
  });
  assert.equal(res.queued, true);
  await new Promise((r) => setTimeout(r, 30));
  if (res.mode === 'inline-fallback') assert.equal(ran, true);

  const health = await getQueuesHealth();
  assert.ok(health.email && health.fulfilment && health.payments && health.alerts);
});

test('4. Zoho Cliq webhook notifier gracefully no-ops when webhook env is unset', async () => {
  const prev = process.env.ZOHO_CLIQ_WEBHOOK_ORDERS;
  delete process.env.ZOHO_CLIQ_WEBHOOK_ORDERS;
  const res = await sendCliqAlert('orders', { title: 'Test', text: 'Hello' });
  assert.equal(res.sent, false);
  if (prev) process.env.ZOHO_CLIQ_WEBHOOK_ORDERS = prev;
});
