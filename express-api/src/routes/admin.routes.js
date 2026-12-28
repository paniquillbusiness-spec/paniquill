'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission, STAFF_PERMISSIONS, getPermissionsForUser } = require('../middleware/rbac');
const { authRateLimit } = require('../middleware/rateLimit');
const { requireCsrf } = require('../middleware/csrf');
const { issueAccess } = require('../lib/tokens');
const { paginate, safeUser } = require('../lib/utils');
const { audit } = require('../middleware/audit');
const { isRedisConnected, revokeJti, incrWithTtl, cacheGet, cacheSet, cacheDel } = require('../lib/redis');
const { getQueuesHealth, enqueue } = require('../lib/queues');
const {
  VALID_CYCLES,
  normalizeCycle,
  formatSessionId,
  computeScheduledReleaseAt,
  syncAndAutoReleasePayouts,
  buildAuditCsv,
} = require('../lib/payouts');
const { sendMail } = require('../lib/mail');
const { validateSignupPassword } = require('../lib/authValidation');

const ADMIN_LOCK_MAX_ATTEMPTS = 5;
const ADMIN_LOCK_TTL_SEC = 15 * 60; // 15 minutes

const DUMMY_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function safeAdmin(a) {
  if (!a) return null;
  return {
    id: a.id,
    email: a.email,
    name: a.name,
    role: a.role,
    staffRole: a.staffRole || null,
    active: Boolean(a.active),
    totpEnabled: Boolean(a.totpEnabled),
    lastLoginAt: a.lastLoginAt || null,
    createdAt: a.createdAt,
    permissions: getPermissionsForUser(a),
  };
}

// ─── Isolated Admin Authentication (uses `admin_users` table ONLY — never `users`) ─
router.post('/auth/login', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const totp = req.body?.totp ? String(req.body.totp).trim() : '';
    if (!email || !password || password.length > 72) {
      return res.status(400).json({ message: 'Valid email and password are required.' });
    }

    const lockKey = `admin:lock:${email}`;
    const failKey = `admin:fail:${email}`;

    // Per-account lockout check (independent of IP rate limit)
    const locked = await cacheGet(lockKey);
    if (locked) {
      audit({ id: null, email, role: 'ADMIN' }, 'POST', '/api/admin/auth/login', 429);
      return res.status(429).json({
        message: 'Administrator account temporarily locked due to too many failed attempts. Try again in 15 minutes.',
        code: 'ACCOUNT_LOCKED',
      });
    }

    const admin = await prisma.adminUser.findUnique({ where: { email } });
    const hashToCompare = admin ? admin.passwordHash : DUMMY_HASH;
    const match = await bcrypt.compare(password, hashToCompare);

    if (!admin || !match) {
      const attempts = await incrWithTtl(failKey, ADMIN_LOCK_TTL_SEC);
      if (attempts >= ADMIN_LOCK_MAX_ATTEMPTS) {
        await cacheSet(lockKey, { lockedAt: Date.now() }, ADMIN_LOCK_TTL_SEC);
        audit({ id: admin?.id || null, email, role: admin?.role || 'UNKNOWN' }, 'POST', '/api/admin/auth/login', 429);
        return res.status(429).json({
          message: 'Administrator account temporarily locked due to too many failed attempts. Try again in 15 minutes.',
          code: 'ACCOUNT_LOCKED',
        });
      }
      audit({ id: admin?.id || null, email, role: admin?.role || 'UNKNOWN' }, 'POST', '/api/admin/auth/login', 401);
      return res.status(401).json({ message: 'Invalid administrator email or password.' });
    }
    if (!admin.active) {
      audit({ id: admin.id, email: admin.email, role: admin.role }, 'POST', '/api/admin/auth/login', 403);
      return res.status(403).json({ message: 'This administrator account has been deactivated.' });
    }

    // Enforce TOTP 2FA when enabled on this admin account
    if (admin.totpEnabled && admin.totpSecretEnc) {
      if (!totp) return res.status(200).json({ twoFactorRequired: true });
      const { authenticator } = require('otplib');
      const { decrypt } = require('../lib/crypto');
      const secret = decrypt(admin.totpSecretEnc);
      if (!authenticator.verify({ token: totp, secret })) {
        audit({ id: admin.id, email: admin.email, role: admin.role }, 'POST', '/api/admin/auth/login', 401);
        return res.status(401).json({ message: 'Invalid 2FA authenticator code.' });
      }
    }

    await cacheDel(failKey).catch(() => {});
    await cacheDel(lockKey).catch(() => {});

    await prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    const adminExpires = process.env.ADMIN_JWT_EXPIRES_IN || '24h';
    const accessToken = issueAccess({
      id: admin.id,
      email: admin.email,
      role: admin.role,
      staffRole: admin.staffRole,
      sessionVersion: admin.sessionVersion,
      principalType: 'admin',
      emailVerified: true,
    }, adminExpires);

    res.cookie('pq_admin_access', accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
    });

    audit({ id: admin.id, email: admin.email, role: admin.role }, 'POST', '/api/admin/auth/login', 200);
    res.json({ user: safeAdmin(admin), accessToken });
  } catch (err) { next(err); }
});

