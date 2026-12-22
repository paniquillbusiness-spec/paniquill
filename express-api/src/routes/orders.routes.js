'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { validate, z } = require('../middleware/validate');
const { idempotency } = require('../middleware/idempotency');
const { writeRateLimit } = require('../middleware/rateLimit');
const { paginate } = require('../lib/utils');
const { cacheDelPrefix } = require('../lib/redis');
const { enqueue } = require('../lib/queues');

const addressSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(6).max(20),
  line1: z.string().min(4).max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  pincode: z.string().min(4).max(12),
  country: z.string().max(60).default('India'),
});

const itemSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().optional(),
  qty: z.number().int().min(1).max(50),
});

const createOrderSchema = z.object({
  items: z.array(itemSchema).min(1).max(30),
  address: addressSchema,
  couponCode: z.string().max(40).optional(),
  gift: z.object({
    message: z.string().max(500).default(''),
    recipient: addressSchema.nullable().default(null),
    hidePrices: z.boolean().default(false),
  }).optional(),
  guestEmail: z.string().email().optional(),
});

const VALID_ORDER_STATUSES = [
  'pending', 'paid', 'processing', 'packed', 'shipped',
  'in_transit', 'out_for_delivery', 'delivered', 'cancelled',
  'partially_refunded', 'refunded', 'rto',
];

// ─── Create order (cart → order, atomic stock reservation + idempotency) ──────
router.post('/', writeRateLimit, optionalAuth, idempotency(), validate(createOrderSchema), async (req, res, next) => {
  try {
    const { items, address, couponCode, gift, guestEmail } = req.body;
    const userId = req.user?.id || null;

    const productIds = [...new Set(items.map((i) => i.productId))];
    const variantIds = [...new Set(items.map((i) => i.variantId).filter(Boolean))];

    const [products, variants] = await Promise.all([
      prisma.product.findMany({ where: { id: { in: productIds }, active: true } }),
      variantIds.length
        ? prisma.productVariant.findMany({ where: { id: { in: variantIds }, active: true } })
        : Promise.resolve([]),
    ]);

    if (products.length !== productIds.length) {
      return res.status(400).json({ message: 'One or more products are unavailable.' });
    }
    if (variants.length !== variantIds.length) {
      return res.status(400).json({ message: 'One or more product variants are unavailable.' });
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    // Build line items and compute subtotal
    let subtotalPaise = 0;
    const resolvedLines = items.map((i) => {
      const p = productMap.get(i.productId);
      const v = i.variantId ? variantMap.get(i.variantId) : null;
      if (v && v.productId !== p.id) {
        throw Object.assign(new Error('Variant does not belong to specified product.'), { status: 400 });
      }
      const unitPricePaise = v ? v.pricePaise : p.pricePaise;
      subtotalPaise += unitPricePaise * i.qty;
      return {
        productId: p.id,
        variantId: v ? v.id : null,
        sku: v ? v.sku : null,
        name: v ? `${p.name} — ${v.title}` : p.name,
        qty: i.qty,
        unitPaise: unitPricePaise,
      };
    });

    // Coupon lookup (uses actual `coupons` table)
    let discountPaise = 0;
    let appliedCoupon = null;
    if (couponCode) {
      const code = await prisma.coupons.findUnique({
        where: { code: couponCode.trim().toUpperCase() },
      });
      if (
        code &&
        code.active &&
        (!code.expiresAt || code.expiresAt > new Date()) &&
        (!code.maxUses || code.used < code.maxUses)
      ) {
        discountPaise = code.percentOff > 0
          ? Math.floor((subtotalPaise * code.percentOff) / 100)
          : Math.min(code.amountOffPaise || 0, subtotalPaise);
        appliedCoupon = code;
      }
    }

    const taxablePaise = Math.max(0, subtotalPaise - discountPaise);
    const gstPaise = Math.floor(taxablePaise * 0.18);
    const totalPaise = taxablePaise + gstPaise;

    // Atomic transaction: reserve stock with `gte: qty` guard (prevents overselling)
    const order = await prisma.$transaction(async (tx) => {
      for (const line of resolvedLines) {
        if (line.variantId) {
          const updated = await tx.productVariant.updateMany({
            where: { id: line.variantId, stock: { gte: line.qty } },
            data: { stock: { decrement: line.qty } },
          });
          if (updated.count === 0) {
            throw Object.assign(new Error(`Insufficient stock for ${line.name}.`), { status: 409 });
          }
        } else {
          const updated = await tx.product.updateMany({
            where: { id: line.productId, stock: { gte: line.qty } },
            data: { stock: { decrement: line.qty } },
          });
          if (updated.count === 0) {
            throw Object.assign(new Error(`Insufficient stock for ${line.name}.`), { status: 409 });
          }
        }
      }

      if (appliedCoupon) {
        const couponRes = await tx.coupons.updateMany({
          where: {
            id: appliedCoupon.id,
            ...(appliedCoupon.maxUses ? { used: { lt: appliedCoupon.maxUses } } : {}),
          },
          data: { used: { increment: 1 } },
        });
        if (couponRes.count === 0) {
          throw Object.assign(new Error('Coupon usage limit reached.'), { status: 409 });
        }
      }

      const storedAddress = guestEmail ? { ...address, email: guestEmail } : address;

      const created = await tx.order.create({
        data: {
          userId,
          address: storedAddress,
          gift: gift || null,
          subtotalPaise,
          discountPaise,
          gstPaise,
          totalPaise,
          couponCode: appliedCoupon ? appliedCoupon.code : null,
          items: resolvedLines,
          orderItems: {
            create: resolvedLines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
              sku: l.sku,
              title: l.name,
              qty: l.qty,
              unitPricePaise: l.unitPaise,
              taxPaise: Math.floor(l.unitPaise * l.qty * 0.18),
            })),
          },
          events: {
            create: {
              type: 'order_created',
              message: `Order created (${resolvedLines.length} item(s), ₹${(totalPaise / 100).toFixed(2)})`,
              actorId: userId,
            },
          },
        },
        include: { orderItems: true, events: true },
      });

      // Record variant inventory ledger entries
      for (const line of resolvedLines) {
        if (line.variantId) {
          await tx.inventoryLedger.create({
            data: {
              variantId: line.variantId,
              delta: -line.qty,
              reason: 'order_reserved',
              refId: created.id,
              actorId: userId,
            },
          });
        }
      }

      return created;
    });

    await cacheDelPrefix('cache:products:');
    enqueue('alerts', 'order_created', {
      channel: 'orders',
      title: `New Order #${order.id.slice(0, 8)}`,
      message: `${address.name} (${address.city}) — ₹${(order.totalPaise / 100).toFixed(2)}`,
    }).catch(() => {});

    res.status(201).json(order);
  } catch (err) { next(err); }
});

