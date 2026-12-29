'use strict';
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { cacheGet, cacheSet, cacheDel } = require('../lib/redis');
const { audit } = require('../middleware/audit');
const { sendMail } = require('../lib/mail');
const {
  DEFAULT_TEMPLATES,
  listEmailTemplates,
  renderEmailTemplate,
  invalidateEmailTemplateCache,
} = require('../lib/emailTemplates');

const PUBLIC_KEYS = [
  'seller_name',
  'site_email',
  'site_phone',
  'support_hours',
  'helpline_name',
  'helpline_number',
  'social_links',
  'therapy_pricing_adult_pct',
  'therapy_pricing_student_pct',
  'therapy_pricing_couple_pct',
];

const ALLOWED_SETTING_KEYS = new Set([
  'seller_name',
  'site_email',
  'site_phone',
  'support_hours',
  'seller_address',
  'seller_gstin',
  'helpline_name',
  'helpline_number',
  'social_links',
  'shiprocket_email',
  'shiprocket_password',
  'shiprocket_pickup_location',
  'platform_commission_pct',
  'therapy_pricing_adult_pct',
  'therapy_pricing_student_pct',
  'therapy_pricing_couple_pct',
]);

const EMAIL_RE = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-zA-Z]{2,}$/;
const PHONE_RE = /^\+?[0-9\s\-()]{7,24}$/;

const SAMPLE_PREVIEW_VARS = {
  name: 'Aarav Sharma',
  therapistName: 'Dr. Dinesh Kumar',
  designation: 'Clinical Psychologist, RCI Licensed',
  email: 'aarav@example.com',
  tempPassword: 'Pq#Temp92x!4',
  orderNumber: 'PQ842109',
  items: 'The Anxiety Management Journal × 1, Care in a Box × 1',
  total: '₹3,199',
  courier: 'BlueDart Express',
  trackingId: 'BD784920144IN',
  dateTimeIst: '22 Dec 2026, 4:00 pm',
  sessionType: '50-minute therapy session',
  windowLabel: '1 hour',
  planName: 'Monthly Calm Pass',
  validUntil: '20 Jan 2027',
  daysLeft: '2 days',
  refundAmount: '₹1,700',
  refundRef: 'rfnd_Pq98214A',
  otp: '482917',
  hubUrl: 'https://paniquill.com/hub',
  upgradeUrl: 'https://paniquill.com/account/plan',
  reviewUrl: 'https://paniquill.com/shop/journal#reviews',
  therapyUrl: 'https://paniquill.com/therapy',
  resetUrl: 'https://paniquill.com/reset-password?token=sample',
  orderUrl: 'https://paniquill.com/account/orders',
  trackingUrl: 'https://paniquill.com/account/orders',
  joinUrl: 'https://paniquill.com/account/orders#sessions',
  portalUrl: 'https://therapist.paniquill.com/login',
};

// ─── Public: get public site settings (Redis cached 60s, invalidated on save) ─
router.get('/public', async (_req, res, next) => {
  try {
    const ck = 'cache:settings:public';
    const cached = await cacheGet(ck).catch(() => null);
    if (cached) {
      res.set('Cache-Control', 'no-store');
      return res.json(cached);
    }

    const rows = await prisma.setting.findMany({ where: { key: { in: PUBLIC_KEYS } } });
    const map = {
      seller_name: 'Paniquill',
      site_email: 'support@paniquill.com',
      site_phone: '',
      support_hours: 'Mon–Sat, 10am–6pm IST',
      helpline_name: 'Tele-MANAS (Govt. of India)',
      helpline_number: '14416 / 1800-891-4416',
      therapy_pricing_adult_pct: '0',
      therapy_pricing_student_pct: '-20',
      therapy_pricing_couple_pct: '25',
    };
    rows.forEach((r) => { if (r.value) map[r.key] = r.value; });
    await cacheSet(ck, map, 60).catch(() => {});
    res.set('Cache-Control', 'no-store');
    res.json(map);
  } catch (err) { next(err); }
});

// ─── Admin: get all settings ──────────────────────────────────────────────────
router.get('/admin', authenticate, requireRole('ADMIN', 'OWNER'), async (_req, res, next) => {
  try {
    const rows = await prisma.setting.findMany();
    const map = {};
    rows.forEach((r) => { map[r.key] = r.value; });
    res.json(map);
  } catch (err) { next(err); }
});