router.get('/auth/me', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const admin = await prisma.adminUser.findUnique({ where: { id: req.user.id } });
    if (!admin) return res.status(404).json({ message: 'Admin account not found.' });
    res.json({ user: safeAdmin(admin) });
  } catch (err) { next(err); }
});

router.post('/auth/logout', authenticate, async (req, res) => {
  if (req.user?.jti) await revokeJti(req.user.jti, 8 * 60 * 60).catch(() => {});
  res.clearCookie('pq_admin_access', { path: '/' });
  res.json({ ok: true });
});

// ─── Admin Forgot Password (sends 1h reset link via Zoho Mail) ────────────────
router.post('/auth/forgot', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const generic = { ok: true, message: 'If an active administrator account exists for that email, a password reset link has been sent.' };
    if (!email || !email.includes('@')) return res.json(generic);

    const admin = await prisma.adminUser.findUnique({ where: { email } });
    if (admin && admin.active) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
      await prisma.adminUser.update({
        where: { id: admin.id },
        data: { resetTokenHash: tokenHash, resetExpiresAt: expiresAt },
      });
      const adminBase = (process.env.ADMIN_URL || 'http://localhost:3001').replace(/\/$/, '');
      const resetUrl = `${adminBase}/reset-password?token=${rawToken}`;
      sendMail({
        to: admin.email,
        subject: 'Paniquill Admin — Reset Your Password',
        text: `Hi ${admin.name},\n\nWe received a request to reset your Paniquill Admin password.\nReset link (valid for 1 hour): ${resetUrl}\n\nIf you did not request this, you can safely ignore this email.\n\n— Paniquill Security`,
        html: `<div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fdf8f4;border:1px solid #ebe0d6;border-radius:14px;color:#003366">
          <h2 style="margin:0 0 10px">Reset your Paniquill Admin password</h2>
          <p>Hi ${admin.name},</p>
          <p>We received a request to reset your administrator password. Click below within <strong>1 hour</strong> to choose a new password:</p>
          <p style="margin:22px 0"><a href="${resetUrl}" style="display:inline-block;background:#003366;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:600">Reset Admin Password</a></p>
          <p style="font-size:12px;color:#64748b">If you did not request this, please ignore this email. Your existing password remains unchanged.</p>
        </div>`,
      }).catch((e) => console.error('[Admin Forgot Mail Error]', e.message));
      audit({ id: admin.id, email: admin.email, role: admin.role }, 'POST', '/api/admin/auth/forgot', 200);
    }
    return res.json(generic);
  } catch (err) { next(err); }
});

// ─── Admin Complete Password Reset ────────────────────────────────────────────
router.post('/auth/reset', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const token = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');
    if (!token) return res.status(400).json({ message: 'Reset token is required.' });

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const admin = await prisma.adminUser.findFirst({
      where: { resetTokenHash: tokenHash, resetExpiresAt: { gt: new Date() }, active: true },
    });
    if (!admin) return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });

    const pwCheck = validateSignupPassword(password, { name: admin.name, email: admin.email });
    if (!pwCheck.valid) return res.status(400).json({ message: pwCheck.error });

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetExpiresAt: null,
        sessionVersion: { increment: 1 },
      },
    });
    await cacheDel(`admin:fail:${admin.email}`).catch(() => {});
    await cacheDel(`admin:lock:${admin.email}`).catch(() => {});
    audit({ id: admin.id, email: admin.email, role: admin.role }, 'POST', '/api/admin/auth/reset', 200);
    res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
  } catch (err) { next(err); }
});

// ─── Dashboard Stats (Shopify-grade Executive KPIs + System Health) ───────────
router.get('/stats', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      todayOrders,
      revenueResult,
      totalUsers,
      totalBookings,
      activeTherapists,
      pendingOrders,
      openReturns,
      openTickets,
      queues,
      dailyRows,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { createdAt: { gte: today } } }),
      prisma.order.aggregate({
        _sum: { totalPaise: true, refundedPaise: true },
        where: { status: { notIn: ['cancelled', 'CANCELLED', 'pending', 'PENDING'] } },
      }),
      prisma.user.count({ where: { role: { in: ['user', 'USER'] } } }),
      prisma.booking.count(),
      prisma.therapist.count({ where: { active: true } }),
      // Paid, unshipped orders ready to pack (excludes unpaid abandoned 'pending' checkouts)
      prisma.order.count({ where: { status: { in: ['paid', 'processing', 'packed', 'PAID', 'PROCESSING', 'PACKED'] } } }),
      prisma.returnRequest.count({ where: { status: { in: ['requested', 'approved', 'pickup_scheduled'] } } }),
      prisma.supportTicket.count({ where: { status: { in: ['open', 'pending_customer'] } } }),
      getQueuesHealth(),
      prisma.$queryRaw`
        SELECT TO_CHAR("createdAt" AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day,
               COUNT(*)::int AS count
        FROM orders
        WHERE "createdAt" >= NOW() - INTERVAL '7 days'
        GROUP BY 1
      `,
    ]);

    const dayMap = new Map((dailyRows || []).map((r) => [r.day, Number(r.count) || 0]));
    const fmtDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
    const fmtLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
    const ordersLast7Days = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(Date.now() - (6 - idx) * 86400000);
      const date = fmtDate.format(d);
      return { date, label: fmtLabel.format(d), count: dayMap.get(date) || 0 };
    });

    res.json({
      totalOrders,
      todayOrders,
      revenuePaise: revenueResult._sum.totalPaise || 0,
      refundedPaise: revenueResult._sum.refundedPaise || 0,
      totalUsers,
      totalBookings,
      activeTherapists,
      pendingOrders,
      openReturns,
      openTickets,
      ordersLast7Days,
      system: {
        db: 'connected',
        redis: isRedisConnected() ? 'connected' : 'memory-fallback',
        queues,
      },
    });
  } catch (err) { next(err); }
});

