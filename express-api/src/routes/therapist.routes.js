'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { invalidateTherapistSlotsCache } = require('../lib/therapistSlots');
const { cacheGet } = require('../lib/redis');
const { sendMail } = require('../lib/mail');
const { encryptJson, decryptJson } = require('../lib/crypto');
const {
  isDailyConfigured,
  isDailyUrl,
  extractDailyRoomName,
  createDailyRoom,
  createDailyMeetingToken,
  unlockDailyRoomNow,
  deleteDailyRoom,
  getDailyMeetingSummary,
} = require('../lib/dailyVideo');
const { formatSessionId, ensurePayoutForBooking, syncAndAutoReleasePayouts } = require('../lib/payouts');
const { logBookingEvent } = require('../lib/bookingHistory');
const { signBookingInvite } = require('../lib/pricing');

function makeClientCode(userId) {
  return `PQ-${String(userId || '').replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

// All therapist portal endpoints require THERAPIST, ADMIN or OWNER role
router.use(authenticate, requireRole('THERAPIST', 'ADMIN', 'OWNER'));

// Helper to get current therapist record
async function getTherapist(req) {
  let t = await prisma.therapist.findFirst({ where: { userId: req.user.id } });
  if (!t && ['ADMIN', 'OWNER'].includes(String(req.user.role || '').toUpperCase())) {
    // If admin is browsing portal, get first active therapist
    t = await prisma.therapist.findFirst({ where: { active: true } });
  }
  return t;
}

// ─── Profile ──────────────────────────────────────────────────────────────────
router.get('/me', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'No therapist profile linked to this account.' });
    res.json(t);
  } catch (err) { next(err); }
});

router.patch('/me', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'No therapist profile linked to this account.' });

    const allowed = [
      'credentials',
      'shortBio',
      'fullBio',
      'qualifications',
      'expertise',
      'languages',
      'photoUrl',
      'photoAlt',
      'meetingLink',
      'googleCalendarId',
      'discoveryEnabled',
      'bankName',
      'bankAccountNo',
      'bankIfsc',
      'panNumber',
    ];

    const data = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) data[k] = req.body[k];
    }

    const updated = await prisma.therapist.update({
      where: { id: t.id },
      data,
    });
    await invalidateTherapistSlotsCache(t.slug);
    res.json(updated);
  } catch (err) { next(err); }
});

// ─── Summary ──────────────────────────────────────────────────────────────────
router.get('/summary', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [todayCount, upcomingCount, completedMonth] = await Promise.all([
      prisma.booking.count({
        where: {
          therapistId: t.id,
          startsAt: { gte: todayStart, lte: todayEnd },
          status: { in: ['CONFIRMED', 'confirmed', 'COMPLETED', 'completed'] },
        },
      }),
      prisma.booking.count({
        where: {
          therapistId: t.id,
          startsAt: { gt: now },
          status: { in: ['CONFIRMED', 'confirmed'] },
        },
      }),
      prisma.booking.findMany({
        where: {
          therapistId: t.id,
          startsAt: { gte: monthStart },
          status: { in: ['COMPLETED', 'completed'] },
        },
      }),
    ]);

    const grossMonthPaise = completedMonth.reduce((sum, b) => sum + (b.amountPaise || 0), 0);
    const commissionPct = t.commissionPct || 20;
    const netMonthPaise = Math.round(grossMonthPaise * ((100 - commissionPct) / 100));

    res.json({
      therapist: { id: t.id, name: t.name, photoUrl: t.photoUrl, meetingLink: t.meetingLink },
      sessionsToday: todayCount,
      upcomingSessions: upcomingCount,
      completedThisMonth: completedMonth.length,
      grossMonthPaise,
      netMonthPaise,
    });
  } catch (err) { next(err); }
});

// ─── Bookings ─────────────────────────────────────────────────────────────────
router.get('/bookings', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const scope = req.query.scope || 'upcoming';
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const where = { therapistId: t.id };

    if (scope === 'today') {
      where.startsAt = { gte: todayStart, lte: todayEnd };
      where.status = { in: ['confirmed', 'CONFIRMED', 'completed', 'COMPLETED'] };
    } else if (scope === 'upcoming') {
      where.startsAt = { gt: now };
      where.status = { in: ['confirmed', 'CONFIRMED', 'pending', 'PENDING'] };
    } else if (scope === 'past') {
      where.startsAt = { lte: now };
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { startsAt: scope === 'past' ? 'desc' : 'asc' },
    });

    const ids = bookings.map((b) => b.id);
    const metaMap = new Map();
    if (ids.length) {
      const metaRows = await prisma.$queryRaw`
        SELECT id::text AS id, "therapistJoinedAt", "customerJoinedAt", "sessionEndedAt",
               "actualDurationMins", "attendanceStatus", "resolutionType"
        FROM bookings WHERE id::text = ANY(${ids}::text[])
      `.catch(() => []);
      for (const m of metaRows || []) metaMap.set(m.id, m);
    }

    res.json(bookings.map((b) => ({
      ...b,
      sessionCode: formatSessionId(b.id),
      ...(metaMap.get(b.id) || {}),
    })));
  } catch (err) { next(err); }
});

router.patch('/bookings/:id', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, therapistId: t.id },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const { meetingLink, status, notes } = req.body;
    const data = {};
    if (meetingLink !== undefined) data.meetingLink = meetingLink;
    if (status !== undefined) data.status = status;

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data,
    });
    res.json(updated);
  } catch (err) { next(err); }
});

router.post('/bookings/:id/cancel', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, therapistId: t.id },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: 'therapist',
      },
    });
    if (isDailyUrl(booking.meetingLink)) deleteDailyRoom(booking.meetingLink).catch(() => {});
    await invalidateTherapistSlotsCache(t.slug);
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'SESSION_CANCELLED',
      actorRole: 'THERAPIST',
      actorName: t.name,
      summary: `Session cancelled by therapist ${t.name}.`,
    });
    res.json(updated);
  } catch (err) { next(err); }
});

// ─── Therapist: Start / Join Session as HOST (signed Daily.co is_owner: true token) ─
router.get('/bookings/:id/join', async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, therapistId: t.id },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const st = String(booking.status || '').toLowerCase();
    if (['cancelled', 'expired'].includes(st)) {
      return res.status(400).json({ message: 'This session is cancelled or expired.' });
    }

    // Record first therapist join timestamp for attendance & duration audit
    await prisma.$executeRaw`
      UPDATE bookings
      SET "therapistJoinedAt" = COALESCE("therapistJoinedAt", NOW())
      WHERE id = ${booking.id}::uuid
    `.catch(() => {});
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'THERAPIST_JOINED',
      actorRole: 'THERAPIST',
      actorName: t.name,
      summary: `Therapist ${t.name} joined the video session as Host.`,
    });

    let roomUrl = booking.meetingLink || null;
    if (isDailyConfigured() && !isDailyUrl(roomUrl)) {
      const created = await createDailyRoom({
        bookingId: booking.id,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        isDiscovery: booking.type === 'discovery',
      });
      if (created?.roomUrl) {
        roomUrl = created.roomUrl;
        await prisma.booking.update({ where: { id: booking.id }, data: { meetingLink: roomUrl } });
      }
    }

    const [pendingExtension, admittedInfo, clientWaiting] = await Promise.all([
      cacheGet(`booking:ext:${booking.id}`).catch(() => null),
      cacheGet(`booking:admit:${booking.id}`).catch(() => null),
      cacheGet(`booking:waiting:${booking.id}`).catch(() => null),
    ]);
    const sessionCode = formatSessionId(booking.id);

    if (isDailyConfigured() && isDailyUrl(roomUrl)) {
      // Allow the Host therapist to enter early and prep mic/camera before admitting the client
      await unlockDailyRoomNow(roomUrl).catch(() => {});
      const roomName = extractDailyRoomName(roomUrl);
      const tok = await createDailyMeetingToken({
        roomName,
        roomUrl,
        userName: t.name || 'Therapist',
        isOwner: true,
        endsAt: booking.endsAt,
      });
      if (!tok) return res.status(502).json({ message: 'Could not generate Host session token. Please try again.' });
      return res.json({
        provider: 'daily',
        role: 'host',
        bookingId: booking.id,
        sessionCode,
        status: booking.status,
        type: booking.type,
        clientId: booking.userId || null,
        sessionMinutes: booking.type === 'discovery' ? 15 : (t.sessionMinutes || 50),
        feePaise: t.feePaise || booking.amountPaise || 0,
        joinUrl: tok.joinUrl,
        roomUrl,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        clientName: booking.user?.name || 'Client',
        admitted: Boolean(admittedInfo),
        clientWaiting: clientWaiting || null,
        pendingExtension,
      });
    }

    const fallback = roomUrl || t.meetingLink || null;
    if (!fallback) return res.status(404).json({ message: 'No video link configured for this session yet.' });
    res.json({
      provider: 'external',
      role: 'host',
      bookingId: booking.id,
      sessionCode,
      status: booking.status,
      type: booking.type,
      clientId: booking.userId || null,
      sessionMinutes: booking.type === 'discovery' ? 15 : (t.sessionMinutes || 50),
      feePaise: t.feePaise || booking.amountPaise || 0,
      joinUrl: fallback,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      clientName: booking.user?.name || 'Client',
      admitted: Boolean(admittedInfo),
      clientWaiting: clientWaiting || null,
      pendingExtension,
    });
  } catch (err) { next(err); }
});

// ─── Therapist: End / Complete Session (records exact duration + attendance + payout row) ─
router.post('/bookings/:id/complete', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, therapistId: t.id },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const metaRows = await prisma.$queryRaw`
      SELECT "therapistJoinedAt", "customerJoinedAt", "actualDurationMins"
      FROM bookings WHERE id = ${booking.id}::uuid LIMIT 1
    `;
    const meta = metaRows?.[0] || {};
    const now = new Date();

    // Try exact Daily.co meeting duration first; fall back to join -> end timestamp delta
    let durationMins = req.body?.actualDurationMins != null ? Number(req.body.actualDurationMins) : null;
    if (durationMins == null && isDailyUrl(booking.meetingLink)) {
      const summary = await getDailyMeetingSummary(booking.meetingLink);
      if (summary?.durationMins) durationMins = summary.durationMins;
    }
    if (durationMins == null) {
      const tJoin = meta.therapistJoinedAt ? new Date(meta.therapistJoinedAt).getTime() : null;
      const cJoin = meta.customerJoinedAt ? new Date(meta.customerJoinedAt).getTime() : null;
      const startRef = tJoin && cJoin ? Math.max(tJoin, cJoin) : (tJoin || cJoin);
      if (startRef && now.getTime() > startRef) {
        durationMins = Math.max(1, Math.min(180, Math.round((now.getTime() - startRef) / 60000)));
      } else {
        durationMins = 0;
      }
    }

    const explicitNoShow = req.body?.customerNoShow === true;
    let attendanceStatus = 'COMPLETED';
    if (explicitNoShow || (meta.therapistJoinedAt && !meta.customerJoinedAt)) {
      attendanceStatus = 'CUSTOMER_NO_SHOW';
    } else if (!meta.therapistJoinedAt && meta.customerJoinedAt) {
      attendanceStatus = 'THERAPIST_NO_SHOW';
    }

    await prisma.booking.update({ where: { id: booking.id }, data: { status: 'completed' } });
    await prisma.$executeRaw`
      UPDATE bookings
      SET "sessionEndedAt" = NOW(),
          "actualDurationMins" = ${Math.max(0, Math.round(durationMins || 0))},
          "attendanceStatus" = ${attendanceStatus}
      WHERE id = ${booking.id}::uuid
    `;

    if (booking.amountPaise > 0) {
      await ensurePayoutForBooking(booking.id);
    }
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'SESSION_COMPLETED',
      actorRole: 'THERAPIST',
      actorName: t.name,
      summary: `Marked completed by ${t.name} (${Math.max(0, Math.round(durationMins || 0))} min · ${attendanceStatus.replace(/_/g, ' ')}).`,
      meta: { actualDurationMins: Math.max(0, Math.round(durationMins || 0)), attendanceStatus },
    });

    res.json({
      ok: true,
      sessionCode: formatSessionId(booking.id),
      actualDurationMins: Math.max(0, Math.round(durationMins || 0)),
      attendanceStatus,
    });
  } catch (err) { next(err); }
});

// ─── Therapist: Unlock Customer Reschedule (e.g. customer missed / did not join) ─
router.post('/bookings/:id/allow-reschedule', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, therapistId: t.id },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const st = String(booking.status || '').toLowerCase();
    if (st === 'completed' || st === 'cancelled' || st === 'expired') {
      return res.status(400).json({ message: 'Completed or cancelled sessions cannot be unlocked for reschedule.' });
    }

    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'paid_needs_reschedule' },
    });
    await prisma.$executeRaw`
      UPDATE bookings
      SET "attendanceStatus" = 'CUSTOMER_NO_SHOW',
          "resolutionType" = 'RESCHEDULE_APPROVED'
      WHERE id = ${booking.id}::uuid
    `.catch(() => {});

    await invalidateTherapistSlotsCache(t.slug).catch(() => {});
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'RESCHEDULE_UNLOCKED',
      actorRole: 'THERAPIST',
      actorName: t.name,
      summary: `${t.name} unlocked post-slot rescheduling for the client (marked Customer No-Show).`,
    });

    const sessionCode = formatSessionId(booking.id);
    const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
    const sessionsUrl = `${siteUrl}/account/orders#sessions`;

    if (booking.user?.email) {
      sendMail({
        from: `"Paniquill Therapy" <${process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com'}>`,
        to: booking.user.email,
        subject: `Reschedule unlocked for your session (${sessionCode}) — Paniquill`,
        html: `<!doctype html><html><body style="margin:0;padding:24px;background:#faf7f4;font-family:system-ui,-apple-system,sans-serif;color:#122640"><div style="max-width:540px;margin:0 auto;background:#fff;border:1px solid #e9dfd5;border-radius:18px;overflow:hidden"><div style="background:#24192a;padding:22px 26px;color:#fff"><strong style="letter-spacing:0.14em;font-size:12px">PANIQUILL THERAPY</strong><h2 style="margin:8px 0 0;font-weight:500;font-size:20px">You Can Now Reschedule Your Session</h2></div><div style="padding:24px 26px;line-height:1.6;font-size:15px"><p style="margin:0 0 14px">Hi ${booking.user.name || 'there'},</p><p style="margin:0 0 16px"><strong>${t.name}</strong> has unlocked rescheduling for your session (<code>${sessionCode}</code>). You can now pick any available date and time at no extra charge.</p><p style="margin:0 0 20px"><a href="${sessionsUrl}" style="display:inline-block;background:#122640;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px">Choose a New Time →</a></p></div></div></body></html>`,
        text: `Hi ${booking.user.name || 'there'},\n\n${t.name} has unlocked rescheduling for your session (${sessionCode}). Pick any available date & time here: ${sessionsUrl}`,
      }).catch(() => {});
    }

    res.json({ ok: true, sessionCode, status: 'paid_needs_reschedule' });
  } catch (err) { next(err); }
});