// ─── Admin: stats (MUST be before /:id) ───────────────────────────────────────
router.get('/admin/stats', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res, next) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [total, todayCount, unfulfilled, revenue] = await prisma.$transaction([
      prisma.order.count(),
      prisma.order.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.order.count({ where: { status: { in: ['paid', 'processing', 'packed'] } } }),
      prisma.order.aggregate({
        _sum: { totalPaise: true, refundedPaise: true },
        where: { status: { notIn: ['cancelled', 'pending'] } },
      }),
    ]);
    res.json({
      total,
      today: todayCount,
      unfulfilled,
      totalRevenuePaise: revenue._sum.totalPaise || 0,
      totalRefundedPaise: revenue._sum.refundedPaise || 0,
    });
  } catch (err) { next(err); }
});

// ─── Get user's orders ────────────────────────────────────────────────────────
router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit);
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where: { userId: req.user.id },
        include: {
          orderItems: true,
          shipments: { orderBy: { createdAt: 'desc' } },
          returnRequests: { orderBy: { createdAt: 'desc' } },
        },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where: { userId: req.user.id } }),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: list all orders ───────────────────────────────────────────────────
router.get('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit);
    const where = {};
    if (req.query.status) where.status = req.query.status.toLowerCase();
    if (req.query.q) {
      where.OR = [
        { trackingId: { contains: req.query.q, mode: 'insensitive' } },
        { couponCode: { contains: req.query.q, mode: 'insensitive' } },
        { user: { email: { contains: req.query.q, mode: 'insensitive' } } },
        { user: { name: { contains: req.query.q, mode: 'insensitive' } } },
      ];
    }
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        include: {
          user: { select: { email: true, name: true } },
          orderItems: true,
          shipments: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Get single order (owner or admin) — full Shopify-style detail ────────────
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, email: true, name: true } },
        orderItems: true,
        shipments: { orderBy: { createdAt: 'desc' } },
        returnRequests: { orderBy: { createdAt: 'desc' } },
        refunds: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const isOwner = req.user.id === order.userId;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase());
    if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Access denied.' });
    res.json(order);
  } catch (err) {
    if (err.code === 'P2023') return res.status(400).json({ message: 'Invalid order ID.' });
    next(err);
  }
});