// ─── Global Cmd+K Search across Orders, Products, Therapists, Users, Returns ──
router.get('/search', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ orders: [], products: [], therapists: [], users: [], returns: [] });

    const [orders, products, therapists, users, returns] = await Promise.all([
      prisma.order.findMany({
        where: {
          OR: [
            { trackingId: { contains: q, mode: 'insensitive' } },
            { couponCode: { contains: q, mode: 'insensitive' } },
            { user: { email: { contains: q, mode: 'insensitive' } } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        select: { id: true, status: true, totalPaise: true, createdAt: true, address: true },
        take: 5,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.product.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { slug: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, slug: true, pricePaise: true, stock: true },
        take: 5,
      }),
      prisma.therapist.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { credentials: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, slug: true, credentials: true, active: true },
        take: 5,
      }),
      prisma.user.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, email: true, role: true },
        take: 5,
      }),
      prisma.returnRequest.findMany({
        where: {
          OR: [
            { rmaNumber: { contains: q, mode: 'insensitive' } },
            { reason: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, rmaNumber: true, status: true, orderId: true },
        take: 5,
      }),
    ]);

    res.json({ orders, products, therapists, users, returns });
  } catch (err) { next(err); }
});

// ─── Queue Health ─────────────────────────────────────────────────────────────
router.get('/queues', authenticate, requireRole('ADMIN', 'OWNER'), async (_req, res, next) => {
  try {
    const queues = await getQueuesHealth();
    res.json({ redis: isRedisConnected() ? 'connected' : 'memory-fallback', queues });
  } catch (err) { next(err); }
});

// ─── Users Management ─────────────────────────────────────────────────────────
router.get('/users', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit);
    const where = {};
    if (req.query.role) {
      const r = req.query.role.toUpperCase();
      where.role = { in: [r, r.toLowerCase()] };
    }
    if (req.query.q) {
      where.OR = [
        { name: { contains: req.query.q, mode: 'insensitive' } },
        { email: { contains: req.query.q, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.user.count({ where }),
    ]);
    res.json({ items: items.map(safeUser), total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

router.patch('/users/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { role, staffRole } = req.body;
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        ...(role ? { role: String(role).toUpperCase() } : {}),
        ...(staffRole !== undefined ? { staffRole: staffRole ? String(staffRole).toUpperCase() : null } : {}),
      },
    });
    audit(req.user, 'PATCH', `/api/admin/users/${user.id}`, 200);
    res.json(safeUser(user));
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'User not found.' });
    next(err);
  }
});

// ─── Staff List & Direct CRUD (stored exclusively in `admin_users`) ───────────
router.get('/staff', authenticate, requireRole('ADMIN', 'OWNER'), async (_req, res, next) => {
  try {
    const staff = await prisma.adminUser.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(staff.map(safeAdmin));
  } catch (err) { next(err); }
});

router.post('/staff', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const password = String(req.body?.password || '');
    const role = String(req.body?.role || 'STAFF').toUpperCase();
    const staffRole = req.body?.staffRole ? String(req.body.staffRole).toUpperCase() : 'OPS_FULFILMENT';

    if (!email || !email.includes('@')) return res.status(400).json({ message: 'Valid email is required.' });
    if (name.length < 2) return res.status(400).json({ message: 'Name must be at least 2 characters.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (!['STAFF', 'ADMIN', 'OWNER'].includes(role)) return res.status(400).json({ message: 'Invalid admin role.' });
    if (role === 'STAFF' && !STAFF_PERMISSIONS[staffRole]) {
      return res.status(400).json({ message: `Invalid permission scope. Use one of: ${Object.keys(STAFF_PERMISSIONS).join(', ')}` });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await prisma.adminUser.create({
      data: { email, name, passwordHash, role, staffRole, active: true },
    });
    audit(req.user, 'POST', `/api/admin/staff/${created.id}`, 201);
    res.status(201).json(safeAdmin(created));
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'An admin account with this email already exists.' });
    next(err);
  }
});

