'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { paginate } = require('../lib/utils');
const { sendMail } = require('../lib/mail');
const { enqueue } = require('../lib/queues');

const COLLAB_TYPES = new Set([
  'Licensed Therapist',
  'Content / Wellness Creator',
  'Corporate Wellness Partner',
  'Brand / Gifting',
  'Research / Institution',
  'Other',
]);

// ─── Public: submit collaboration application (separate from Support tickets) ─
router.post('/', writeRateLimit, verifyCaptcha, async (req, res, next) => {
  try {
    const b = req.body || {};
    const fullName = String(b.fullName || '').trim().slice(0, 120);
    const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
    const phone = String(b.phone || '').trim().slice(0, 32);
    const collabType = COLLAB_TYPES.has(b.collabType) ? b.collabType : 'Other';
    const proposal = String(b.proposal || '').trim().slice(0, 4000);

    if (fullName.length < 2 || !email.includes('@') || phone.length < 7 || proposal.length < 10) {
      return res.status(400).json({ message: 'Full name, valid email, contact phone, and proposal (min 10 chars) are required.' });
    }

    const item = await prisma.collaboration.create({
      data: {
        fullName,
        email,
        phone,
        city: b.city ? String(b.city).trim().slice(0, 80) : null,
        portfolioUrl: b.portfolioUrl ? String(b.portfolioUrl).trim().slice(0, 300) : null,
        collabType,
        organization: b.organization ? String(b.organization).trim().slice(0, 160) : null,
        designation: b.designation ? String(b.designation).trim().slice(0, 120) : null,
        yearsExperience: b.yearsExperience !== undefined && b.yearsExperience !== '' ? (parseInt(b.yearsExperience, 10) || 0) : null,
        expertise: Array.isArray(b.expertise)
          ? b.expertise.map((s) => String(s).trim()).filter(Boolean).slice(0, 15)
          : String(b.expertise || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 15),
        proposal,
        expectedTimeline: b.expectedTimeline ? String(b.expectedTimeline).trim().slice(0, 80) : null,
        attachmentUrl: b.attachmentUrl ? String(b.attachmentUrl).trim().slice(0, 500) : null,
        status: 'new',
      },
    });

    sendMail({
      to: email,
      subject: `Thank you for reaching out to collaborate with Paniquill`,
      text: `Hi ${fullName},\n\nWe have received your ${collabType} collaboration proposal. Our partnerships team will review your details and get back to you within 2–3 business days.\n\nWarm regards,\nPaniquill Partnerships`,
    }).catch(() => {});

    enqueue('alerts', 'collaboration_received', {
      channel: 'support',
      title: `New Collaboration Inquiry (${collabType})`,
      message: `${fullName} <${email}> (${phone}) — ${proposal.slice(0, 160)}`,
    }).catch(() => {});

    res.status(201).json({ ok: true, id: item.id, message: 'Thank you! Your collaboration proposal has been received.' });
  } catch (err) { next(err); }
});

// ─── Admin: list collaboration submissions ────────────────────────────────────
router.get('/admin', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const where = {};
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.collabType) where.collabType = String(req.query.collabType);

    const [items, total] = await prisma.$transaction([
      prisma.collaboration.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.collaboration.count({ where }),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: update collaboration status & notes ───────────────────────────────
router.patch('/admin/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const data = {};
    if (req.body.status !== undefined) data.status = String(req.body.status).slice(0, 32);
    if (req.body.adminNotes !== undefined) data.adminNotes = String(req.body.adminNotes).slice(0, 2000);
    const updated = await prisma.collaboration.update({ where: { id: req.params.id }, data });
    res.json(updated);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Collaboration entry not found.' });
    next(err);
  }
});

router.delete('/admin/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.collaboration.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Collaboration entry not found.' });
    next(err);
  }
});

module.exports = router;
