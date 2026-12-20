'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { validate, z } = require('../middleware/validate');
const { enqueue } = require('../lib/queues');

const attributionSchema = z.object({
  sessionId: z.string().max(80).optional(),
  utmSource: z.string().max(80).optional(),
  utmMedium: z.string().max(80).optional(),
  utmCampaign: z.string().max(120).optional(),
  utmTerm: z.string().max(120).optional(),
  utmContent: z.string().max(120).optional(),
  gclid: z.string().max(160).optional(),
  fbclid: z.string().max(160).optional(),
  landingPath: z.string().max(300).optional(),
  referrer: z.string().max(300).optional(),
  orderId: z.string().uuid().optional(),
  bookingId: z.string().uuid().optional(),
});

const conversionSchema = z.object({
  eventName: z.enum(['purchase', 'book_session', 'begin_checkout', 'sign_up', 'generate_lead']),
  valuePaise: z.number().int().min(0).default(0),
  currency: z.string().length(3).default('INR'),
  transactionId: z.string().max(120).optional(),
  gclid: z.string().max(160).optional(),
  fbclid: z.string().max(160).optional(),
  email: z.string().email().optional(),
});

function hashEmailSha256(email) {
  if (!email) return null;
  return crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
}

// ─── Public: record UTM / gclid / fbclid attribution touch ────────────────────
router.post('/attribution', writeRateLimit, optionalAuth, validate(attributionSchema), async (req, res, next) => {
  try {
    const d = req.body;
    const record = await prisma.marketingAttribution.create({
      data: {
        userId: req.user?.id || null,
        sessionId: d.sessionId || null,
        utmSource: d.utmSource || null,
        utmMedium: d.utmMedium || null,
        utmCampaign: d.utmCampaign || null,
        utmTerm: d.utmTerm || null,
        utmContent: d.utmContent || null,
        gclid: d.gclid || null,
        fbclid: d.fbclid || null,
        landingPath: d.landingPath || null,
        referrer: d.referrer || null,
        orderId: d.orderId || null,
        bookingId: d.bookingId || null,
      },
    });
    res.status(201).json({ ok: true, id: record.id });
  } catch (err) { next(err); }
});

// ─── Server-side GA4 / Google Ads / Meta CAPI conversion dispatch (privacy-safe) ─
// Strictly hashes email with SHA-256 and never accepts or forwards therapy/journal text.
router.post('/conversion', writeRateLimit, optionalAuth, validate(conversionSchema), async (req, res, next) => {
  try {
    const { eventName, valuePaise, currency, transactionId, gclid, fbclid, email } = req.body;
    const hashedEmail = hashEmailSha256(email || req.user?.email);

    const payload = {
      eventName,
      value: Number((valuePaise / 100).toFixed(2)),
      currency,
      transactionId: transactionId || null,
      gclid: gclid || null,
      fbclid: fbclid || null,
      hashedEmail,
      eventTime: Math.floor(Date.now() / 1000),
    };

    await enqueue('marketing', 'capi_conversion', payload);
    res.status(202).json({ ok: true, queued: true, eventName, hashedEmailPresent: Boolean(hashedEmail) });
  } catch (err) { next(err); }
});

// ─── Admin: campaign attribution & ROAS summary report ────────────────────────
router.get('/report', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const days = Math.min(365, Math.max(1, parseInt(req.query.days || '30', 10)));
    const since = new Date(Date.now() - days * 86400 * 1000);

    const [bySource, byCampaign, totalTouches, attributedOrders, attributedBookings] = await Promise.all([
      prisma.marketingAttribution.groupBy({
        by: ['utmSource'],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
      prisma.marketingAttribution.groupBy({
        by: ['utmCampaign'],
        where: { createdAt: { gte: since }, utmCampaign: { not: null } },
        _count: { _all: true },
      }),
      prisma.marketingAttribution.count({ where: { createdAt: { gte: since } } }),
      prisma.marketingAttribution.count({ where: { createdAt: { gte: since }, orderId: { not: null } } }),
      prisma.marketingAttribution.count({ where: { createdAt: { gte: since }, bookingId: { not: null } } }),
    ]);

    res.json({
      days,
      totalTouches,
      attributedOrders,
      attributedBookings,
      bySource: bySource.map((s) => ({ source: s.utmSource || 'direct', count: s._count._all })),
      byCampaign: byCampaign.map((c) => ({ campaign: c.utmCampaign, count: c._count._all })),
    });
  } catch (err) { next(err); }
});

module.exports = router;
