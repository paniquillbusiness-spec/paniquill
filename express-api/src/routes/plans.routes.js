'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { paymentRateLimit } = require('../middleware/rateLimit');
const { slugify } = require('../lib/utils');
const { sendMail } = require('../lib/mail');

function getRazorpay() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (
    process.env.RAZORPAY_TEST_MODE === 'true' ||
    !keyId || !keySecret ||
    keyId.includes('placeholder') || keySecret.includes('placeholder')
  ) {
    return null;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function safeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function pickPlanFields(body = {}) {
  const data = {};
  if (body.name !== undefined) data.name = String(body.name).trim().slice(0, 120);
  if (body.slug !== undefined && String(body.slug).trim()) data.slug = slugify(String(body.slug));
  if (body.description !== undefined) data.description = String(body.description).trim().slice(0, 500);
  if (body.badge !== undefined) data.badge = body.badge ? String(body.badge).trim().slice(0, 40) : null;
  if (body.features !== undefined) {
    data.features = Array.isArray(body.features)
      ? body.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 15)
      : [];
  }
  const days = body.periodDays ?? body.intervalDays;
  if (days !== undefined) data.periodDays = Math.max(1, parseInt(days, 10) || 30);
  if (body.pricePaise !== undefined) data.pricePaise = Math.max(0, parseInt(body.pricePaise, 10) || 0);
  if (body.mrpPaise !== undefined) data.mrpPaise = Math.max(0, parseInt(body.mrpPaise, 10) || 0);
  if (body.active !== undefined) data.active = Boolean(body.active);
  if (body.sortOrder !== undefined) data.sortOrder = parseInt(body.sortOrder, 10) || 0;
  return data;
}

// ─── Public: list active membership plans from PostgreSQL ─────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });
    res.json(plans);
  } catch (err) { next(err); }
});

// ─── Customer: initiate membership plan checkout (server-side price lookup) ───
router.post('/checkout', authenticate, paymentRateLimit, async (req, res, next) => {
  try {
    const { planId } = req.body || {};
    if (!planId) return res.status(400).json({ message: 'planId is required.' });

    const plan = await prisma.plan.findUnique({ where: { id: planId } });
    if (!plan || !plan.active) return res.status(404).json({ message: 'Selected membership plan is unavailable.' });

    const rzp = getRazorpay();
    let gatewayOrderId = `plan_test_${crypto.randomBytes(6).toString('hex')}`;
    let testMode = !rzp;

    if (rzp) {
      try {
        const rzpOrder = await rzp.orders.create({
          amount: plan.pricePaise,
          currency: 'INR',
          receipt: `plan_${req.user.id.slice(0, 8)}_${Date.now()}`,
          notes: { planId: plan.id, userId: req.user.id },
        });
        gatewayOrderId = rzpOrder.id;
      } catch (rzpErr) {
        const desc = rzpErr?.error?.description || rzpErr?.message || 'Razorpay order creation failed.';
        console.error('[Plans Razorpay Error]', rzpErr?.statusCode || 500, desc);
        return res.status(502).json({ message: `Payment gateway error: ${desc}` });
      }
    }

    const planOrder = await prisma.plan_orders.create({
      data: {
        users: { connect: { id: req.user.id } },
        planName: plan.name,
        periodDays: plan.periodDays,
        amountPaise: plan.pricePaise,
        status: 'pending',
        gatewayOrderId,
      },
    });

    await prisma.paymentAttempt.create({
      data: {
        userId: req.user.id,
        planOrderId: planOrder.id,
        gateway: testMode ? 'razorpay_test' : 'razorpay',
        gatewayOrderId,
        amountPaise: plan.pricePaise,
        status: 'initiated',
      },
    }).catch(() => {});

    res.status(201).json({
      planOrderId: planOrder.id,
      gatewayOrderId,
      amountPaise: plan.pricePaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID || null,
      testMode,
      plan,
    });
  } catch (err) { next(err); }
});