// ─── Therapist: Generate & Optionally Email Direct Paid Booking Invite Link ──
router.post('/invite-link', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const clientEmail = String(req.body?.clientEmail || '').trim().toLowerCase();
    const clientName = String(req.body?.clientName || 'there').trim();
    const sendEmail = req.body?.sendEmail !== false;

    const token = signBookingInvite(t.id, clientEmail);
    const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
    const bookingUrl = `${siteUrl}/therapy/${t.slug}/book?invite=${encodeURIComponent(token)}`;

    let emailSent = false;
    if (sendEmail && clientEmail && clientEmail.includes('@')) {
      try {
        await sendMail({
          from: `"Paniquill Therapy" <${process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com'}>`,
          to: clientEmail,
          subject: `Book your full therapy session with ${t.name} — Paniquill`,
          html: `<!doctype html><html><body style="margin:0;padding:24px;background:#faf7f4;font-family:system-ui,-apple-system,sans-serif;color:#122640"><div style="max-width:540px;margin:0 auto;background:#fff;border:1px solid #e9dfd5;border-radius:18px;overflow:hidden"><div style="background:#24192a;padding:22px 26px;color:#fff"><strong style="letter-spacing:0.14em;font-size:12px">PANIQUILL THERAPY</strong><h2 style="margin:8px 0 0;font-weight:500;font-size:20px">Your Session Booking Link Is Ready</h2></div><div style="padding:24px 26px;line-height:1.6;font-size:15px"><p style="margin:0 0 14px">Hi ${clientName},</p><p style="margin:0 0 16px">Thank you for meeting with <strong>${t.name}</strong>. You are now ready to book and confirm your full therapy session at your preferred date and time.</p><p style="margin:0 0 20px"><a href="${bookingUrl}" style="display:inline-block;background:#122640;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px">Choose Slot &amp; Complete Booking →</a></p><p style="margin:0;font-size:13px;color:#64748b">You can select your category (Adult, Student, or Couple) during checkout to see your applicable fee.</p></div></div></body></html>`,
          text: `Hi ${clientName},\n\nYou are invited to book your full therapy session with ${t.name}.\nChoose a slot and complete payment here: ${bookingUrl}`,
        });
        emailSent = true;
      } catch {
        emailSent = false;
      }
    }

    res.json({ ok: true, bookingUrl, emailSent });
  } catch (err) { next(err); }
});

