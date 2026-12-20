'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { validate, z } = require('../middleware/validate');
const { paginate } = require('../lib/utils');
const { enqueue } = require('../lib/queues');
const { syncZohoInbox } = require('../lib/imapSync');
const sanitizeHtml = require('sanitize-html');

const SAFE_EMAIL_HTML_OPTS = {
  allowedTags: ['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'ul', 'ol', 'li', 'a', 'blockquote', 'div', 'span'],
  allowedAttributes: { a: ['href', 'target', 'rel'] },
  allowedSchemes: ['http', 'https', 'mailto'],
};

const createTicketSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerPhone: z.string().trim().min(7, 'Valid contact number is required').max(32).optional().or(z.literal('')),
  customerEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
  subject: z.string().min(3).max(200),
  message: z.string().min(3).max(4000),
  category: z.enum(['general', 'order', 'shipping', 'return', 'therapy', 'billing']).default('general'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  channel: z.enum(['contact_form', 'email', 'portal', 'whatsapp', 'phone']).default('portal'),
  orderId: z.string().uuid().optional(),
  issueType: z.string().max(120).optional(),
  reason: z.string().max(160).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  sendAckEmail: z.boolean().default(true),
});

const replySchema = z.object({
  body: z.string().min(1).max(8000),
  html: z.string().max(16000).optional(),
  subject: z.string().max(220).optional(),
  cc: z.string().max(300).optional(),
  bcc: z.string().max(300).optional(),
  fromAlias: z.enum(['support', 'orders', 'therapy']).optional(),
  nextStatus: z.enum(['open', 'pending_customer', 'resolved', 'closed']).optional(),
  internal: z.boolean().default(false),
});

const updateTicketSchema = z.object({
  status: z.enum(['open', 'pending_customer', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  category: z.enum(['general', 'order', 'shipping', 'return', 'therapy', 'billing']).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  issueType: z.string().max(120).nullable().optional(),
  reason: z.string().max(160).nullable().optional(),
  resolution: z.string().max(200).nullable().optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});

function generateTicketNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TKT-${date}-${rand}`;
}

// ─── Public / Customer / Admin: create support ticket ─────────────────────────
router.post('/tickets', writeRateLimit, optionalAuth, verifyCaptcha, validate(createTicketSchema), async (req, res, next) => {
  try {
    const {
      customerName, customerPhone, customerEmail, subject, message, category, priority, channel, orderId,
      issueType, reason, tags, sendAckEmail,
    } = req.body;
    const email = (customerEmail || '').trim().toLowerCase();
    const phone = (customerPhone || '').trim();
    const isAdminCreator = Boolean(
      req.user && ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase())
    );
    if (isAdminCreator && !phone) {
      return res.status(400).json({ message: 'Contact number is required when raising a ticket.' });
    }
    if (!phone && !email) {
      return res.status(400).json({ message: 'Please provide a contact number or email address.' });
    }
    // When an admin raises a ticket for a customer, match customer by email (never store admin_users.id as userId)
    const matchedUser = !isAdminCreator && req.user?.id
      ? { id: req.user.id }
      : (email ? await prisma.user.findUnique({ where: { email }, select: { id: true } }) : null);

    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber: generateTicketNumber(),
        userId: matchedUser?.id || null,
        customerName: customerName.trim(),
        customerPhone: phone || null,
        customerEmail: email,
        subject: subject.trim(),
        category,
        priority,
        channel,
        orderId: orderId || null,
        ...(isAdminCreator ? { assignedToId: req.user.id } : {}),
        ...(issueType?.trim() ? { issueType: issueType.trim() } : {}),
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
        ...(Array.isArray(tags) && tags.length ? { tags } : {}),
        slaDueAt: new Date(Date.now() + 24 * 3600 * 1000),
        messages: {
          create: {
            senderType: 'customer',
            senderId: matchedUser?.id || null,
            body: message.trim(),
          },
        },
      },
      include: { messages: true },
    });

    // Zoho Mail auto-acknowledgement (only when customer email is provided) + Zoho Cliq #support alert
    if (email && sendAckEmail !== false) {
      enqueue('email', 'generic', {
        to: email,
        subject: `[${ticket.ticketNumber}] We received your request: ${ticket.subject}`,
        text: `Hi ${ticket.customerName},\n\nWe've received your message under ticket ${ticket.ticketNumber}. Our team will reply within 24 hours.\n\nWarm regards,\nPaniquill Support`,
      }).catch(() => {});
    }

    enqueue('alerts', 'support_ticket_created', {
      channel: 'support',
      title: `New Ticket ${ticket.ticketNumber} (${priority.toUpperCase()})`,
      message: `${ticket.customerName}${email ? ` <${email}>` : ''} — ${ticket.subject}`,
    }).catch(() => {});

    res.status(201).json(ticket);
  } catch (err) { next(err); }
});