// ─── Admin: high-security update settings (requires password for contact changes) ─
router.post('/admin', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { currentPassword, ...rawUpdates } = req.body || {};

    // Reject unknown keys
    const entries = Object.entries(rawUpdates).filter(([k]) => ALLOWED_SETTING_KEYS.has(k));
    if (!entries.length) return res.status(400).json({ message: 'No valid settings fields provided.' });

    const existingRows = await prisma.setting.findMany({
      where: { key: { in: ['site_email', 'site_phone', 'support_hours'] } },
    });
    const prev = {};
    existingRows.forEach((r) => { prev[r.key] = r.value; });

    const nextEmail = rawUpdates.site_email !== undefined ? String(rawUpdates.site_email).trim().toLowerCase() : undefined;
    const nextPhone = rawUpdates.site_phone !== undefined ? String(rawUpdates.site_phone).trim() : undefined;

    if (nextEmail !== undefined && !EMAIL_RE.test(nextEmail)) {
      return res.status(400).json({ message: 'Please enter a valid support email address (e.g. support@paniquill.com).' });
    }
    if (nextPhone !== undefined && nextPhone !== '' && !PHONE_RE.test(nextPhone)) {
      return res.status(400).json({ message: 'Please enter a valid support phone number (7–24 digits, optional + / spaces / hyphens).' });
    }

    const contactChanged =
      (nextEmail !== undefined && nextEmail !== String(prev.site_email || 'support@paniquill.com').trim().toLowerCase()) ||
      (nextPhone !== undefined && nextPhone !== String(prev.site_phone || '').trim());

    // High-security gate: verify admin password before changing public support email or phone
    if (contactChanged) {
      if (!currentPassword || typeof currentPassword !== 'string') {
        return res.status(403).json({
          code: 'PASSWORD_REQUIRED',
          message: 'Admin password verification is required to change the public support email or phone number.',
        });
      }
      const admin = await prisma.adminUser.findUnique({ where: { id: req.user.id } });
      if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
        audit(req.user, 'POST', '/api/settings/admin (contact change denied: bad password)', 403);
        return res.status(403).json({
          code: 'INVALID_PASSWORD',
          message: 'Incorrect admin password. Support contact details were not changed.',
        });
      }
    }

    for (const [key, rawVal] of entries) {
      const value = key === 'site_email' ? nextEmail : key === 'site_phone' ? nextPhone : String(rawVal ?? '').trim();
      await prisma.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }

    // Immediately invalidate public settings Redis cache so website & emails reflect changes instantly
    await cacheDel('cache:settings:public').catch(() => {});
    audit(
      req.user,
      'POST',
      `/api/settings/admin${contactChanged ? ` [contact updated: ${nextEmail || prev.site_email} / ${nextPhone || prev.site_phone}]` : ''}`,
      200
    );

    res.json({ ok: true, contactUpdated: contactChanged });
  } catch (err) { next(err); }
});

// ─── Admin: Email Templates Management ────────────────────────────────────────
router.get('/email-templates', authenticate, requireRole('ADMIN', 'OWNER'), async (_req, res, next) => {
  try {
    const templates = await listEmailTemplates();
    res.json({ templates });
  } catch (err) { next(err); }
});

router.put('/email-templates/:key', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const key = String(req.params.key || '').trim();
    if (!DEFAULT_TEMPLATES[key]) return res.status(404).json({ message: 'Email template not found.' });

    const subject = String(req.body?.subject || '').trim().slice(0, 240);
    const preheader = String(req.body?.preheader || '').trim().slice(0, 240);
    const heading = String(req.body?.heading || '').trim().slice(0, 240);
    const body = String(req.body?.body || '').trim().slice(0, 8000);
    const ctaLabel = String(req.body?.ctaLabel || '').trim().slice(0, 120);
    const footerNote = String(req.body?.footerNote || '').trim().slice(0, 300);

    if (!subject || !body) {
      return res.status(400).json({ message: 'Subject and body are required.' });
    }

    await prisma.$executeRaw`
      INSERT INTO email_templates ("key", subject, preheader, heading, body, "ctaLabel", "footerNote", "updatedBy", "updatedAt")
      VALUES (${key}, ${subject}, ${preheader}, ${heading}, ${body}, ${ctaLabel}, ${footerNote}, ${req.user.email || 'admin'}, NOW())
      ON CONFLICT ("key")
      DO UPDATE SET
        subject = EXCLUDED.subject,
        preheader = EXCLUDED.preheader,
        heading = EXCLUDED.heading,
        body = EXCLUDED.body,
        "ctaLabel" = EXCLUDED."ctaLabel",
        "footerNote" = EXCLUDED."footerNote",
        "updatedBy" = EXCLUDED."updatedBy",
        "updatedAt" = NOW()
    `;
    await invalidateEmailTemplateCache(key);
    audit(req.user, 'PUT', `/api/settings/email-templates/${key}`, 200);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/email-templates/:key/preview', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const key = String(req.params.key || '').trim();
    if (!DEFAULT_TEMPLATES[key]) return res.status(404).json({ message: 'Email template not found.' });

    const override = req.body && req.body.subject
      ? {
          subject: String(req.body.subject || ''),
          preheader: String(req.body.preheader || ''),
          heading: String(req.body.heading || ''),
          body: String(req.body.body || ''),
          ctaLabel: String(req.body.ctaLabel || ''),
          footerNote: String(req.body.footerNote || ''),
        }
      : null;

    const rendered = await renderEmailTemplate(key, SAMPLE_PREVIEW_VARS, override);
    res.json(rendered);
  } catch (err) { next(err); }
});

router.post('/email-templates/:key/reset', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const key = String(req.params.key || '').trim();
    if (!DEFAULT_TEMPLATES[key]) return res.status(404).json({ message: 'Email template not found.' });

    await prisma.$executeRaw`DELETE FROM email_templates WHERE "key" = ${key}`;
    await invalidateEmailTemplateCache(key);
    audit(req.user, 'POST', `/api/settings/email-templates/${key}/reset`, 200);
    res.json({ ok: true, template: { ...DEFAULT_TEMPLATES[key], customized: false } });
  } catch (err) { next(err); }
});

router.post('/email-templates/:key/test', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const key = String(req.params.key || '').trim();
    if (!DEFAULT_TEMPLATES[key]) return res.status(404).json({ message: 'Email template not found.' });

    const to = String(req.body?.to || req.user.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(to)) return res.status(400).json({ message: 'Enter a valid recipient email address.' });

    const rendered = await renderEmailTemplate(key, SAMPLE_PREVIEW_VARS);
    await sendMail({
      to,
      subject: `[TEST] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
    });
    audit(req.user, 'POST', `/api/settings/email-templates/${key}/test -> ${to}`, 200);
    res.json({ ok: true, message: `Test email sent to ${to}` });
  } catch (err) { next(err); }
});

module.exports = router;