// ─── Weekly Availability ──────────────────────────────────────────────────────
router.get('/availability', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const rows = await prisma.therapistAvailability.findMany({
      where: { therapistId: t.id },
      orderBy: { weekday: 'asc' },
    });
    res.json(rows);
  } catch (err) { next(err); }
});

router.put('/availability', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const { days } = req.body; // array of { weekday: 0..6, times: ['09:00', '10:00', ...] }
    if (!Array.isArray(days)) return res.status(400).json({ message: 'days array required' });

    for (const d of days) {
      await prisma.therapistAvailability.upsert({
        where: {
          therapistId_weekday: {
            therapistId: t.id,
            weekday: d.weekday,
          },
        },
        update: { times: d.times || [] },
        create: {
          therapistId: t.id,
          weekday: d.weekday,
          times: d.times || [],
        },
      });
    }

    const updated = await prisma.therapistAvailability.findMany({
      where: { therapistId: t.id },
      orderBy: { weekday: 'asc' },
    });
    await invalidateTherapistSlotsCache(t.slug);
    res.json(updated);
  } catch (err) { next(err); }
});

// ─── Days Off ─────────────────────────────────────────────────────────────────
router.get('/days-off', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const rows = await prisma.therapistDayOff.findMany({
      where: { therapistId: t.id },
      orderBy: { date: 'asc' },
    });
    res.json(rows);
  } catch (err) { next(err); }
});

