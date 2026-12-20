'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { authRateLimit } = require('../middleware/rateLimit');
const { safeUser } = require('../lib/utils');
const { sendMail } = require('../lib/mail');
const { clearAuthCookies } = require('../lib/tokens');
const { cacheGet, cacheSet, cacheDel, revokeJti } = require('../lib/redis');
const { decrypt } = require('../lib/crypto');

function safeDecrypt(val) {
  if (!val) return '';
  try { return decrypt(val); } catch { return val; }
}

function monthRange(monthStr) {
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth(); // 0-indexed
  if (typeof monthStr === 'string' && /^\d{4}-\d{2}$/.test(monthStr)) {
    y = parseInt(monthStr.slice(0, 4), 10);
    m = parseInt(monthStr.slice(5, 7), 10) - 1;
  }
  const start = new Date(Date.UTC(y, m, 1, 0, 0, 0));
  const end = new Date(Date.UTC(y, m + 1, 1, 0, 0, 0));
  const prevStart = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0));
  const label = `${y}-${String(m + 1).padStart(2, '0')}`;
  return { start, end, prevStart, label };
}

// ─── 1. Update Profile ────────────────────────────────────────────────────────
router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const cleanName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(cleanName.length >= 2 ? { name: cleanName } : {}),
      },
    });
    res.json(safeUser(user));
  } catch (err) { next(err); }
});

// ─── 2. Change Password via Secure Reset Link (Zoho Mail) ─────────────────────
router.post('/password-reset-link', authenticate, authRateLimit, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.user.update({
      where: { id: user.id },
      data: { resetTokenHash: tokenHash, resetExpiresAt: expiresAt },
    });

    const webBase = (process.env.WEBSITE_URL || 'http://localhost:3000').replace(/\/$/, '');
    const resetUrl = `${webBase}/reset?token=${rawToken}`;

    await sendMail({
      to: user.email,
      subject: 'Paniquill — Secure Password Reset Link',
      text: `Hi ${user.name},\n\nYou requested to change your Paniquill password.\nUse this secure link within 1 hour: ${resetUrl}\n\nIf you did not request this, please ignore this email.\n\nWarm regards,\nPaniquill Security`,
      html: `<div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#FDF8F4;border:1px solid #EBE0D6;border-radius:16px;color:#003366;">
        <h2 style="margin:0 0 10px;">Change your Paniquill password</h2>
        <p>Hi <strong>${user.name}</strong>,</p>
        <p>Click the secure button below within <strong>1 hour</strong> to set a new password for your account:</p>
        <p style="margin:22px 0;"><a href="${resetUrl}" style="display:inline-block;background:#003366;color:#fff;text-decoration:none;padding:12px 26px;border-radius:999px;font-weight:600;">Reset My Password →</a></p>
        <p style="font-size:12px;color:#64748b;">Once updated, all previous sessions will be signed out automatically. If you didn't request this, you can safely ignore this email.</p>
      </div>`,
    });

    res.json({ ok: true, message: `A secure password reset link has been sent to ${user.email}.` });
  } catch (err) { next(err); }
});

// ─── 3. OTP-Verified Account Deletion (Step 1: Request 6-digit OTP) ───────────
router.post('/delete/request-otp', authenticate, authRateLimit, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const key = `acct:del:otp:${user.id}`;

    await cacheSet(key, { otpHash, attempts: 0 }, 600); // 10 minutes

    await sendMail({
      to: user.email,
      subject: 'Paniquill — Account Deletion Verification OTP',
      text: `Hi ${user.name},\n\nYour 6-digit OTP to permanently delete your Paniquill account is: ${otp}\n\nThis code expires in 10 minutes. Deleting your account permanently removes your profile, journal entries, moods, anxiety checks, and companion chats.\n\nIf you did not request this, do NOT share this code and change your password immediately.`,
      html: `<div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#FDF8F4;border:1px solid #F2C4BE;border-radius:16px;color:#003366;">
        <h2 style="margin:0 0 10px;color:#9B2C2C;">Confirm Account Deletion</h2>
        <p>Hi <strong>${user.name}</strong>,</p>
        <p>Enter the 6-digit verification code below to permanently erase your Paniquill account and personal wellness data:</p>
        <div style="margin:20px 0;padding:16px;background:#FFFFFF;border:1px solid #EBE0D6;border-radius:12px;text-align:center;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#003366;">${otp}</div>
        <p style="font-size:12.5px;color:#64748b;">Valid for <strong>10 minutes</strong>. This action cannot be undone. If you did not request this, ignore this email.</p>
      </div>`,
    });

    res.json({
      ok: true,
      message: `A 6-digit confirmation OTP has been sent to ${user.email} (valid for 10 minutes).`,
      ...(process.env.NODE_ENV === 'test' ? { _testOtp: otp } : {}),
    });
  } catch (err) { next(err); }
});

