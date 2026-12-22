'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { validate, z } = require('../middleware/validate');
const { paginate, safeUser } = require('../lib/utils');

const updateCrmSchema = z.object({
  tags: z.array(z.string().max(40)).max(20).optional(),
  lifecycleStage: z.enum(['lead', 'trial', 'customer', 'repeat', 'vip', 'churned']).optional(),
  notes: z.string().max(3000).optional(),
  marketingOptIn: z.boolean().optional(),
});

const activitySchema = z.object({
  type: z.enum(['note', 'call', 'email', 'whatsapp', 'meeting']).default('note'),
  summary: z.string().min(2).max(300),
  meta: z.record(z.any()).optional(),
});

// ─── Admin: CRM segment summary counts ────────────────────────────────────────
router.get('/segments', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res, next) => {
  try {
    const [grouped, totalUsers] = await Promise.all([
      prisma.crmCustomer.groupBy({
        by: ['lifecycleStage'],
        _count: { _all: true },
        _sum: { ltvPaise: true },
      }),
      prisma.user.count({ where: { role: { in: ['user', 'USER'] } } }),
    ]);
    res.json({
      totalUsers,
      stages: grouped.map((g) => ({
        stage: g.lifecycleStage,
        count: g._count._all,
        ltvPaise: g._sum.ltvPaise || 0,
      })),
    });
  } catch (err) { next(err); }
});

// ─── Admin: paginated Customer 360 directory ──────────────────────────────────
router.get('/customers', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 25);
    const where = { role: { in: ['user', 'USER'] } };
    if (req.query.q) {
      where.OR = [
        { name: { contains: req.query.q, mode: 'insensitive' } },
        { email: { contains: req.query.q, mode: 'insensitive' } },
      ];
    }
    if (req.query.stage) {
      where.crmProfile = { is: { lifecycleStage: String(req.query.stage).toLowerCase() } };
    }
    if (req.query.tag) {
      where.crmProfile = { is: { tags: { has: String(req.query.tag) } } };
    }

    const [users, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        include: {
          crmProfile: true,
          _count: { select: { orders: true, bookings: true, supportTickets: true } },
        },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      items: users.map((u) => ({
        ...safeUser(u),
        crm: u.crmProfile || { tags: [], lifecycleStage: 'lead', ltvPaise: 0, notes: '', marketingOptIn: true },
        counts: u._count,
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) { next(err); }
});

// ─── Admin: single Customer 360 profile ───────────────────────────────────────
router.get('/customers/:userId', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.userId },
      include: {
        crmProfile: true,
        orders: { orderBy: { createdAt: 'desc' }, take: 20 },
        bookings: { orderBy: { startsAt: 'desc' }, take: 20 },
        supportTickets: { orderBy: { updatedAt: 'desc' }, take: 20 },
        returnRequests: { orderBy: { createdAt: 'desc' }, take: 10 },
        crmActivities: { orderBy: { createdAt: 'desc' }, take: 30 },
      },
    });
    if (!user) return res.status(404).json({ message: 'Customer not found.' });

    // Compute live LTV from non-cancelled orders + bookings
    const orderSpend = user.orders
      .filter((o) => !['cancelled', 'pending'].includes(String(o.status).toLowerCase()))
      .reduce((sum, o) => sum + Math.max(0, (o.totalPaise || 0) - (o.refundedPaise || 0)), 0);
    const bookingSpend = user.bookings
      .filter((b) => ['confirmed', 'completed'].includes(String(b.status).toLowerCase()))
      .reduce((sum, b) => sum + (b.amountPaise || 0), 0);

    res.json({
      user: safeUser(user),
      crm: user.crmProfile || {
        tags: [],
        lifecycleStage: orderSpend + bookingSpend > 0 ? 'customer' : 'lead',
        ltvPaise: orderSpend + bookingSpend,
        ordersCount: user.orders.length,
        sessionsCount: user.bookings.length,
        notes: '',
        marketingOptIn: true,
      },
      computedLtvPaise: orderSpend + bookingSpend,
      orders: user.orders,
      bookings: user.bookings,
      supportTickets: user.supportTickets,
      returnRequests: user.returnRequests,
      activities: user.crmActivities,
    });
  } catch (err) {
    if (err.code === 'P2023') return res.status(400).json({ message: 'Invalid user ID.' });
    next(err);
  }
});

// ─── Admin: update CRM tags, stage, notes, opt-in ─────────────────────────────
router.patch('/customers/:userId', authenticate, requirePermission('crm:write'), validate(updateCrmSchema), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.userId } });
    if (!user) return res.status(404).json({ message: 'Customer not found.' });

    const data = req.body;
    const profile = await prisma.$transaction(async (tx) => {
      const upserted = await tx.crmCustomer.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          tags: data.tags || [],
          lifecycleStage: data.lifecycleStage || 'lead',
          notes: data.notes || '',
          marketingOptIn: data.marketingOptIn ?? true,
        },
        update: data,
      });

      await tx.crmActivity.create({
        data: {
          userId: user.id,
          type: 'crm_updated',
          summary: `CRM profile updated${data.lifecycleStage ? ` → ${data.lifecycleStage}` : ''}`,
          meta: data,
          actorId: req.user.id,
        },
      });
      return upserted;
    });

    res.json(profile);
  } catch (err) { next(err); }
});

// ─── Admin: log CRM activity (call/note/email/meeting) ────────────────────────
router.post('/customers/:userId/activities', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), validate(activitySchema), async (req, res, next) => {
  try {
    const activity = await prisma.crmActivity.create({
      data: {
        userId: req.params.userId,
        type: req.body.type,
        summary: req.body.summary,
        meta: req.body.meta || null,
        actorId: req.user.id,
      },
    });
    res.status(201).json(activity);
  } catch (err) {
    if (err.code === 'P2003') return res.status(404).json({ message: 'Customer not found.' });
    next(err);
  }
});

module.exports = router;