router.post('/days-off', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const { date } = req.body;
    if (!date) return res.status(400).json({ message: 'date (YYYY-MM-DD) is required.' });

    const off = await prisma.therapistDayOff.upsert({
      where: {
        therapistId_date: {
          therapistId: t.id,
          date,
        },
      },
      update: {},
      create: {
        therapistId: t.id,
        date,
      },
    });
    await invalidateTherapistSlotsCache(t.slug);
    res.status(201).json(off);
  } catch (err) { next(err); }
});

router.delete('/days-off/:id', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    // Prevent cross-therapist IDOR: only delete days-off belonging to this therapist
    const del = await prisma.therapistDayOff.deleteMany({
      where: { id: req.params.id, therapistId: t.id },
    });
    if (del.count === 0) return res.status(404).json({ message: 'Day off not found.' });
    await invalidateTherapistSlotsCache(t.slug);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Payouts (Therapist's View) ──────────────────────────────────────────────
router.get('/payouts', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    let settlements = {};
    const setting = await prisma.setting.findUnique({ where: { key: 'payout_settlements' } });
    if (setting?.value) {
      try { settlements = JSON.parse(setting.value); } catch {}
    }

    const bookings = await prisma.booking.findMany({
      where: { therapistId: t.id, status: { in: ['COMPLETED', 'completed'] } },
      orderBy: { startsAt: 'desc' },
    });

    const monthMap = {};
    for (const b of bookings) {
      const mKey = new Date(b.startsAt).toISOString().slice(0, 7); // "YYYY-MM"
      if (!monthMap[mKey]) {
        monthMap[mKey] = {
          month: mKey,
          completedSessions: 0,
          grossPaise: 0,
          commissionPct: t.commissionPct || 20,
        };
      }
      monthMap[mKey].completedSessions++;
      monthMap[mKey].grossPaise += (b.amountPaise || 0);
    }

    const list = Object.values(monthMap).map((m) => {
      const commissionPaise = Math.round(m.grossPaise * (m.commissionPct / 100));
      const netPaise = m.grossPaise - commissionPaise;
      const sKey = `${m.month}_${t.id}`;
      const settlement = settlements[sKey] || null;
      return {
        ...m,
        commissionPaise,
        netPaise,
        status: settlement ? 'PAID' : 'PENDING',
        settlement,
      };
    });

    await syncAndAutoReleasePayouts().catch(() => {});

    const [tMetaRows, sessionPayouts] = await Promise.all([
      prisma.$queryRaw`SELECT "payoutCycle" FROM therapists WHERE id = ${t.id}::uuid LIMIT 1`,
      prisma.$queryRaw`
        SELECT tp.id::text AS id, tp."bookingId"::text AS "bookingId", tp."payoutCycle",
               tp."grossPaise", tp."commissionPct", tp."commissionPaise", tp."netPaise",
               tp.status, tp."approvedAt", tp."scheduledReleaseAt", tp."releasedAt", tp.utr, tp.notes,
               b."startsAt", b."endsAt", b."actualDurationMins", b."attendanceStatus", b."resolutionType",
               u.name AS "customerName"
        FROM therapist_payouts tp
        JOIN bookings b ON b.id = tp."bookingId"
        LEFT JOIN users u ON u.id = b."userId"
        WHERE tp."therapistId" = ${t.id}::uuid
        ORDER BY b."startsAt" DESC
        LIMIT 100
      `,
    ]);

    res.json({
      therapist: {
        bankName: t.bankName,
        bankAccountNo: t.bankAccountNo,
        bankIfsc: t.bankIfsc,
        panNumber: t.panNumber,
        payoutCycle: tMetaRows?.[0]?.payoutCycle || 'MONTHLY',
      },
      payouts: list,
      sessionPayouts: (sessionPayouts || []).map((s) => ({
        ...s,
        sessionCode: formatSessionId(s.bookingId),
      })),
    });
  } catch (err) { next(err); }
});