router.patch('/staff/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { role, staffRole, active, name } = req.body || {};
    const data = {};
    if (name !== undefined) data.name = String(name).trim();
    if (role !== undefined) data.role = String(role).toUpperCase();
    if (staffRole !== undefined) data.staffRole = staffRole ? String(staffRole).toUpperCase() : null;
    if (active !== undefined) {
      data.active = Boolean(active);
      if (!active) data.sessionVersion = { increment: 1 };
    }
    const updated = await prisma.adminUser.update({ where: { id: req.params.id }, data });
    audit(req.user, 'PATCH', `/api/admin/staff/${updated.id}`, 200);
    res.json(safeAdmin(updated));
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Admin user not found.' });
    next(err);
  }
});

router.post('/staff/:id/reset-password', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const password = String(req.body?.password || '');
    const target = await prisma.adminUser.findUnique({ where: { id: req.params.id } });
    if (!target) return res.status(404).json({ message: 'Admin user not found.' });

    const pwCheck = validateSignupPassword(password, { name: target.name, email: target.email });
    if (!pwCheck.valid) return res.status(400).json({ message: pwCheck.error });

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.update({
      where: { id: target.id },
      data: { passwordHash, sessionVersion: { increment: 1 }, resetTokenHash: null, resetExpiresAt: null },
    });
    await cacheDel(`admin:fail:${target.email}`).catch(() => {});
    await cacheDel(`admin:lock:${target.email}`).catch(() => {});
    audit(req.user, 'POST', `/api/admin/staff/${target.id}/reset-password`, 200);
    res.json({ ok: true, message: `Password updated for ${target.email}. All previous sessions revoked.` });
  } catch (err) { next(err); }
});

router.delete('/staff/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own administrator account.' });
    }
    await prisma.adminUser.delete({ where: { id: req.params.id } });
    audit(req.user, 'DELETE', `/api/admin/staff/${req.params.id}`, 200);
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Admin user not found.' });
    next(err);
  }
});

router.get('/staff/invites', authenticate, requireRole('ADMIN', 'OWNER'), async (_req, res, next) => {
  try {
    const invites = await prisma.staffInvite.findMany({
      where: { acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ items: invites, roles: Object.keys(STAFF_PERMISSIONS || {}) });
  } catch (err) { next(err); }
});

router.post('/staff/invite', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const staffRole = String(req.body.staffRole || 'OPS_FULFILMENT').toUpperCase();
    if (!email || !email.includes('@')) return res.status(400).json({ message: 'Valid email is required.' });
    if (!STAFF_PERMISSIONS[staffRole]) {
      return res.status(400).json({ message: `Invalid permission scope. Use one of: ${Object.keys(STAFF_PERMISSIONS).join(', ')}` });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

    const invite = await prisma.staffInvite.create({
      data: {
        email,
        role: 'STAFF',
        staffRole,
        tokenHash,
        invitedById: req.user.id,
        expiresAt,
      },
    });

    enqueue('email', 'generic', {
      to: email,
      subject: 'You are invited to Paniquill Admin Console',
      text: `You have been invited as ${staffRole} staff on Paniquill Admin. Invite expires in 7 days.`,
    }).catch(() => {});

    audit(req.user, 'POST', `/api/admin/staff/invite/${invite.id}`, 201);
    res.status(201).json({ id: invite.id, email: invite.email, staffRole: invite.staffRole, expiresAt: invite.expiresAt });
  } catch (err) { next(err); }
});

router.delete('/staff/invites/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.staffInvite.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Invite not found.' });
    next(err);
  }
});

// ─── Permission Matrix ────────────────────────────────────────────────────────
router.get('/permissions', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), (_req, res) => {
  res.json({ roles: STAFF_PERMISSIONS });
});

// ─── Coupons CRUD ─────────────────────────────────────────────────────────────
router.get('/coupons', authenticate, requirePermission('coupons:read'), async (_req, res, next) => {
  try {
    const items = await prisma.coupons.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ items });
  } catch (err) { next(err); }
});

router.post('/coupons', authenticate, requirePermission('coupons:write'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) return res.status(400).json({ message: 'Coupon code must be at least 3 alphanumeric characters.' });
    const type = b.type === 'flat' ? 'flat' : 'percent';
    const value = Number(b.value);
    if (!Number.isFinite(value) || value <= 0) return res.status(400).json({ message: 'Coupon value must be greater than 0.' });
    if (type === 'percent' && value > 100) return res.status(400).json({ message: 'Percent discount cannot exceed 100.' });

    const percentOff = type === 'percent' ? Math.round(value) : 0;
    const amountOffPaise = type === 'flat' ? Math.round(value) : 0;

    const coupon = await prisma.coupons.create({
      data: {
        code,
        percentOff,
        amountOffPaise,
        maxUses: b.maxUses ? Math.max(1, parseInt(b.maxUses, 10)) : null,
        expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
        active: b.active !== undefined ? Boolean(b.active) : true,
      },
    });
    audit(req.user, 'POST', `/api/admin/coupons/${coupon.id}`, 201);
    res.status(201).json(coupon);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'A coupon with this code already exists.' });
    next(err);
  }
});

