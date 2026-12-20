'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { sendMail } = require('../lib/mail');
const { paginate } = require('../lib/utils');

// ─── Public: subscribe ────────────────────────────────────────────────────────
router.post('/subscribe', writeRateLimit, verifyCaptcha, async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) return res.status(400).json({ message: 'Valid email required.' });

    const normalized = email.trim().toLowerCase();
    const existing = await prisma.newsletterSubscriber.findUnique({ where: { email: normalized } });
    if (existing && existing.status === 'confirmed') {
      return res.json({ message: 'You are already subscribed.' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    await prisma.newsletterSubscriber.upsert({
      where: { email: normalized },
      update: { token, status: 'pending' },
      create: { email: normalized, token, status: 'pending' },
    });

    const confirmUrl = `${process.env.WEBSITE_URL || 'http://localhost:3000'}/newsletter/confirm?t=${token}`;
    sendMail({
      to: normalized,
      subject: 'Confirm your Paniquill newsletter subscription',
      html: `<p>Welcome to Paniquill!</p><p>Click <a href="${confirmUrl}">here to confirm your subscription</a>.</p>`,
      text: `Confirm your Paniquill subscription: ${confirmUrl}`,
    }).catch(console.error);

    res.json({ message: 'Please check your email to confirm your subscription.' });
  } catch (err) { next(err); }
});

// ─── Public: confirm subscription ─────────────────────────────────────────────
router.get('/confirm', async (req, res, next) => {
  try {
    const { t } = req.query;
    if (!t) return res.status(400).json({ message: 'Invalid confirmation token.' });
    const sub = await prisma.newsletterSubscriber.findFirst({ where: { token: String(t) } });
    if (!sub) return res.status(404).json({ message: 'Token not found.' });

    await prisma.newsletterSubscriber.update({
      where: { id: sub.id },
      data: { status: 'confirmed', confirmedAt: new Date(), token: '' },
    });

    res.json({ message: 'Your subscription has been confirmed! Welcome to the Paniquill community.' });
  } catch (err) { next(err); }
});

// ─── Public: unsubscribe ──────────────────────────────────────────────────────
router.get('/unsubscribe', async (req, res, next) => {
  try {
    const { email } = req.query;
    if (!email) return res.status(400).json({ message: 'Email required.' });
    await prisma.newsletterSubscriber.updateMany({
      where: { email: String(email).toLowerCase() },
      data: { status: 'unsubscribed' },
    });
    res.json({ message: 'You have been unsubscribed.' });
  } catch (err) { next(err); }
});

// ─── Admin: list subscribers ──────────────────────────────────────────────────
router.get('/admin/all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit);
    const [items, total] = await prisma.$transaction([
      prisma.newsletterSubscriber.findMany({ skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.newsletterSubscriber.count(),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

module.exports = router;