// ─── Clients & Encrypted Clinical Session Notes (Strict Therapist Isolation) ─
router.get('/clients', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const [bookings, notes, profiles] = await Promise.all([
      prisma.booking.findMany({
        where: { therapistId: t.id, userId: { not: null } },
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { startsAt: 'desc' },
      }),
      prisma.$queryRaw`
        SELECT id::text AS id, "clientUserId"::text AS "clientUserId", "progressScore", status, "updatedAt"
        FROM therapist_session_notes
        WHERE "therapistId" = ${t.id}::uuid
        ORDER BY "updatedAt" DESC
      `,
      prisma.$queryRaw`
        SELECT "clientUserId"::text AS "clientUserId", enc
        FROM therapist_client_profiles
        WHERE "therapistId" = ${t.id}::uuid
      `,
    ]);

    const profileMap = new Map();
    for (const p of profiles || []) {
      profileMap.set(p.clientUserId, decryptJson(p.enc) || {});
    }

    const noteStats = new Map();
    for (const n of notes || []) {
      const cur = noteStats.get(n.clientUserId) || { count: 0, latestProgress: null };
      cur.count += 1;
      if (cur.latestProgress == null && n.progressScore != null) cur.latestProgress = Number(n.progressScore);
      noteStats.set(n.clientUserId, cur);
    }

    const now = Date.now();
    const clientMap = new Map();
    for (const b of bookings) {
      if (!b.user) continue;
      const cid = b.user.id;
      let entry = clientMap.get(cid);
      if (!entry) {
        const prof = profileMap.get(cid) || {};
        const ns = noteStats.get(cid) || { count: 0, latestProgress: null };
        entry = {
          clientId: cid,
          clientCode: makeClientCode(cid),
          name: b.user.name || 'Client',
          email: b.user.email || '',
          phone: b.user.phone || b.customerPhone || '',
          totalSessions: 0,
          completedSessions: 0,
          upcomingSessionAt: null,
          lastSessionAt: null,
          noteCount: ns.count,
          latestProgress: ns.latestProgress,
          focusTags: Array.isArray(prof.focusTags) ? prof.focusTags : [],
        };
        clientMap.set(cid, entry);
      }
      const st = String(b.status || '').toLowerCase();
      if (st !== 'cancelled' && st !== 'expired') {
        entry.totalSessions += 1;
        const ts = new Date(b.startsAt).getTime();
        if (st === 'completed' || ts <= now) {
          entry.completedSessions += 1;
          if (!entry.lastSessionAt || ts > new Date(entry.lastSessionAt).getTime()) {
            entry.lastSessionAt = b.startsAt;
          }
        } else if (ts > now) {
          if (!entry.upcomingSessionAt || ts < new Date(entry.upcomingSessionAt).getTime()) {
            entry.upcomingSessionAt = b.startsAt;
          }
        }
      }
      if (!entry.phone && b.customerPhone) entry.phone = b.customerPhone;
    }

    const clients = Array.from(clientMap.values()).sort((a, b) => {
      const aNext = a.upcomingSessionAt ? new Date(a.upcomingSessionAt).getTime() : Infinity;
      const bNext = b.upcomingSessionAt ? new Date(b.upcomingSessionAt).getTime() : Infinity;
      if (aNext !== bNext) return aNext - bNext;
      return (new Date(b.lastSessionAt || 0).getTime()) - (new Date(a.lastSessionAt || 0).getTime());
    });

    res.json({ clients });
  } catch (err) { next(err); }
});