router.patch('/coupons/:id', authenticate, requirePermission('coupons:write'), async (req, res, next) => {
  try {
    const b = req.body || {};
    const data = {};
    if (b.active !== undefined) data.active = Boolean(b.active);
    if (b.percentOff !== undefined) data.percentOff = Math.max(0, Math.min(100, Math.round(Number(b.percentOff) || 0)));
    if (b.amountOffPaise !== undefined) data.amountOffPaise = Math.max(0, Math.round(Number(b.amountOffPaise) || 0));
    if (b.maxUses !== undefined) data.maxUses = b.maxUses ? Math.max(1, parseInt(b.maxUses, 10)) : null;
    if (b.expiresAt !== undefined) data.expiresAt = b.expiresAt ? new Date(b.expiresAt) : null;
    const updated = await prisma.coupons.update({ where: { id: req.params.id }, data });
    audit(req.user, 'PATCH', `/api/admin/coupons/${updated.id}`, 200);
    res.json(updated);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Coupon not found.' });
    next(err);
  }
});

router.delete('/coupons/:id', authenticate, requirePermission('coupons:write'), async (req, res, next) => {
  try {
    await prisma.coupons.delete({ where: { id: req.params.id } });
    audit(req.user, 'DELETE', `/api/admin/coupons/${req.params.id}`, 200);
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Coupon not found.' });
    next(err);
  }
});

// ─── Therapist Month-End Payout Settlements ───────────────────────────────────
router.get('/payouts', authenticate, requirePermission('payouts:read'), async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const [yStr, mStr] = month.split('-');
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10);

    const periodStart = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
    const periodEnd = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));

    let settlements = {};
    const setting = await prisma.setting.findUnique({ where: { key: 'payout_settlements' } });
    if (setting?.value) {
      try { settlements = JSON.parse(setting.value); } catch {}
    }

    await syncAndAutoReleasePayouts().catch(() => {});

    const [therapists, bookings, paidRows] = await Promise.all([
      prisma.therapist.findMany({ orderBy: { name: 'asc' } }),
      prisma.booking.findMany({
        where: { startsAt: { gte: periodStart, lte: periodEnd } },
      }),
      prisma.$queryRaw`
        SELECT "bookingId"::text AS "bookingId", status, "netPaise"
        FROM therapist_payouts
        WHERE status IN ('RELEASED', 'CANCELLED')
      `.catch(() => []),
    ]);
    const excludedIds = new Set((paidRows || []).map((r) => r.bookingId));
    const releasedMap = new Map((paidRows || []).filter((r) => r.status === 'RELEASED').map((r) => [r.bookingId, Number(r.netPaise) || 0]));

    const report = therapists.map((t) => {
      const tBookings = bookings.filter((b) => b.therapistId === t.id);
      const completedAll = tBookings.filter((b) => ['COMPLETED', 'completed'].includes(b.status));
      // Strictly exclude sessions already PAID (RELEASED) or CANCELLED from the next bill
      const unpaidCompleted = completedAll.filter((b) => !excludedIds.has(b.id));
      const alreadyPaidBookings = completedAll.filter((b) => releasedMap.has(b.id));
      const alreadyPaidPaise = alreadyPaidBookings.reduce((sum, b) => sum + (releasedMap.get(b.id) || 0), 0);
      const upcoming = tBookings.filter((b) => ['CONFIRMED', 'confirmed'].includes(b.status));

      const grossCompletedPaise = unpaidCompleted.reduce((sum, b) => sum + (b.amountPaise || 0), 0);
      const grossUpcomingPaise = upcoming.reduce((sum, b) => sum + (b.amountPaise || 0), 0);

      const commissionPct = t.commissionPct || 20;
      const commissionPaise = Math.round(grossCompletedPaise * (commissionPct / 100));
      const netPaise = grossCompletedPaise - commissionPaise;

      const settlementKey = `${month}_${t.id}`;
      const settlement = settlements[settlementKey] || null;
      const allSettled = Boolean(settlement) || (completedAll.length > 0 && unpaidCompleted.length === 0);

      return {
        therapistId: t.id,
        therapistName: t.name,
        credentials: t.credentials,
        month,
        bankName: t.bankName || '—',
        bankAccountNo: t.bankAccountNo || '—',
        bankIfsc: t.bankIfsc || '—',
        panNumber: t.panNumber || '—',
        completedCount: unpaidCompleted.length,
        alreadyPaidCount: alreadyPaidBookings.length,
        alreadyPaidPaise,
        grossCompletedPaise,
        upcomingCount: upcoming.length,
        grossUpcomingPaise,
        commissionPct,
        commissionPaise,
        netPaise,
        status: allSettled ? 'PAID' : 'PENDING',
        settlement,
      };
    });

    res.json({ month, report });
  } catch (err) { next(err); }
});

