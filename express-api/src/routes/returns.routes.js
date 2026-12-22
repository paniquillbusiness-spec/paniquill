'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { idempotency } = require('../middleware/idempotency');
const { validate, z } = require('../middleware/validate');
const { paginate } = require('../lib/utils');
const { cacheDelPrefix } = require('../lib/redis');
const { enqueue } = require('../lib/queues');

const createReturnSchema = z.object({
  orderId: z.string().uuid(),
  items: z.array(z.object({
    orderItemId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
    variantId: z.string().uuid().optional(),
    title: z.string().max(160).optional(),
    qty: z.number().int().min(1).max(50),
  })).min(1),
  reason: z.string().min(3).max(120),
  customerNotes: z.string().max(1000).default(''),
  evidenceUrls: z.array(z.string().max(500)).max(5).default([]),
  resolution: z.enum(['refund', 'exchange', 'store_credit']).default('refund'),
});

const updateReturnSchema = z.object({
  status: z.enum(['requested', 'approved', 'rejected', 'pickup_scheduled', 'received', 'refunded']),
  reverseAwb: z.string().max(80).optional(),
  restock: z.boolean().default(false),
  note: z.string().max(500).optional(),
});

function generateRmaNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `RMA-${date}-${rand}`;
}

// ─── Customer: submit return / exchange request ───────────────────────────────
router.post('/', authenticate, idempotency(), validate(createReturnSchema), async (req, res, next) => {
  try {
    const { orderId, items, reason, customerNotes, evidenceUrls, resolution } = req.body;

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase());
    if (!isAdmin && order.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (['pending', 'cancelled', 'refunded'].includes(order.status)) {
      return res.status(400).json({ message: `Cannot request a return for an order in '${order.status}' state.` });
    }

    const rma = await prisma.$transaction(async (tx) => {
      const created = await tx.returnRequest.create({
        data: {
          orderId,
          userId: req.user.id,
          rmaNumber: generateRmaNumber(),
          items,
          reason,
          customerNotes,
          evidenceUrls,
          resolution,
          status: 'requested',
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId,
          type: 'return_requested',
          message: `Return ${created.rmaNumber} requested (${resolution}): ${reason}`,
          meta: { returnRequestId: created.id, rmaNumber: created.rmaNumber },
          actorId: req.user.id,
        },
      });

      return created;
    });

    enqueue('alerts', 'return_requested', {
      channel: 'support',
      title: `New Return ${rma.rmaNumber}`,
      message: `Order #${orderId.slice(0, 8)} — ${reason} (${resolution})`,
    }).catch(() => {});

    res.status(201).json(rma);
  } catch (err) { next(err); }
});

// ─── Customer: list own return requests ───────────────────────────────────────
router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const items = await prisma.returnRequest.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items });
  } catch (err) { next(err); }
});

// ─── Admin: list all return requests (RMA queue) ──────────────────────────────
router.get('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit);
    const where = {};
    if (req.query.status) where.status = req.query.status.toLowerCase();
    const [items, total] = await prisma.$transaction([
      prisma.returnRequest.findMany({
        where,
        include: {
          order: { select: { id: true, status: true, totalPaise: true, address: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.returnRequest.count({ where }),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: approve / reject / schedule pickup / mark received & restock ──────
router.patch('/:id', authenticate, requirePermission('returns:write'), validate(updateReturnSchema), async (req, res, next) => {
  try {
    const { status, reverseAwb, restock, note } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.returnRequest.findUnique({
        where: { id: req.params.id },
        include: { user: { select: { email: true, name: true } } },
      });
      if (!existing) throw Object.assign(new Error('Return request not found.'), { status: 404 });

      const shouldRestock = restock && !existing.restocked;

      if (shouldRestock && Array.isArray(existing.items)) {
        for (const item of existing.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.qty } },
            });
            await tx.inventoryLedger.create({
              data: {
                variantId: item.variantId,
                delta: item.qty,
                reason: 'return_restock',
                refId: existing.id,
                actorId: req.user.id,
              },
            });
          } else if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.qty } },
            }).catch(() => {});
          }
          if (item.orderItemId) {
            await tx.orderItem.update({
              where: { id: item.orderItemId },
              data: { returnedQty: { increment: item.qty } },
            }).catch(() => {});
          }
        }
      }

      const rma = await tx.returnRequest.update({
        where: { id: existing.id },
        data: {
          status,
          ...(reverseAwb !== undefined ? { reverseAwb } : {}),
          ...(shouldRestock ? { restocked: true } : {}),
          reviewedById: req.user.id,
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: existing.orderId,
          type: 'return_updated',
          message: note || `Return ${existing.rmaNumber} → ${status}${shouldRestock ? ' (restocked)' : ''}`,
          meta: { returnRequestId: existing.id, status, reverseAwb, restocked: shouldRestock },
          actorId: req.user.id,
        },
      });

      return { rma, userEmail: existing.user?.email };
    });

    if (restock) await cacheDelPrefix('cache:products:');
    if (updated.userEmail) {
      enqueue('email', 'generic', {
        to: updated.userEmail,
        subject: `Update on your Paniquill Return ${updated.rma.rmaNumber}`,
        text: `Your return request (${updated.rma.rmaNumber}) is now: ${updated.rma.status}.${updated.rma.reverseAwb ? ` Reverse Pickup AWB: ${updated.rma.reverseAwb}` : ''}`,
      }).catch(() => {});
    }

    res.json(updated.rma);
  } catch (err) { next(err); }
});

module.exports = router;