router.get('/clients/:clientId', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });
    const clientId = String(req.params.clientId || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(clientId)) return res.status(400).json({ message: 'Invalid client ID.' });

    const bookings = await prisma.booking.findMany({
      where: { therapistId: t.id, userId: clientId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { startsAt: 'desc' },
    });
    if (!bookings.length) {
      return res.status(404).json({ message: 'No client history found under your account.' });
    }

    const [noteRows, profRows] = await Promise.all([
      prisma.$queryRaw`
        SELECT id::text AS id, "bookingId"::text AS "bookingId", enc, "progressScore", status, "createdAt", "updatedAt"
        FROM therapist_session_notes
        WHERE "therapistId" = ${t.id}::uuid AND "clientUserId" = ${clientId}::uuid
        ORDER BY "createdAt" DESC
      `,
      prisma.$queryRaw`
        SELECT enc, "updatedAt"
        FROM therapist_client_profiles
        WHERE "therapistId" = ${t.id}::uuid AND "clientUserId" = ${clientId}::uuid
        LIMIT 1
      `,
    ]);

    const notes = (noteRows || []).map((n) => {
      const body = decryptJson(n.enc) || {};
      return {
        id: n.id,
        bookingId: n.bookingId || null,
        summary: body.summary || '',
        interventions: body.interventions || '',
        homework: body.homework || '',
        nextGoal: body.nextGoal || '',
        progressScore: n.progressScore != null ? Number(n.progressScore) : null,
        status: n.status || 'draft',
        createdAt: n.createdAt,
        updatedAt: n.updatedAt,
      };
    });

    const noteByBooking = new Map();
    const standaloneNotes = [];
    for (const n of notes) {
      if (n.bookingId) noteByBooking.set(n.bookingId, n);
      else standaloneNotes.push(n);
    }

    const prof = profRows?.[0] ? (decryptJson(profRows[0].enc) || {}) : {};
    const u = bookings[0].user;
    const phone = u?.phone || bookings.find((b) => b.customerPhone)?.customerPhone || '';

    // Find latest non-empty homework / nextGoal for pinned pre-session reminder
    const latestFollowUp = notes.find((n) => n.homework || n.nextGoal) || null;

    res.json({
      client: {
        clientId,
        clientCode: makeClientCode(clientId),
        name: u?.name || 'Client',
        email: u?.email || '',
        phone,
        focusTags: Array.isArray(prof.focusTags) ? prof.focusTags : [],
        clinicalGoals: prof.clinicalGoals || '',
      },
      latestFollowUp: latestFollowUp
        ? { homework: latestFollowUp.homework, nextGoal: latestFollowUp.nextGoal, updatedAt: latestFollowUp.updatedAt }
        : null,
      sessions: bookings.map((b) => ({
        id: b.id,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
        type: b.type,
        status: b.status,
        meetingLink: b.meetingLink || t.meetingLink || '',
        note: noteByBooking.get(b.id) || null,
      })),
      standaloneNotes,
    });
  } catch (err) { next(err); }
});