router.post('/payouts/settle', authenticate, requirePermission('payouts:write'), async (req, res, next) => {
  try {
    const { therapistId, month, utr, notes } = req.body;
    if (!therapistId || !month) return res.status(400).json({ message: 'therapistId and month are required' });

    let settlements = {};
    const setting = await prisma.setting.findUnique({ where: { key: 'payout_settlements' } });
    if (setting?.value) {
      try { settlements = JSON.parse(setting.value); } catch {}
    }

    const settlementKey = `${month}_${therapistId}`;
    settlements[settlementKey] = {
      settledAt: new Date().toISOString(),
      settledBy: req.user.email,
      utr: utr || null,
      notes: notes || 'Settled by Admin',
    };

    await prisma.setting.upsert({
      where: { key: 'payout_settlements' },
      update: { value: JSON.stringify(settlements) },
      create: { key: 'payout_settlements', value: JSON.stringify(settlements) },
    });

    // Also mark all unpaid session payouts in this month as RELEASED so they are NEVER included in any future bill
    const [yStr, mStr] = String(month).split('-');
    const pStart = new Date(Date.UTC(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1, 0, 0, 0));
    const pEnd = new Date(Date.UTC(parseInt(yStr, 10), parseInt(mStr, 10), 0, 23, 59, 59, 999));
    await prisma.$executeRaw`
      UPDATE therapist_payouts tp
      SET status = 'RELEASED',
          "approvedBy" = COALESCE(tp."approvedBy", ${req.user.email || 'admin'}),
          "approvedAt" = COALESCE(tp."approvedAt", NOW()),
          "releasedAt" = NOW(),
          utr = COALESCE(NULLIF(${utr || ''}, ''), tp.utr, 'MONTHLY-' || ${month}),
          notes = COALESCE(${notes || null}, tp.notes, 'Settled via Monthly payout'),
          "updatedAt" = NOW()
      FROM bookings b
      WHERE tp."bookingId" = b.id
        AND tp."therapistId" = ${therapistId}::uuid
        AND tp.status NOT IN ('RELEASED', 'CANCELLED')
        AND b."startsAt" >= ${pStart}
        AND b."startsAt" <= ${pEnd}
    `.catch(() => {});

    audit(req.user, 'POST', `/api/admin/payouts/settle/${settlementKey}`, 200);
    res.json({ ok: true, settlement: settlements[settlementKey] });
  } catch (err) { next(err); }
});

// ─── Per-Therapist Payout Cycle (DAILY / WEEKLY / MONTHLY) ────────────────────
router.patch('/therapists/:id/payout-cycle', authenticate, requirePermission('payouts:write'), async (req, res, next) => {
  try {
    const cycle = normalizeCycle(req.body?.payoutCycle);
    if (!VALID_CYCLES.includes(String(req.body?.payoutCycle || '').trim().toUpperCase())) {
      return res.status(400).json({ message: 'payoutCycle must be DAILY, WEEKLY, or MONTHLY.' });
    }
    const id = String(req.params.id || '').trim();
    const updated = await prisma.$executeRaw`
      UPDATE therapists SET "payoutCycle" = ${cycle} WHERE id = ${id}::uuid
    `;
    if (!updated) return res.status(404).json({ message: 'Therapist not found.' });

    await prisma.$executeRaw`
      UPDATE therapist_payouts
      SET "payoutCycle" = ${cycle}, "updatedAt" = NOW()
      WHERE "therapistId" = ${id}::uuid AND status IN ('PENDING_APPROVAL', 'ON_HOLD')
    `;
    audit(req.user, 'PATCH', `/api/admin/therapists/${id}/payout-cycle -> ${cycle}`, 200);
    res.json({ ok: true, therapistId: id, payoutCycle: cycle });
  } catch (err) { next(err); }
});

async function querySessionAuditRows({ from, to, therapistId, status }) {
  await syncAndAutoReleasePayouts();
  const rows = await prisma.$queryRaw`
    SELECT
      b.id::text AS "bookingId",
      b."paymentRef",
      b."gatewayOrderId",
      b.type AS "sessionType",
      b.status AS "bookingStatus",
      b."startsAt",
      b."endsAt",
      b."amountPaise",
      b."therapistJoinedAt",
      b."customerJoinedAt",
      b."sessionEndedAt",
      b."actualDurationMins",
      b."attendanceStatus",
      b."resolutionType",
      b."resolutionNote",
      t.id::text AS "therapistId",
      t.name AS "therapistName",
      t.email AS "therapistEmail",
      t.pannumber AS "panNumber",
      t.bankname AS "bankName",
      t.bankaccountno AS "bankAccountNo",
      t.bankifsc AS "bankIfsc",
      t.commissionpct AS "therapistCommissionPct",
      t."payoutCycle" AS "therapistPayoutCycle",
      u.name AS "customerName",
      u.email AS "customerEmail",
      tp.id::text AS "payoutId",
      COALESCE(tp."payoutCycle", t."payoutCycle", 'MONTHLY') AS "payoutCycle",
      COALESCE(tp."grossPaise", b."amountPaise", 0) AS "grossPaise",
      COALESCE(tp."commissionPct", t.commissionpct, 20) AS "commissionPct",
      COALESCE(tp."commissionPaise", ROUND(COALESCE(b."amountPaise", 0) * COALESCE(t.commissionpct, 20) / 100.0)::int) AS "commissionPaise",
      COALESCE(tp."netPaise", COALESCE(b."amountPaise", 0) - ROUND(COALESCE(b."amountPaise", 0) * COALESCE(t.commissionpct, 20) / 100.0)::int) AS "netPaise",
      COALESCE(tp.status, 'PENDING_APPROVAL') AS "payoutStatus",
      tp."approvedBy",
      tp."approvedAt",
      tp."scheduledReleaseAt",
      tp."releasedAt",
      tp.utr,
      tp.notes
    FROM bookings b
    JOIN therapists t ON t.id = b."therapistId"
    LEFT JOIN users u ON u.id = b."userId"
    LEFT JOIN therapist_payouts tp ON tp."bookingId" = b.id
    WHERE b."amountPaise" > 0
    ORDER BY b."startsAt" DESC
    LIMIT 500
  `;

  let list = (rows || []).map((r) => ({ ...r, sessionId: formatSessionId(r.bookingId) }));
  if (from) {
    const fMs = new Date(from).getTime();
    if (!Number.isNaN(fMs)) list = list.filter((r) => new Date(r.startsAt).getTime() >= fMs);
  }
  if (to) {
    const tMs = new Date(to).getTime() + 86400000 - 1;
    if (!Number.isNaN(tMs)) list = list.filter((r) => new Date(r.startsAt).getTime() <= tMs);
  }
  if (therapistId && therapistId !== 'ALL') {
    list = list.filter((r) => r.therapistId === therapistId);
  }
  if (status && status !== 'ALL') {
    list = list.filter((r) => String(r.payoutStatus || '').toUpperCase() === String(status).toUpperCase());
  }
  return list;
}