// ─── Customer: list own tickets ───────────────────────────────────────────────
router.get('/tickets/mine', authenticate, async (req, res, next) => {
  try {
    const items = await prisma.supportTicket.findMany({
      where: { OR: [{ userId: req.user.id }, { customerEmail: req.user.email }] },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ items });
  } catch (err) { next(err); }
});

// ─── Admin/Staff: manual 1-click Zoho Mail IMAP sync ──────────────────────────
router.post('/sync-inbox', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res, next) => {
  try {
    const result = await syncZohoInbox({ lookbackHours: 168 });
    res.json(result);
  } catch (err) { next(err); }
});

// ─── Admin/Staff: unified Support Inbox ───────────────────────────────────────
router.get('/tickets', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 25);
    const where = {};
    if (req.query.status) where.status = String(req.query.status).toLowerCase();
    if (req.query.priority) where.priority = String(req.query.priority).toLowerCase();
    if (req.query.category) where.category = String(req.query.category).toLowerCase();
    if (req.query.q) {
      where.OR = [
        { ticketNumber: { contains: req.query.q, mode: 'insensitive' } },
        { subject: { contains: req.query.q, mode: 'insensitive' } },
        { customerEmail: { contains: req.query.q, mode: 'insensitive' } },
        { customerName: { contains: req.query.q, mode: 'insensitive' } },
        { customerPhone: { contains: req.query.q, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await prisma.$transaction([
      prisma.supportTicket.findMany({
        where,
        include: { _count: { select: { messages: true } } },
        skip,
        take,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.supportTicket.count({ where }),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Get single ticket thread (owner or Admin/Staff) ──────────────────────────
router.get('/tickets/:id', authenticate, async (req, res, next) => {
  try {
    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });

    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase());
    const isOwner = ticket.userId === req.user.id || ticket.customerEmail === req.user.email;
    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Access denied.' });

    // Never leak internal staff notes to customers
    const rawMessages = isAdmin
      ? ticket.messages
      : ticket.messages.filter((m) => m.senderType !== 'internal_note');

    // Enrich staff messages & assigned agent with exact employee details from `admin_users`
    const adminIds = [
      ...new Set(
        [ticket.assignedToId, ...rawMessages.filter((m) => m.senderType !== 'customer').map((m) => m.senderId)].filter(Boolean)
      ),
    ];
    const admins = adminIds.length
      ? await prisma.adminUser.findMany({
          where: { id: { in: adminIds } },
          select: { id: true, name: true, email: true, role: true, staffRole: true },
        })
      : [];
    const adminMap = new Map(admins.map((a) => [a.id, a]));

    const messages = rawMessages.map((m) => {
      const emp = m.senderType !== 'customer' && m.senderId ? adminMap.get(m.senderId) || null : null;
      const safeBody = /<[a-z][\s\S]*>/i.test(m.body || '')
        ? sanitizeHtml(m.body, SAFE_EMAIL_HTML_OPTS)
        : m.body;
      return {
        ...m,
        body: safeBody,
        senderName: emp ? emp.name : (m.senderType === 'customer' ? ticket.customerName : 'Paniquill Support'),
        senderEmail: emp ? emp.email : (m.senderType === 'customer' ? ticket.customerEmail : null),
        senderRole: emp ? (emp.staffRole || emp.role) : null,
      };
    });

    res.json({
      ...ticket,
      assignedTo: ticket.assignedToId ? adminMap.get(ticket.assignedToId) || null : null,
      messages,
    });
  } catch (err) {
    if (err.code === 'P2023') return res.status(400).json({ message: 'Invalid ticket ID.' });
    next(err);
  }
});

// ─── Reply to ticket (Customer reply OR Staff reply via Zoho Mail / Internal Note) ─
router.post('/tickets/:id/messages', authenticate, validate(replySchema), async (req, res, next) => {
  try {
    const ticket = await prisma.supportTicket.findUnique({ where: { id: req.params.id } });
    if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });

    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(String(req.user.role || '').toUpperCase());
    const isOwner = ticket.userId === req.user.id || ticket.customerEmail === req.user.email;
    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Access denied.' });

    const senderType = isAdmin ? (req.body.internal ? 'internal_note' : 'staff') : 'customer';
    const nextStatus = req.body.nextStatus || (senderType === 'staff' ? 'pending_customer' : (senderType === 'customer' ? 'open' : ticket.status));

    // Enforce mandatory ticket classification (Issue Type & Reason) at least once before staff sends public reply / resolves
    if (senderType === 'staff' && (!ticket.issueType || !ticket.reason)) {
      return res.status(400).json({
        message: 'Please save mandatory Ticket Details (Issue Type and Reason) before sending a customer reply.',
      });
    }

    // Look up logged-in employee name/email automatically from `admin_users`
    const staffOperator = isAdmin
      ? await prisma.adminUser.findUnique({ where: { id: req.user.id }, select: { id: true, name: true, email: true, role: true, staffRole: true } })
      : null;

    const cleanHtml = req.body.html ? sanitizeHtml(req.body.html, SAFE_EMAIL_HTML_OPTS) : null;
    const storedBody = cleanHtml || req.body.body.trim();

    const msg = await prisma.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderType,
          senderId: req.user.id,
          body: storedBody,
        },
      });
      await tx.supportTicket.update({
        where: { id: ticket.id },
        data: {
          status: nextStatus,
          ...(isAdmin && !ticket.assignedToId ? { assignedToId: req.user.id } : {}),
        },
      });
      if (ticket.userId && senderType === 'staff') {
        await tx.crmActivity.create({
          data: {
            userId: ticket.userId,
            type: 'support_reply',
            summary: `${staffOperator?.name || 'Support'} replied on ${ticket.ticketNumber}: ${ticket.subject}`,
            actorId: req.user.id,
          },
        }).catch(() => {});
      }
      return created;
    });

    // Send Zoho Mail SMTP reply only if customer email is present
    if (senderType === 'staff' && ticket.customerEmail && ticket.customerEmail.includes('@')) {
      const empName = staffOperator?.name || 'Paniquill Support';
      const fromMap = {
        support: `"${empName} · Paniquill Support" <${process.env.EMAIL_FROM || 'support@paniquill.com'}>`,
        orders: `"${empName} · Paniquill Orders" <${process.env.EMAIL_FROM_ORDERS || 'orders@paniquill.com'}>`,
        therapy: `"${empName} · Paniquill Therapy" <${process.env.EMAIL_FROM_THERAPY || 'therapist@paniquill.com'}>`,
      };
      const chosenFrom = fromMap[req.body.fromAlias || 'support'] || fromMap.support;
      const emailSubject = req.body.subject?.trim()
        ? (req.body.subject.includes(ticket.ticketNumber) ? req.body.subject.trim() : `[${ticket.ticketNumber}] ${req.body.subject.trim()}`)
        : `Re: [${ticket.ticketNumber}] ${ticket.subject}`;

      enqueue('email', 'generic', {
        from: chosenFrom,
        to: ticket.customerEmail,
        cc: req.body.cc?.trim() || undefined,
        bcc: req.body.bcc?.trim() || undefined,
        subject: emailSubject,
        text: `${req.body.body.trim()}\n\n— ${empName}, Paniquill Support (${ticket.ticketNumber})`,
        ...(cleanHtml ? { html: `${cleanHtml}<p style="color:#64748b;font-size:12px;margin-top:16px;">— ${empName}, Paniquill Support (${ticket.ticketNumber})</p>` } : {}),
      }).catch(() => {});
    }

    res.status(201).json({
      ...msg,
      senderName: staffOperator?.name || (senderType === 'customer' ? ticket.customerName : 'Paniquill Support'),
      senderEmail: staffOperator?.email || null,
      senderRole: staffOperator ? (staffOperator.staffRole || staffOperator.role) : null,
    });
  } catch (err) { next(err); }
});

// ─── Admin/Staff: update ticket status, priority, assignee, tags, issue/reason/resolution ─
router.patch('/tickets/:id', authenticate, requirePermission('support.write'), validate(updateTicketSchema), async (req, res, next) => {
  try {
    const existing = await prisma.supportTicket.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Ticket not found.' });

    const finalIssue = req.body.issueType !== undefined ? req.body.issueType : existing.issueType;
    const finalReason = req.body.reason !== undefined ? req.body.reason : existing.reason;
    const finalStatus = req.body.status || existing.status;

    if (['resolved', 'closed'].includes(finalStatus) && (!finalIssue || !finalReason)) {
      return res.status(400).json({
        message: 'Issue Type and Reason are mandatory before resolving or closing a ticket.',
      });
    }

    const updated = await prisma.supportTicket.update({
      where: { id: req.params.id },
      data: {
        ...req.body,
        ...(!existing.assignedToId && req.body.assignedToId === undefined ? { assignedToId: req.user.id } : {}),
      },
    });
    res.json(updated);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Ticket not found.' });
    next(err);
  }
});

module.exports = router;
