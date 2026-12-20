'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { paginate } = require('../lib/utils');

// ─── Public: list active job roles ────────────────────────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const roles = await prisma.job_roles.findMany({
      where: { active: true },
      orderBy: { sortOrder: 'asc' },
    });
    res.json(roles);
  } catch (err) { next(err); }
});

// ─── Public: submit job application ───────────────────────────────────────────
router.post('/apply', writeRateLimit, verifyCaptcha, async (req, res, next) => {
  try {
    const { roleId, roleTitle, name, email, resumeUrl, link, coverNote, note } = req.body;
    if (!name || !email) return res.status(400).json({ message: 'Name and email are required.' });

    const app = await prisma.job_applications.create({
      data: {
        roleId: roleId || null,
        roleTitle: roleTitle || 'General Application',
        name: name.trim().slice(0, 80),
        email: email.trim().toLowerCase().slice(0, 160),
        link: (link || resumeUrl || '').trim().slice(0, 300) || null,
        note: (note || coverNote || 'Application submitted').trim(),
        handled: false,
      },
    });

    res.status(201).json({ ok: true, id: app.id });
  } catch (err) { next(err); }
});

// ─── Admin: list all applications ─────────────────────────────────────────────
router.get('/admin/applications', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const [items, total] = await prisma.$transaction([
      prisma.job_applications.findMany({
        skip,
        take,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.job_applications.count(),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: mark handled ──────────────────────────────────────────────────────
router.patch('/admin/applications/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { handled } = req.body;
    const updated = await prisma.job_applications.update({
      where: { id: req.params.id },
      data: { handled: Boolean(handled) },
    });
    res.json(updated);
  } catch (err) { next(err); }
});

// ─── Admin: manage roles ──────────────────────────────────────────────────────
router.post('/admin/roles', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { title, team, location, type, description, active } = req.body;
    const role = await prisma.job_roles.create({
      data: {
        title,
        team: team || '',
        location: location || 'Remote, India',
        type: type || 'Full-time',
        description: description || '',
        active: active !== undefined ? Boolean(active) : true,
      },
    });
    res.status(201).json(role);
  } catch (err) { next(err); }
});

router.put('/admin/roles/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    // Explicit allowlist prevents mass assignment
    const { title, team, location, type, description, active, sortOrder } = req.body || {};
    const data = {};
    if (title !== undefined) data.title = String(title).trim().slice(0, 140);
    if (team !== undefined) data.team = String(team).trim().slice(0, 80);
    if (location !== undefined) data.location = String(location).trim().slice(0, 120);
    if (type !== undefined) data.type = String(type).trim().slice(0, 60);
    if (description !== undefined) data.description = String(description);
    if (active !== undefined) data.active = Boolean(active);
    if (sortOrder !== undefined) data.sortOrder = parseInt(sortOrder, 10) || 0;

    const role = await prisma.job_roles.update({
      where: { id: req.params.id },
      data,
    });
    res.json(role);
  } catch (err) { next(err); }
});

router.delete('/admin/roles/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.job_roles.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