router.get('/payouts/sessions', authenticate, requirePermission('payouts:read'), async (req, res, next) => {
  try {
    const items = await querySessionAuditRows({
      from: req.query.from,
      to: req.query.to,
      therapistId: req.query.therapistId,
      status: req.query.status,
    });
    const therapists = await prisma.$queryRaw`
      SELECT id::text AS id, name, email, "payoutCycle", commissionpct AS "commissionPct"
      FROM therapists WHERE active = true ORDER BY name ASC
    `;
    res.json({ items, therapists: therapists || [] });
  } catch (err) { next(err); }
});

router.post('/payouts/sessions/:bookingId/approve', authenticate, requirePermission('payouts:write'), async (req, res, next) => {
  try {
    const bookingId = String(req.params.bookingId || '').trim();
    const rows = await prisma.$queryRaw`
      SELECT tp.id::text AS id, tp."payoutCycle", tp.status, t."payoutCycle" AS "tCycle"
      FROM therapist_payouts tp
      JOIN therapists t ON t.id = tp."therapistId"
      WHERE tp."bookingId" = ${bookingId}::uuid LIMIT 1
    `;
    const row = rows?.[0];
    if (!row) return res.status(404).json({ message: 'Payout record not found for this session.' });
    if (row.status === 'RELEASED') return res.status(400).json({ message: 'This session payout is already released.' });

    const cycle = normalizeCycle(row.tCycle || row.payoutCycle || 'MONTHLY');
    const scheduledReleaseAt = computeScheduledReleaseAt(cycle, new Date());
    const notes = String(req.body?.notes || '').trim() || null;

    await prisma.$executeRaw`
      UPDATE therapist_payouts
      SET status = 'APPROVED',
          "payoutCycle" = ${cycle},
          "approvedBy" = ${req.user.email || 'admin'},
          "approvedAt" = NOW(),
          "scheduledReleaseAt" = ${scheduledReleaseAt},
          notes = COALESCE(${notes}, notes),
          "updatedAt" = NOW()
      WHERE id = ${row.id}::uuid
    `;

    audit(req.user, 'POST', `/api/admin/payouts/sessions/${bookingId}/approve (${cycle})`, 200);
    res.json({ ok: true, cycle, scheduledReleaseAt, autoReleased: false });
  } catch (err) { next(err); }
});

router.post('/payouts/sessions/:bookingId/release', authenticate, requirePermission('payouts:write'), async (req, res, next) => {
  try {
    const bookingId = String(req.params.bookingId || '').trim();
    const utr = String(req.body?.utr || '').trim();
    if (!utr) return res.status(400).json({ message: 'UTR / Bank Transfer Reference is required to release.' });
    const notes = String(req.body?.notes || '').trim() || null;

    const existingRows = await prisma.$queryRaw`
      SELECT status FROM therapist_payouts WHERE "bookingId" = ${bookingId}::uuid LIMIT 1
    `;
    if (!existingRows?.[0]) return res.status(404).json({ message: 'Payout record not found.' });
    if (existingRows[0].status === 'RELEASED') {
      return res.status(400).json({ code: 'ALREADY_PAID', message: 'This session is already marked as PAID and cannot be paid again.' });
    }

    const updated = await prisma.$executeRaw`
      UPDATE therapist_payouts
      SET status = 'RELEASED',
          "approvedBy" = COALESCE("approvedBy", ${req.user.email || 'admin'}),
          "approvedAt" = COALESCE("approvedAt", NOW()),
          "releasedAt" = NOW(),
          utr = ${utr},
          notes = COALESCE(${notes}, notes),
          "updatedAt" = NOW()
      WHERE "bookingId" = ${bookingId}::uuid AND status != 'RELEASED'
    `;
    if (!updated) return res.status(404).json({ message: 'Payout record not found.' });

    audit(req.user, 'POST', `/api/admin/payouts/sessions/${bookingId}/release (UTR: ${utr})`, 200);
    res.json({ ok: true, utr });
  } catch (err) { next(err); }
});