// ─── Customer: verify membership payment & activate subscription ──────────────
router.post('/verify', authenticate, paymentRateLimit, async (req, res, next) => {
  try {
    const { planOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature, testConfirm } = req.body || {};
    if (!planOrderId) return res.status(400).json({ message: 'planOrderId is required.' });

    const planOrder = await prisma.plan_orders.findUnique({ where: { id: planOrderId } });
    if (!planOrder || planOrder.userId !== req.user.id) {
      return res.status(404).json({ message: 'Plan order not found.' });
    }
    if (planOrder.status === 'paid') {
      return res.json({ ok: true, alreadyActivated: true });
    }

    const isDevTest = process.env.NODE_ENV !== 'production' && (testConfirm === true || process.env.RAZORPAY_TEST_MODE === 'true');
    if (!isDevTest) {
      const secret = process.env.RAZORPAY_KEY_SECRET || '';
      if (!secret || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Missing payment verification signature.' });
      }
      const expected = crypto.createHmac('sha256', secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
      if (!safeHexEqual(expected, String(razorpay_signature))) {
        return res.status(400).json({ message: 'Invalid payment signature.' });
      }
    }

    const paymentRef = razorpay_payment_id || `pay_plan_test_${crypto.randomBytes(6).toString('hex')}`;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const baseDate = user?.planActiveUntil && new Date(user.planActiveUntil) > new Date()
      ? new Date(user.planActiveUntil)
      : new Date();
    const nextUntil = new Date(baseDate.getTime() + planOrder.periodDays * 24 * 3600 * 1000);

    await prisma.$transaction([
      prisma.plan_orders.update({
        where: { id: planOrder.id },
        data: { status: 'paid', paymentRef, paidAt: new Date() },
      }),
      prisma.user.update({
        where: { id: req.user.id },
        data: { planActiveUntil: nextUntil, lastTrialReminder: null },
      }),
      prisma.paymentAttempt.create({
        data: {
          userId: req.user.id,
          planOrderId: planOrder.id,
          gateway: isDevTest ? 'razorpay_test' : 'razorpay',
          gatewayOrderId: razorpay_order_id || planOrder.gatewayOrderId,
          gatewayPaymentId: paymentRef,
          amountPaise: planOrder.amountPaise,
          status: 'captured',
        },
      }),
    ]);

    if (user?.email) {
      sendMail({
        to: user.email,
        subject: `Paniquill Membership Active — ${planOrder.planName}`,
        text: `Hi ${user.name},\n\nThank you for subscribing to ${planOrder.planName} (₹${(planOrder.amountPaise / 100).toFixed(2)}).\nYour membership is active until ${nextUntil.toLocaleDateString('en-IN')}.\n\nWarm regards,\nPaniquill`,
        html: `<div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#FDF8F4;border:1px solid #EBE0D6;border-radius:16px;color:#003366;">
          <h2 style="margin:0 0 8px;">Your Paniquill Membership is Active</h2>
          <p>Hi <strong>${user.name}</strong>,</p>
          <p>Thank you for activating <strong>${planOrder.planName}</strong> (₹${(planOrder.amountPaise / 100).toFixed(2)}).</p>
          <p>Your full access to the Anxiety Meter, Daily Reflections, Mood Mirror, and AI Companion is active until <strong>${nextUntil.toLocaleDateString('en-IN', { dateStyle: 'long' })}</strong>.</p>
        </div>`,
      }).catch(() => {});
    }

    res.json({ ok: true, planActiveUntil: nextUntil.toISOString(), planName: planOrder.planName });
  } catch (err) { next(err); }
});

// ─── Admin: list all plans + subscriber counts ────────────────────────────────
router.get('/admin', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res, next) => {
  try {
    const [plans, recentOrders] = await Promise.all([
      prisma.plan.findMany({ orderBy: { sortOrder: 'asc' } }),
      prisma.plan_orders.findMany({
        where: { status: 'paid' },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { users: { select: { name: true, email: true, planActiveUntil: true } } },
      }),
    ]);
    res.json({ items: plans, recentSubscriptions: recentOrders });
  } catch (err) { next(err); }
});

// ─── Admin: create plan ───────────────────────────────────────────────────────
router.post('/', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const data = pickPlanFields(req.body);
    if (!data.name || data.name.length < 2) return res.status(400).json({ message: 'Plan name is required.' });
    if (!data.slug) data.slug = slugify(data.name);
    if (data.pricePaise === undefined) return res.status(400).json({ message: 'Plan pricePaise is required.' });
    if (!data.periodDays) data.periodDays = 30;
    const plan = await prisma.plan.create({ data });
    res.status(201).json(plan);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'Plan slug already exists.' });
    next(err);
  }
});

// ─── Admin: update plan (explicit allowlist — no mass assignment) ─────────────
router.put('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const data = pickPlanFields(req.body);
    const plan = await prisma.plan.update({ where: { id: req.params.id }, data });
    res.json(plan);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Plan not found.' });
    next(err);
  }
});

// ─── Admin: delete plan ───────────────────────────────────────────────────────
router.delete('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.plan.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Plan not found.' });
    next(err);
  }
});

module.exports = router;