// ─── 4. OTP-Verified Account Deletion (Step 2: Confirm & Wipe Data) ───────────
router.post('/delete/confirm', authenticate, authRateLimit, async (req, res, next) => {
  try {
    const otp = String(req.body?.otp || '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter the 6-digit verification OTP sent to your email.' });
    }

    const key = `acct:del:otp:${req.user.id}`;
    const stored = await cacheGet(key);
    if (!stored || !stored.otpHash) {
      return res.status(400).json({ message: 'OTP expired or not requested. Please request a new code.' });
    }
    if ((stored.attempts || 0) >= 5) {
      await cacheDel(key).catch(() => {});
      return res.status(429).json({ message: 'Too many invalid OTP attempts. Please request a new code.' });
    }

    const providedHash = crypto.createHash('sha256').update(otp).digest('hex');
    const a = Buffer.from(stored.otpHash, 'hex');
    const b = Buffer.from(providedHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      await cacheSet(key, { ...stored, attempts: (stored.attempts || 0) + 1 }, 600);
      return res.status(400).json({ message: 'Invalid OTP code. Please check your email and try again.' });
    }

    const uid = req.user.id;
    await prisma.$transaction(async (tx) => {
      // Unlink historical orders so legally required GST invoices remain anonymized
      await tx.order.updateMany({ where: { userId: uid }, data: { userId: null } });
      await tx.supportTicket.updateMany({ where: { userId: uid }, data: { userId: null } });
      await tx.returnRequest.updateMany({ where: { userId: uid }, data: { userId: null } });
      await tx.marketingAttribution.updateMany({ where: { userId: uid }, data: { userId: null } });
      await tx.paymentAttempt.updateMany({ where: { userId: uid }, data: { userId: null } });
      // Cascade-deletes hub_*, companion_*, bookings, reviews, refresh_tokens, addresses, crm_*
      await tx.user.delete({ where: { id: uid } });
    });

    await cacheDel(key).catch(() => {});
    if (req.user.jti) await revokeJti(req.user.jti, 7 * 24 * 3600).catch(() => {});
    clearAuthCookies(res);

    res.json({ ok: true, message: 'Your account and personal data have been permanently deleted.' });
  } catch (err) { next(err); }
});

// ─── 5. Companion Memories (Live DB) ──────────────────────────────────────────
router.get('/memories', authenticate, async (req, res, next) => {
  try {
    const items = await prisma.companion_memories.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ items: items.map((m) => ({ id: m.id, fact: safeDecrypt(m.fact), createdAt: m.createdAt })) });
  } catch (err) { next(err); }
});