// ─── Admin: update order status / tracking + timeline event ───────────────────
router.patch('/:id', authenticate, requirePermission('orders:write'), async (req, res, next) => {
  try {
    const data = {};
    if (req.body.status !== undefined) {
      const normalized = String(req.body.status).toLowerCase();
      if (!VALID_ORDER_STATUSES.includes(normalized)) {
        return res.status(400).json({ message: `Invalid status. Allowed: ${VALID_ORDER_STATUSES.join(', ')}` });
      }
      data.status = normalized;
      if (normalized === 'delivered') data.deliveredAt = new Date();
    }
    if (req.body.trackingId !== undefined) data.trackingId = String(req.body.trackingId);
    if (req.body.carrier !== undefined) data.carrier = String(req.body.carrier);

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: req.params.id },
        data,
        include: { user: { select: { email: true, name: true } }, orderItems: true, shipments: true, events: { orderBy: { createdAt: 'desc' } } },
      });
      await tx.orderEvent.create({
        data: {
          orderId: updated.id,
          type: 'order_updated',
          message: req.body.note || `Order updated${data.status ? ` → ${data.status}` : ''}`,
          meta: data,
          actorId: req.user.id,
        },
      });
      return updated;
    });

    if (data.status && ['shipped', 'out_for_delivery', 'delivered'].includes(data.status)) {
      const to = order.user?.email || order.address?.email;
      if (to) {
        const ordersFrom = `"${process.env.EMAIL_FROM_NAME || 'Paniquill'} Orders" <${process.env.EMAIL_FROM_ORDERS || 'orders@paniquill.com'}>`;
        const label = data.status.replace(/_/g, ' ');
        enqueue('email', 'generic', {
          from: ordersFrom,
          to,
          subject: `Paniquill Order #${order.id.slice(0, 8).toUpperCase()} — ${label}`,
          text: `Hi ${order.user?.name || 'there'},\n\nYour Paniquill order #${order.id.slice(0, 8).toUpperCase()} status is now: ${label}.${order.trackingId ? `\nTracking ID: ${order.trackingId}${order.carrier ? ` (${order.carrier})` : ''}` : ''}\n\nWarmly,\nPaniquill`,
        }).catch(() => {});
      }
    }

    res.json(order);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Order not found.' });
    next(err);
  }
});

// ─── Admin: add internal timeline note ────────────────────────────────────────
router.post('/:id/events', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ message: 'Message is required.' });
    const event = await prisma.orderEvent.create({
      data: {
        orderId: req.params.id,
        type: 'staff_note',
        message: message.slice(0, 1000),
        actorId: req.user.id,
      },
    });
    res.status(201).json(event);
  } catch (err) {
    if (err.code === 'P2003') return res.status(404).json({ message: 'Order not found.' });
    next(err);
  }
});

// ─── Cancel order (owner if pending/paid, or admin) + atomic restock ──────────
router.post('/:id/cancel', authenticate, idempotency(), async (req, res, next) => {
  try {
    const reason = String(req.body.reason || 'Cancelled').slice(0, 200);
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase());

    const cancelled = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: req.params.id },
        include: { orderItems: true },
      });
      if (!order) throw Object.assign(new Error('Order not found.'), { status: 404 });
      if (!isAdmin && order.userId !== req.user.id) {
        throw Object.assign(new Error('Access denied.'), { status: 403 });
      }
      if (['shipped', 'delivered', 'cancelled', 'refunded'].includes(order.status)) {
        throw Object.assign(new Error(`Cannot cancel order in '${order.status}' state.`), { status: 400 });
      }

      // Restore stock atomically
      for (const item of order.orderItems) {
        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.qty } },
          });
          await tx.inventoryLedger.create({
            data: {
              variantId: item.variantId,
              delta: item.qty,
              reason: 'order_cancelled',
              refId: order.id,
              actorId: req.user.id,
            },
          });
        } else if (item.productId) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.qty } },
          }).catch(() => {});
        }
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: { status: 'cancelled' },
        include: { user: { select: { email: true, name: true } } },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: 'order_cancelled',
          message: `Order cancelled: ${reason}`,
          actorId: req.user.id,
        },
      });

      return updated;
    });

    await cacheDelPrefix('cache:products:');
    const cancelTo = cancelled.user?.email || cancelled.address?.email;
    if (cancelTo) {
      const ordersFrom = `"${process.env.EMAIL_FROM_NAME || 'Paniquill'} Orders" <${process.env.EMAIL_FROM_ORDERS || 'orders@paniquill.com'}>`;
      enqueue('email', 'generic', {
        from: ordersFrom,
        to: cancelTo,
        subject: `Paniquill Order #${cancelled.id.slice(0, 8).toUpperCase()} Cancelled`,
        text: `Hi ${cancelled.user?.name || 'there'},\n\nYour Paniquill order #${cancelled.id.slice(0, 8).toUpperCase()} has been cancelled (${reason}).${cancelled.paidAt ? ' If you paid online, our team will process your refund shortly.' : ''}\n\nWarmly,\nPaniquill`,
      }).catch(() => {});
    }
    res.json({ ok: true, order: cancelled });
  } catch (err) { next(err); }
});

module.exports = router;