router.post('/bookings/:id/resolve-noshow', authenticate, requirePermission('payouts:write'), async (req, res, next) => {
  try {
    const bookingId = String(req.params.id || '').trim();
    const resolution = String(req.body?.resolution || '').trim().toUpperCase();
    const note = String(req.body?.note || '').trim().slice(0, 500);
    const ALLOWED = ['FREE_RESCHEDULE', 'PARTIAL_REFUND_50', 'NO_REFUND_PAY_THERAPIST', 'FULL_REFUND_THERAPIST_NOSHOW'];
    if (!ALLOWED.includes(resolution)) {
      return res.status(400).json({ message: 'Invalid resolution type.' });
    }

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    if (resolution === 'FREE_RESCHEDULE') {
      await prisma.booking.update({ where: { id: booking.id }, data: { status: 'paid_needs_reschedule' } });
      await prisma.$executeRaw`
        UPDATE bookings SET "attendanceStatus" = 'CUSTOMER_NO_SHOW', "resolutionType" = 'FREE_RESCHEDULE', "resolutionNote" = ${note || 'One-time courtesy reschedule at ₹0'}
        WHERE id = ${booking.id}::uuid
      `;
      await prisma.$executeRaw`
        UPDATE therapist_payouts SET status = 'ON_HOLD', notes = ${note || 'Held pending rescheduled session'} WHERE "bookingId" = ${booking.id}::uuid
      `;
    } else if (resolution === 'PARTIAL_REFUND_50') {
      const halfGross = Math.round((booking.amountPaise || 0) / 2);
      await prisma.$executeRaw`
        UPDATE bookings SET "attendanceStatus" = 'CUSTOMER_NO_SHOW', "resolutionType" = 'PARTIAL_REFUND_50', "resolutionNote" = ${note || '50% refunded to customer; 50% wait-time fee to therapist'}
        WHERE id = ${booking.id}::uuid
      `;
      await prisma.$executeRaw`
        UPDATE therapist_payouts
        SET "grossPaise" = ${halfGross},
            "commissionPaise" = ROUND(${halfGross} * "commissionPct" / 100.0)::int,
            "netPaise" = ${halfGross} - ROUND(${halfGross} * "commissionPct" / 100.0)::int,
            notes = ${note || '50% wait-time payout after customer no-show'},
            "updatedAt" = NOW()
        WHERE "bookingId" = ${booking.id}::uuid AND status != 'RELEASED'
      `;
    } else if (resolution === 'NO_REFUND_PAY_THERAPIST') {
      await prisma.$executeRaw`
        UPDATE bookings SET "attendanceStatus" = 'CUSTOMER_NO_SHOW', "resolutionType" = 'NO_REFUND_PAY_THERAPIST', "resolutionNote" = ${note || 'Customer missed past reschedule window; therapist paid in full'}
        WHERE id = ${booking.id}::uuid
      `;
    } else if (resolution === 'FULL_REFUND_THERAPIST_NOSHOW') {
      await prisma.booking.update({ where: { id: booking.id }, data: { status: 'cancelled' } });
      await prisma.$executeRaw`
        UPDATE bookings SET "attendanceStatus" = 'THERAPIST_NO_SHOW', "resolutionType" = 'FULL_REFUND_THERAPIST_NOSHOW', "resolutionNote" = ${note || '100% refund due to therapist no-show / technical issue'}
        WHERE id = ${booking.id}::uuid
      `;
      await prisma.$executeRaw`
        UPDATE therapist_payouts SET "grossPaise" = 0, "commissionPaise" = 0, "netPaise" = 0, status = 'CANCELLED', notes = ${note || 'Cancelled — full customer refund'}
        WHERE "bookingId" = ${booking.id}::uuid AND status != 'RELEASED'
      `;
    }

    audit(req.user, 'POST', `/api/admin/bookings/${bookingId}/resolve-noshow -> ${resolution}`, 200);
    res.json({ ok: true, bookingId, sessionId: formatSessionId(bookingId), resolution });
  } catch (err) { next(err); }
});

router.get('/payouts/export', authenticate, requirePermission('payouts:read'), async (req, res, next) => {
  try {
    const rows = await querySessionAuditRows({
      from: req.query.from,
      to: req.query.to,
      therapistId: req.query.therapistId,
      status: req.query.status,
    });
    const csv = buildAuditCsv(rows);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="paniquill-payout-audit-${stamp}.csv"`);
    res.send(csv);
  } catch (err) { next(err); }
});

// ─── Audit Log ────────────────────────────────────────────────────────────────
router.get('/audit', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const [items, total] = await prisma.$transaction([
      prisma.audit_log.findMany({
        skip,
        take,
        orderBy: { at: 'desc' },
      }),
      prisma.audit_log.count(),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

module.exports = router;
