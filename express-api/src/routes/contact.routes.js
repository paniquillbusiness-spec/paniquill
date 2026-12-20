'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { paginate } = require('../lib/utils');
const { enqueue } = require('../lib/queues');
const crypto = require('crypto');

// ─── Public: submit contact enquiry (also creates SupportTicket + Zoho Cliq alert) ─
router.post('/', writeRateLimit, verifyCaptcha, async (req, res, next) => {
  try {
    const { topic, name, email, phone, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ message: 'Name, email and message are required.' });
    }

    const cleanName = name.trim().slice(0, 100);
    const cleanEmail = email.trim().toLowerCase().slice(0, 160);
    const cleanMsg = message.trim().slice(0, 3000);
    const cleanTopic = (topic || 'general').slice(0, 48);

    const item = await prisma.contactMessage.create({
      data: {
        topic: cleanTopic,
        name: cleanName,
        email: cleanEmail,
        phone: phone ? phone.trim().slice(0, 30) : null,
        message: cleanMsg,
        handled: false,
      },
    });

    // Derive a clean, human-readable subject from the customer's message (never "Contact Form: general")
    const firstSentence = cleanMsg.split(/[\r\n]+/)[0].trim().replace(/\s+/g, ' ');
    const smartSubject = firstSentence.length >= 6
      ? (firstSentence.length > 78 ? `${firstSentence.slice(0, 75).trim()}…` : firstSentence)
      : `${cleanTopic.charAt(0).toUpperCase() + cleanTopic.slice(1)} enquiry from ${cleanName}`;

    // Mirror into unified Support Inbox so staff can reply via Zoho Mail from one place
    const tktNum = `TKT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const matchedUser = await prisma.user.findUnique({ where: { email: cleanEmail }, select: { id: true } }).catch(() => null);
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber: tktNum,
        userId: matchedUser?.id || null,
        customerName: cleanName,
        customerEmail: cleanEmail,
        channel: 'contact_form',
        subject: smartSubject,
        category: cleanTopic.toLowerCase(),
        priority: 'normal',
        slaDueAt: new Date(Date.now() + 24 * 3600 * 1000),
        messages: {
          create: { senderType: 'customer', senderId: matchedUser?.id || null, body: cleanMsg },
        },
      },
    }).catch(() => null);

    enqueue('alerts', 'contact_enquiry', {
      channel: 'support',
      title: `Contact Enquiry${ticket ? ` (${ticket.ticketNumber})` : ''}`,
      message: `${cleanName} <${cleanEmail}> — ${cleanTopic}`,
    }).catch(() => {});

    res.status(201).json({ ok: true, id: item.id, ticketNumber: ticket?.ticketNumber || null });
  } catch (err) { next(err); }
});

// ─── Admin: list contact messages ─────────────────────────────────────────────
router.get('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const [items, total] = await prisma.$transaction([
      prisma.contactMessage.findMany({ skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.contactMessage.count(),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: mark handled / delete ────────────────────────────────────────────
router.patch('/:id/read', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { handled } = req.body;
    const msg = await prisma.contactMessage.update({
      where: { id: req.params.id },
      data: { handled: handled !== undefined ? Boolean(handled) : true },
    });
    res.json(msg);
  } catch (err) { next(err); }
});

router.delete('/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.contactMessage.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