router.put('/clients/:clientId/profile', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });
    const clientId = String(req.params.clientId || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(clientId)) return res.status(400).json({ message: 'Invalid client ID.' });

    const hasRelation = await prisma.booking.findFirst({
      where: { therapistId: t.id, userId: clientId },
      select: { id: true },
    });
    if (!hasRelation) return res.status(404).json({ message: 'Client not linked to your practice.' });

    const focusTags = Array.isArray(req.body?.focusTags)
      ? req.body.focusTags.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
      : [];
    const clinicalGoals = String(req.body?.clinicalGoals || '').trim().slice(0, 2000);
    const enc = encryptJson({ focusTags, clinicalGoals });

    await prisma.$executeRaw`
      INSERT INTO therapist_client_profiles ("therapistId", "clientUserId", enc, "updatedAt")
      VALUES (${t.id}::uuid, ${clientId}::uuid, ${enc}, NOW())
      ON CONFLICT ("therapistId", "clientUserId")
      DO UPDATE SET enc = EXCLUDED.enc, "updatedAt" = NOW()
    `;
    res.json({ ok: true, focusTags, clinicalGoals });
  } catch (err) { next(err); }
});

router.post('/clients/:clientId/notes', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });
    const clientId = String(req.params.clientId || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(clientId)) return res.status(400).json({ message: 'Invalid client ID.' });

    const hasRelation = await prisma.booking.findFirst({
      where: { therapistId: t.id, userId: clientId },
      select: { id: true },
    });
    if (!hasRelation) return res.status(404).json({ message: 'Client not linked to your practice.' });

    const bookingId = req.body?.bookingId && /^[0-9a-f-]{36}$/i.test(String(req.body.bookingId))
      ? String(req.body.bookingId)
      : null;
    if (bookingId) {
      const ownBooking = await prisma.booking.findFirst({
        where: { id: bookingId, therapistId: t.id, userId: clientId },
        select: { id: true },
      });
      if (!ownBooking) return res.status(404).json({ message: 'Session not found for this client.' });
    }

    const payload = {
      summary: String(req.body?.summary || '').trim().slice(0, 6000),
      interventions: String(req.body?.interventions || '').trim().slice(0, 4000),
      homework: String(req.body?.homework || '').trim().slice(0, 2000),
      nextGoal: String(req.body?.nextGoal || '').trim().slice(0, 2000),
    };
    if (!payload.summary && !payload.interventions && !payload.homework && !payload.nextGoal) {
      return res.status(400).json({ message: 'Please enter at least one clinical note field before saving.' });
    }

    const rawScore = req.body?.progressScore;
    const progressScore = rawScore !== undefined && rawScore !== null && rawScore !== ''
      ? Math.max(1, Math.min(5, Math.round(Number(rawScore))))
      : null;
    const status = req.body?.status === 'finalized' ? 'finalized' : 'draft';
    const enc = encryptJson(payload);

    let saved;
    if (bookingId) {
      const existing = await prisma.$queryRaw`
        SELECT id::text AS id FROM therapist_session_notes
        WHERE "therapistId" = ${t.id}::uuid AND "bookingId" = ${bookingId}::uuid
        LIMIT 1
      `;
      if (existing?.[0]?.id) {
        const rows = await prisma.$queryRaw`
          UPDATE therapist_session_notes
          SET enc = ${enc}, "progressScore" = ${progressScore}, status = ${status}, "updatedAt" = NOW()
          WHERE id = ${existing[0].id}::uuid AND "therapistId" = ${t.id}::uuid
          RETURNING id::text AS id, "bookingId"::text AS "bookingId", "progressScore", status, "createdAt", "updatedAt"
        `;
        saved = rows[0];
      } else {
        const rows = await prisma.$queryRaw`
          INSERT INTO therapist_session_notes ("therapistId", "clientUserId", "bookingId", enc, "progressScore", status)
          VALUES (${t.id}::uuid, ${clientId}::uuid, ${bookingId}::uuid, ${enc}, ${progressScore}, ${status})
          RETURNING id::text AS id, "bookingId"::text AS "bookingId", "progressScore", status, "createdAt", "updatedAt"
        `;
        saved = rows[0];
      }
    } else {
      const rows = await prisma.$queryRaw`
        INSERT INTO therapist_session_notes ("therapistId", "clientUserId", enc, "progressScore", status)
        VALUES (${t.id}::uuid, ${clientId}::uuid, ${enc}, ${progressScore}, ${status})
        RETURNING id::text AS id, "bookingId"::text AS "bookingId", "progressScore", status, "createdAt", "updatedAt"
      `;
      saved = rows[0];
    }

    res.status(201).json({ ...saved, ...payload });
  } catch (err) { next(err); }
});

router.delete('/notes/:noteId', async (req, res, next) => {
  try {
    const t = await getTherapist(req);
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });
    const noteId = String(req.params.noteId || '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(noteId)) return res.status(400).json({ message: 'Invalid note ID.' });

    const count = await prisma.$executeRaw`
      DELETE FROM therapist_session_notes
      WHERE id = ${noteId}::uuid AND "therapistId" = ${t.id}::uuid
    `;
    if (!count) return res.status(404).json({ message: 'Note not found.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;