router.delete('/memories/:id', authenticate, async (req, res, next) => {
  try {
    const del = await prisma.companion_memories.deleteMany({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (del.count === 0) return res.status(404).json({ message: 'Memory not found.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── 6. Real Monthly Analytics & Account Summary ──────────────────────────────
router.get('/analytics', authenticate, async (req, res, next) => {
  try {
    const uid = req.user.id;
    const { start, end, prevStart, label } = monthRange(req.query.month);

    const [
      user,
      metersMonth,
      metersPrev,
      moodsMonth,
      promptsMonth,
      bookings,
      orders,
      planOrders,
    ] = await Promise.all([
      prisma.user.findUnique({ where: { id: uid } }),
      prisma.hub_meter_results.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_meter_results.findMany({ where: { userId: uid, createdAt: { gte: prevStart, lt: start } } }),
      prisma.hub_mood_entries.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_prompt_entries.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'desc' } }),
      prisma.booking.findMany({ where: { userId: uid }, orderBy: { startsAt: 'desc' }, take: 30 }),
      prisma.order.findMany({ where: { userId: uid }, include: { orderItems: true }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.plan_orders.findMany({ where: { userId: uid }, orderBy: { createdAt: 'desc' }, take: 15 }),
    ]);

    const avg = (arr) => (arr.length ? Number((arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(1)) : null);
    const curAvgScore = avg(metersMonth.map((m) => m.score));
    const prevAvgScore = avg(metersPrev.map((m) => m.score));
    // Lower anxiety score = positive improvement %
    const improvementPct =
      curAvgScore !== null && prevAvgScore !== null && prevAvgScore > 0
        ? Number((((prevAvgScore - curAvgScore) / prevAvgScore) * 100).toFixed(1))
        : null;

    const moodCounts = {};
    for (const m of moodsMonth) {
      moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
    }
    const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

    // Distinct active days in the selected month
    const activeDays = new Set([
      ...metersMonth.map((x) => new Date(x.createdAt).toISOString().slice(0, 10)),
      ...moodsMonth.map((x) => new Date(x.createdAt).toISOString().slice(0, 10)),
      ...promptsMonth.map((x) => new Date(x.createdAt).toISOString().slice(0, 10)),
    ]);

    const now = new Date();
    const trialDate = user?.trialEndsAt ? new Date(user.trialEndsAt) : null;
    const planDate = user?.planActiveUntil ? new Date(user.planActiveUntil) : null;
    const planActive = Boolean(planDate && planDate > now);
    const trialActive = Boolean(!planActive && trialDate && trialDate > now);
    const activeUntil = planActive ? planDate : trialActive ? trialDate : null;
    const daysLeft = activeUntil ? Math.max(0, Math.ceil((activeUntil - now) / 86400000)) : 0;

    res.json({
      month: label,
      membership: {
        status: planActive ? 'active' : trialActive ? 'trial' : 'expired',
        daysLeft,
        trialEndsAt: user?.trialEndsAt || null,
        planActiveUntil: user?.planActiveUntil || null,
        recentPlanOrders: planOrders,
      },
      wellness: {
        anxietyChecksCount: metersMonth.length,
        averageAnxietyScore: curAvgScore,
        previousMonthAverage: prevAvgScore,
        improvementPct,
        latestAnxiety: metersMonth[metersMonth.length - 1] || null,
        moodCheckInsCount: moodsMonth.length,
        moodDistribution: moodCounts,
        topMood,
        reflectionEntriesCount: promptsMonth.length,
        activeDaysCount: activeDays.size,
      },
      activity: {
        upcomingSessions: bookings.filter((b) => ['confirmed', 'pending'].includes(b.status) && new Date(b.startsAt) > now).length,
        totalSessions: bookings.length,
        totalOrders: orders.length,
        totalSpentPaise: orders.filter((o) => !['cancelled', 'pending'].includes(o.status)).reduce((s, o) => s + o.totalPaise, 0),
      },
    });
  } catch (err) { next(err); }
});

// ─── 7. Export Complete Monthly Customer Report (PDF or JSON) ─────────────────
router.get('/export', authenticate, async (req, res, next) => {
  try {
    const uid = req.user.id;
    const format = String(req.query.format || 'json').toLowerCase();
    const { start, end, prevStart, label } = monthRange(req.query.month);

    const [user, meters, prevMeters, moods, prompts, memories, bookings, orders] = await Promise.all([
      prisma.user.findUnique({ where: { id: uid } }),
      prisma.hub_meter_results.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_meter_results.findMany({ where: { userId: uid, createdAt: { gte: prevStart, lt: start } } }),
      prisma.hub_mood_entries.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_prompt_entries.findMany({ where: { userId: uid, createdAt: { gte: start, lt: end } }, orderBy: { createdAt: 'desc' } }),
      prisma.companion_memories.findMany({ where: { userId: uid }, orderBy: { createdAt: 'desc' } }),
      prisma.booking.findMany({ where: { userId: uid }, orderBy: { startsAt: 'desc' } }),
      prisma.order.findMany({ where: { userId: uid }, include: { orderItems: true }, orderBy: { createdAt: 'desc' } }),
    ]);

    const curAvg = meters.length ? Number((meters.reduce((s, m) => s + m.score, 0) / meters.length).toFixed(1)) : null;
    const prevAvg = prevMeters.length ? Number((prevMeters.reduce((s, m) => s + m.score, 0) / prevMeters.length).toFixed(1)) : null;
    const improvementPct = curAvg !== null && prevAvg !== null && prevAvg > 0
      ? Number((((prevAvg - curAvg) / prevAvg) * 100).toFixed(1))
      : null;

    if (format === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="paniquill-report-${label}.pdf"`);
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      doc.pipe(res);

      doc.fillColor('#003366').fontSize(22).text('Paniquill — Monthly Wellness & Account Report');
      doc.fillColor('#64748b').fontSize(10).text(`Member: ${user?.name || ''} (${user?.email || ''})  |  Period: ${label}  |  Generated: ${new Date().toLocaleString('en-IN')}`);
      doc.moveDown(1.2);

      doc.fillColor('#003366').fontSize(14).text('1. Monthly Wellness Summary');
      doc.fillColor('#1f2937').fontSize(11)
        .text(`• Anxiety Meter Check-ins: ${meters.length}${curAvg !== null ? ` (Average Score: ${curAvg})` : ''}`)
        .text(`• Month-over-Month Improvement: ${improvementPct !== null ? `${improvementPct >= 0 ? '+' : ''}${improvementPct}%` : 'Insufficient prior month data'}`)
        .text(`• Mood Mirror Entries: ${moods.length}`)
        .text(`• Daily Reflection Entries: ${prompts.length}`)
        .text(`• Therapy Sessions Booked: ${bookings.length}   |   Orders Placed: ${orders.length}`);
      doc.moveDown(1);

      if (meters.length) {
        doc.fillColor('#003366').fontSize(13).text('2. Anxiety Meter Log');
        meters.slice(0, 20).forEach((m) => {
          doc.fillColor('#334155').fontSize(10).text(`  ${new Date(m.createdAt).toLocaleDateString('en-IN')} — Score: ${m.score} (${m.band || 'Recorded'})`);
        });
        doc.moveDown(0.8);
      }

      if (moods.length) {
        doc.fillColor('#003366').fontSize(13).text('3. Mood Mirror Log');
        moods.slice(0, 20).forEach((m) => {
          doc.fillColor('#334155').fontSize(10).text(`  ${new Date(m.createdAt).toLocaleDateString('en-IN')} — ${m.mood}${m.note ? `: ${safeDecrypt(m.note).slice(0, 140)}` : ''}`);
        });
        doc.moveDown(0.8);
      }

      if (prompts.length) {
        doc.fillColor('#003366').fontSize(13).text('4. Reflections');
        prompts.slice(0, 15).forEach((p) => {
          doc.fillColor('#334155').fontSize(10).text(`  ${new Date(p.createdAt).toLocaleDateString('en-IN')} — ${safeDecrypt(p.body).slice(0, 220)}`);
        });
      }

      doc.end();
      return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="paniquill-data-${label}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      month: label,
      account: safeUser(user),
      summary: {
        anxietyChecks: meters.length,
        averageAnxietyScore: curAvg,
        previousMonthAverage: prevAvg,
        improvementPct,
        moodEntries: moods.length,
        reflections: prompts.length,
      },
      anxietyMeter: meters,
      moodMirror: moods.map((m) => ({ ...m, note: safeDecrypt(m.note) })),
      reflections: prompts.map((p) => ({ ...p, body: safeDecrypt(p.body) })),
      companionMemories: memories.map((m) => ({ id: m.id, fact: safeDecrypt(m.fact), createdAt: m.createdAt })),
      bookings,
      orders,
    });
  } catch (err) { next(err); }
});

module.exports = router;
