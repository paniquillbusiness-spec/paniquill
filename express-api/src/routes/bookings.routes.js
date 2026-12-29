'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { paginate } = require('../lib/utils');
const { FROM_NOREPLY, sendMail, sendTemplatedEmail, sendBookingConfirmation } = require('../lib/mail');
const { sendWhatsAppMessage } = require('../lib/whatsapp');
const { acquireLock, releaseLock, cacheGet, cacheSet } = require('../lib/redis');
const { enqueue } = require('../lib/queues');
const {
  getBusyWindows,
  createCalendarEvent,
  buildAddToCalendarUrl,
} = require('../lib/googleCalendar');
const { isSlotAllowedBySchedule, invalidateTherapistSlotsCache } = require('../lib/therapistSlots');
const { formatSessionId } = require('../lib/payouts');
const { logBookingEvent, getBookingEvents } = require('../lib/bookingHistory');
const {
  normalizeClientCategory,
  getPricingSettingsMap,
  computeTherapyFeePaise,
  verifyBookingInvite,
} = require('../lib/pricing');
const {
  isDailyConfigured,
  isDailyUrl,
  extractDailyRoomName,
  createDailyRoom,
  createDailyMeetingToken,
  unlockDailyRoomNow,
  deleteDailyRoom,
} = require('../lib/dailyVideo');

async function enrichWithTherapists(bookings) {
  if (!bookings || !bookings.length) return [];
  const therapistIds = [...new Set(bookings.map((b) => b.therapistId).filter(Boolean))];
  if (!therapistIds.length) return bookings;

  const therapists = await prisma.therapist.findMany({
    where: { id: { in: therapistIds } },
    select: { id: true, name: true, slug: true, photoUrl: true, credentials: true },
  });
  const map = new Map(therapists.map((t) => [t.id, t]));

  return bookings.map((b) => ({
    ...b,
    therapist: map.get(b.therapistId) || null,
  }));
}

// ─── Eligibility check: free 15-min call completed with this therapist OR valid invite link ─
router.get('/eligibility', authenticate, async (req, res, next) => {
  try {
    const { therapistId, therapistSlug, invite } = req.query || {};
    const therapist = therapistId
      ? await prisma.therapist.findUnique({ where: { id: String(therapistId) } })
      : therapistSlug
        ? await prisma.therapist.findUnique({ where: { slug: String(therapistSlug) } })
        : null;
    if (!therapist) return res.status(404).json({ message: 'Therapist not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const isAdmin = ['ADMIN', 'OWNER'].includes(role);
    const completedDiscovery = await prisma.booking.findFirst({
      where: {
        userId: req.user.id,
        therapistId: therapist.id,
        type: 'discovery',
        status: { in: ['completed', 'COMPLETED'] },
      },
      select: { id: true },
    });
    const hasCompletedDiscovery = Boolean(completedDiscovery);
    const validInvite = Boolean(invite && verifyBookingInvite(String(invite), therapist.id, req.user?.email));
    const pricing = await getPricingSettingsMap();

    res.set('Cache-Control', 'no-store');
    res.json({
      therapistId: therapist.id,
      therapistSlug: therapist.slug,
      eligibleForFullSession: Boolean(hasCompletedDiscovery || validInvite || isAdmin),
      hasCompletedDiscovery,
      validInvite,
      discoveryEnabled: Boolean(therapist.discoveryEnabled),
      baseFeePaise: therapist.feePaise ?? null,
      sessionMinutes: therapist.sessionMinutes ?? null,
      pricing,
    });
  } catch (err) { next(err); }
});

// ─── Create booking (Redis mutex + PostgreSQL unique partial index = zero double-booking) ─
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { therapistSlug, startsAt, type, customerPhone, clientCategory, inviteToken } = req.body;
    if (!therapistSlug || !startsAt) return res.status(400).json({ message: 'therapistSlug and startsAt required.' });

    const therapist = await prisma.therapist.findUnique({ where: { slug: therapistSlug } });
    if (!therapist || !therapist.active) return res.status(404).json({ message: 'Therapist not found.' });

    const isDiscovery = type === 'discovery';
    const role = String(req.user.role || '').toUpperCase();
    const isAdmin = ['ADMIN', 'OWNER'].includes(role);

    if (!isDiscovery && !isAdmin) {
      const completedDiscovery = await prisma.booking.findFirst({
        where: {
          userId: req.user.id,
          therapistId: therapist.id,
          type: 'discovery',
          status: { in: ['completed', 'COMPLETED'] },
        },
        select: { id: true },
      });
      const validInvite = Boolean(inviteToken && verifyBookingInvite(String(inviteToken), therapist.id, req.user?.email));
      if (!completedDiscovery && !validInvite) {
        return res.status(403).json({
          code: 'DISCOVERY_REQUIRED',
          message: 'Please complete a free 15-minute matching call with this therapist first to unlock full sessions.',
        });
      }
    }

    if (!isDiscovery && (!therapist.feePaise || Number(therapist.feePaise) <= 0)) {
      return res.status(400).json({
        code: 'FEE_NOT_CONFIGURED',
        message: 'Session fee is not configured for this therapist yet. Please contact support.',
      });
    }

    const durationMins = isDiscovery ? 15 : (therapist.sessionMinutes || 50);
    const start = new Date(startsAt);
    const minLeadMs = process.env.ALLOW_IMMEDIATE_TEST_SLOT !== 'false' ? -60_000 : 30 * 60_000;
    if (Number.isNaN(start.getTime()) || start.getTime() < Date.now() + minLeadMs) {
      return res.status(400).json({ code: 'PAST_SLOT', message: 'This date or time has already passed. Please select a valid future slot.' });
    }
    const end = new Date(start.getTime() + durationMins * 60000);
    const pricingMap = await getPricingSettingsMap();
    const normalizedCategory = normalizeClientCategory(clientCategory);
    const feeCalc = isDiscovery
      ? { baseFeePaise: 0, finalFeePaise: therapist.discoveryFeePaise || 0, category: normalizedCategory, adjustmentPct: 0 }
      : computeTherapyFeePaise(therapist.feePaise || 0, normalizedCategory, pricingMap);
    const amountPaise = feeCalc.finalFeePaise;

    // Atomic distributed lock on this therapist + slot prevents concurrent double-booking
    const slotLockKey = `lock:slot:${therapist.id}:${start.toISOString()}`;
    const lockToken = await acquireLock(slotLockKey, 15);
    if (!lockToken) {
      return res.status(409).json({
        code: 'SLOT_ALREADY_BOOKED',
        message: 'This slot is currently being booked by another customer. Please choose another available time.',
      });
    }

    try {
      // Verify slot is still in therapist's live weekly availability and not on a Day Off
      const schedCheck = await isSlotAllowedBySchedule(therapist.id, start);
      if (!schedCheck.allowed) {
        return res.status(409).json({
          code: 'SLOT_UNAVAILABLE',
          message: schedCheck.reason,
        });
      }

      // Auto-release stale unpaid pending holds (>10m) AND any prior unpaid hold by this same user on this therapist
      const holdCutoff = new Date(Date.now() - 10 * 60_000);
      await prisma.booking.updateMany({
        where: {
          therapistId: therapist.id,
          status: { in: ['PENDING', 'pending'] },
          paidAt: null,
          OR: [
            { createdAt: { lt: holdCutoff } },
            { userId: req.user.id },
          ],
        },
        data: { status: 'expired' },
      });

      // Conflict check in DB
      const conflict = await prisma.booking.findFirst({
        where: {
          therapistId: therapist.id,
          status: { in: ['PENDING', 'CONFIRMED', 'pending', 'confirmed'] },
          startsAt: { lt: end },
          endsAt: { gt: start },
        },
      });
      if (conflict) {
        return res.status(409).json({
          code: 'SLOT_ALREADY_BOOKED',
          message: 'This slot is already booked. Please choose another available time.',
        });
      }

      // Live Google Calendar FreeBusy conflict check (if configured)
      const gcalCheck = await getBusyWindows(therapist.googleCalendarId, start, end);
      if (gcalCheck.synced && gcalCheck.busy.some((b) => start.getTime() < b.end && end.getTime() > b.start)) {
        return res.status(409).json({
          code: 'SLOT_ALREADY_BOOKED',
          message: 'This slot was just taken on the therapist’s Google Calendar.',
        });
      }

      const summary = isDiscovery
        ? `Paniquill 15-min Discovery Call with ${therapist.name}`
        : `Paniquill Therapy Session with ${therapist.name}`;
      const initialStatus = amountPaise === 0 ? 'confirmed' : 'pending';

      // Create private Daily.co room (preferred: therapist=Host, client=Guest) or fallback to Google Calendar
      // ONLY for free (confirmed) bookings. Paid sessions create their room after payment verifies.
      let calEvent = null;
      let dailyRoom = null;
      if (initialStatus === 'confirmed') {
        if (isDailyConfigured()) {
          dailyRoom = await createDailyRoom({ startsAt: start, endsAt: end, isDiscovery });
        }
        if (!dailyRoom) {
          calEvent = await createCalendarEvent({
            calendarId: therapist.googleCalendarId,
            summary,
            description: `Private Paniquill session (${isDiscovery ? 'Free Discovery Call' : `${durationMins}-min Session`}). Restricted to therapist and booked client.`,
            startsAt: start,
            endsAt: end,
            attendeeEmails: [req.user?.email, therapist.email],
          });
        }
      }

      const meetingLink = initialStatus === 'confirmed'
        ? (dailyRoom?.roomUrl || calEvent?.meetingLink || therapist.meetingLink || null)
        : null;

      let booking;
      try {
        booking = await prisma.booking.create({
          data: {
            userId: req.user.id,
            therapistId: therapist.id,
            type: isDiscovery ? 'discovery' : 'session',
            startsAt: start,
            endsAt: end,
            clientCategory: feeCalc.category,
            amountPaise,
            status: initialStatus,
            meetingLink,
            customerPhone: customerPhone ? String(customerPhone).trim().slice(0, 32) : null,
          },
        });
        await logBookingEvent({
          bookingId: booking.id,
          eventType: 'BOOKING_CREATED',
          actorRole: 'CUSTOMER',
          actorName: req.user?.email || 'Customer',
          summary: `${isDiscovery ? 'Free 15-min discovery call' : 'Full session'} booked (${feeCalc.category}${!isDiscovery && feeCalc.adjustmentPct ? ` ${feeCalc.adjustmentPct > 0 ? '+' : ''}${feeCalc.adjustmentPct}%` : ''}) · ₹${(amountPaise / 100).toLocaleString('en-IN')}.`,
          meta: { clientCategory: feeCalc.category, baseFeePaise: feeCalc.baseFeePaise, adjustmentPct: feeCalc.adjustmentPct, amountPaise },
        });
      } catch (dbErr) {
        if (dbErr.code === 'P2002') {
          return res.status(409).json({
            code: 'SLOT_ALREADY_BOOKED',
            message: 'This slot was just booked by another customer. Please choose another available time.',
          });
        }
        throw dbErr;
      }

      // Notify customer (Email from noreply@ + WhatsApp) & therapist when booking is confirmed immediately
      if (initialStatus === 'confirmed') {
        const whenIst = start.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
        if (req.user?.email) {
          sendBookingConfirmation({ to: req.user.email, booking: { ...booking, therapist }, therapistName: therapist.name }).catch(() => { });
        }
        if (booking.customerPhone) {
          sendWhatsAppMessage(
            booking.customerPhone,
            `Paniquill: Your session with ${therapist.name} is confirmed for ${whenIst} IST.${meetingLink ? ` Join link: ${meetingLink}` : ''}`
          ).catch(() => { });
        }
        if (therapist.email) {
          sendMail({
            to: therapist.email,
            subject: `New Session Booked — ${whenIst} IST`,
            text: `Hi ${therapist.name},\n\nA new ${booking.type} session has been booked for ${whenIst} IST.\nClient: ${req.user?.email || 'Paniquill Member'}\n${meetingLink ? `Google Meet: ${meetingLink}\n` : ''}\nView in your Therapist Portal.`,
          }).catch(() => { });
        }
        enqueue('alerts', 'booking_confirmed', {
          channel: 'orders',
          title: `Therapy Slot Booked — ${therapist.name}`,
          message: `${req.user?.email || 'Customer'} booked ${whenIst} IST`,
        }).catch(() => { });
      }

      const googleCalendarUrl = buildAddToCalendarUrl({
        title: summary,
        details: meetingLink ? `Join video call: ${meetingLink}` : 'Join the video call from your Paniquill account once payment is completed.',
        startsAt: start,
        endsAt: end,
        location: meetingLink || 'Online Video Session (Paniquill)',
      });

      await invalidateTherapistSlotsCache(therapist.slug);
      res.status(201).json({
        ...booking,
        calendarEventId: calEvent?.eventId || null,
        googleCalendarUrl,
      });
    } finally {
      await releaseLock(slotLockKey, lockToken).catch(() => { });
    }
  } catch (err) { next(err); }
});

// ─── Get user's bookings ──────────────────────────────────────────────────────
router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.id },
      orderBy: { startsAt: 'desc' },
    });
    const enriched = await enrichWithTherapists(bookings);
    res.json(enriched.map((b) => ({
      ...b,
      canCancel: ['confirmed', 'CONFIRMED'].includes(b.status) && new Date(b.startsAt) > new Date(Date.now() + 24 * 60 * 60 * 1000),
      freeCancel: ['confirmed', 'CONFIRMED'].includes(b.status) && new Date(b.startsAt) > new Date(Date.now() + 48 * 60 * 60 * 1000),
      // Before start time: customer can reschedule. Once started/passed: ONLY unlocked when therapist clicks "Allow Reschedule" (paid_needs_reschedule).
      canReschedule:
        String(b.status || '').toLowerCase() === 'paid_needs_reschedule' ||
        (['confirmed', 'CONFIRMED'].includes(b.status) && new Date(b.startsAt) > new Date()),
    })));
  } catch (err) { next(err); }
});

// ─── Customer / Admin Reschedule (blocks completed & past slots, updates Daily room, sends branded emails) ─
router.post('/:id/reschedule', authenticate, async (req, res, next) => {
  try {
    const { newStartsAt } = req.body || {};
    if (!newStartsAt) return res.status(400).json({ message: 'newStartsAt is required.' });

    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Access denied.' });

    const curStatus = String(booking.status || '').toLowerCase();
    if (curStatus === 'completed') {
      return res.status(400).json({ code: 'SESSION_COMPLETED', message: 'Completed sessions cannot be rescheduled.' });
    }
    if (!['confirmed', 'pending', 'paid_needs_reschedule'].includes(curStatus)) {
      return res.status(400).json({ message: 'Only active, uncompleted bookings can be rescheduled.' });
    }
    // Block rescheduling once the session start time has passed unless the therapist explicitly unlocked it
    if (!isAdmin && curStatus !== 'paid_needs_reschedule' && new Date(booking.startsAt).getTime() <= Date.now()) {
      return res.status(400).json({
        code: 'RESCHEDULE_APPROVAL_REQUIRED',
        message: 'This session time has already started/passed. Please ask your therapist to unlock rescheduling from their portal.',
      });
    }

    const nextStart = new Date(newStartsAt);
    const minLeadMs = process.env.ALLOW_IMMEDIATE_TEST_SLOT !== 'false' ? -60_000 : 30 * 60 * 1000;
    if (Number.isNaN(nextStart.getTime()) || nextStart.getTime() < Date.now() + minLeadMs) {
      return res.status(400).json({ code: 'PAST_SLOT', message: 'This date or time has already passed. Please choose a valid future time slot.' });
    }
    const durationMs = Math.max(15 * 60_000, new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime());
    const nextEnd = new Date(nextStart.getTime() + durationMs);

    // Strictly check therapist's real availability & days off
    const schedCheck = await isSlotAllowedBySchedule(booking.therapistId, nextStart);
    if (!schedCheck.allowed) {
      return res.status(409).json({ code: 'SLOT_UNAVAILABLE', message: schedCheck.reason });
    }

    const slotLockKey = `lock:slot:${booking.therapistId}:${nextStart.toISOString()}`;
    const locked = await acquireLock(slotLockKey, 15);
    if (!locked) {
      return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'The selected new slot is currently being booked.' });
    }

    let updated;
    let therapist;
    try {
      const conflict = await prisma.booking.findFirst({
        where: {
          id: { not: booking.id },
          therapistId: booking.therapistId,
          status: { in: ['PENDING', 'CONFIRMED', 'pending', 'confirmed'] },
          startsAt: { lt: nextEnd },
          endsAt: { gt: nextStart },
        },
      });
      if (conflict) {
        return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'This slot is already booked. Please pick another time.' });
      }

      // Refresh Daily.co room with new start/end window if Daily is configured
      let nextMeetingLink = booking.meetingLink || null;
      if (isDailyConfigured()) {
        const freshRoom = await createDailyRoom({
          bookingId: booking.id,
          startsAt: nextStart,
          endsAt: nextEnd,
          isDiscovery: booking.type === 'discovery',
        });
        if (freshRoom?.roomUrl) {
          if (isDailyUrl(booking.meetingLink)) deleteDailyRoom(booking.meetingLink).catch(() => { });
          nextMeetingLink = freshRoom.roomUrl;
        }
      }

      try {
        updated = await prisma.booking.update({
          where: { id: booking.id },
          data: {
            startsAt: nextStart,
            endsAt: nextEnd,
            status: curStatus === 'paid_needs_reschedule' ? 'confirmed' : booking.status,
            meetingLink: nextMeetingLink,
            rescheduleCount: { increment: 1 },
            rescheduledAt: new Date(),
            remind24Sent: false,
            remind1Sent: false,
            remind15mSent: false,
          },
        });
      } catch (dbErr) {
        if (dbErr.code === 'P2002') {
          return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'This slot was just booked. Please pick another time.' });
        }
        throw dbErr;
      }

      therapist = await prisma.therapist.findUnique({ where: { id: booking.therapistId } });
      // Immediately release old slot & reserve new slot in Redis cache
      await invalidateTherapistSlotsCache(therapist?.slug);
    } finally {
      await releaseLock(slotLockKey, locked).catch(() => { });
    }

    const oldWhenIst = new Date(booking.startsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
    const whenIst = nextStart.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
    const sessionCode = formatSessionId(booking.id);
    const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');

    await logBookingEvent({
      bookingId: booking.id,
      eventType: 'RESCHEDULED',
      actorRole: isAdmin ? 'ADMIN' : 'CUSTOMER',
      actorName: isAdmin ? (req.user?.email || 'Admin') : (booking.user?.name || req.user?.email || 'Customer'),
      summary: `Rescheduled from ${oldWhenIst} IST → ${whenIst} IST (Reschedule #${updated.rescheduleCount || 1})`,
      meta: { oldStartsAt: booking.startsAt, newStartsAt: nextStart.toISOString(), rescheduleCount: updated.rescheduleCount || 1 },
    });
    const portalUrl = (process.env.THERAPIST_PORTAL_URL || 'http://localhost:3002').replace(/\/$/, '');
    const joinUrl = `${siteUrl}/account/orders#sessions`;
    const customerEmail = booking.user?.email || (isOwner ? req.user?.email : null);
    const customerName = booking.user?.name || 'there';

    // Branded professional HTML email to Customer
    if (customerEmail) {
      sendTemplatedEmail('booking_rescheduled', {
        from: FROM_NOREPLY,
        to: customerEmail,
        vars: {
          name: customerName,
          therapistName: therapist?.name || 'your Paniquill therapist',
          dateTimeIst: whenIst,
          joinUrl,
        },
      }).catch(() => { });
    }
    if (updated.customerPhone) {
      sendWhatsAppMessage(
        updated.customerPhone,
        `Paniquill (${sessionCode}): Your session with ${therapist?.name || 'your therapist'} has been rescheduled to ${whenIst} IST. Join from: ${joinUrl}`
      ).catch(() => { });
    }
    // Notify Therapist of exact schedule change (old -> new time)
    if (therapist?.email) {
      sendMail({
        from: FROM_NOREPLY,
        to: therapist.email,
        subject: `Session ${sessionCode} Rescheduled — ${whenIst} IST`,
        text: `Hi ${therapist.name},\n\nSession ${sessionCode} with ${customerName} has been rescheduled.\nPrevious Time: ${oldWhenIst} IST (now released & available)\nNew Time: ${whenIst} IST\n\nManage your schedule & start as Host in your Therapist Portal: ${portalUrl}/sessions\n\nWarm regards,\nPaniquill Therapy Care`,
      }).catch(() => { });
    }

    res.json({ ok: true, booking: updated, sessionCode, message: `Session ${sessionCode} rescheduled to ${whenIst} IST. Previous slot is now available again.` });
  } catch (err) { next(err); }
});

// ─── Cancel booking ───────────────────────────────────────────────────────────
router.post('/:id/cancel', authenticate, async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Access denied.' });

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: role === 'USER' ? 'user' : 'admin',
      },
    });
    const t = await prisma.therapist.findUnique({ where: { id: booking.therapistId }, select: { slug: true } });
    if (isDailyUrl(booking.meetingLink)) deleteDailyRoom(booking.meetingLink).catch(() => { });
    await invalidateTherapistSlotsCache(t?.slug);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Customer: Join Video Session (mints signed Daily.co Guest token; therapist is Host) ─
router.get('/:id/join', authenticate, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Access denied.' });

    const st = String(booking.status || '').toLowerCase();
    if (['cancelled', 'expired', 'pending', 'payment_failed'].includes(st)) {
      return res.status(400).json({ message: 'This session is not confirmed or paid yet.' });
    }
    if (booking.type !== 'discovery' && Number(booking.amountPaise || 0) > 0 && !booking.paidAt && !isAdmin) {
      return res.status(402).json({ message: 'Payment is required before joining this therapy session.' });
    }

    const therapist = await prisma.therapist.findUnique({
      where: { id: booking.therapistId },
      select: { name: true, meetingLink: true },
    });

    let roomUrl = booking.meetingLink || null;
    // Upgrade legacy or link-less bookings to a private Daily room on-the-fly once DAILY_API_KEY is active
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

    const pendingExtension = await cacheGet(`booking:ext:${booking.id}`).catch(() => null);
    const admittedInfo = await cacheGet(`booking:admit:${booking.id}`).catch(() => null);
    const admitted = Boolean(admittedInfo);
    const sessionCode = formatSessionId(booking.id);

    // Waiting-room gate: customer cannot receive the Daily video token until therapist clicks "Admit Client"
    if (!admitted) {
      const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true, email: true } });
      await cacheSet(
        `booking:waiting:${booking.id}`,
        { name: user?.name || user?.email || 'Client', at: new Date().toISOString() },
        90
      ).catch(() => { });
      return res.json({
        provider: isDailyConfigured() && isDailyUrl(roomUrl) ? 'daily' : 'external',
        role: 'guest',
        admitted: false,
        waitingForTherapist: true,
        bookingId: booking.id,
        sessionCode,
        status: booking.status,
        type: booking.type,
        sessionMinutes: booking.type === 'discovery' ? 15 : (therapist?.sessionMinutes || 50),
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        therapistName: therapist?.name || 'Therapist',
        pendingExtension,
      });
    }

    // Record first customer join timestamp once admitted
    await prisma.$executeRaw`
      UPDATE bookings
      SET "customerJoinedAt" = COALESCE("customerJoinedAt", NOW())
      WHERE id = ${booking.id}::uuid
    `.catch(() => { });
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'CUSTOMER_JOINED',
      actorRole: 'CUSTOMER',
      actorName: req.user?.email || 'Customer',
      summary: 'Customer entered the live private video session room.',
    });

    if (isDailyConfigured() && isDailyUrl(roomUrl)) {
      const roomName = extractDailyRoomName(roomUrl);
      const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true, email: true } });
      const tok = await createDailyMeetingToken({
        roomName,
        roomUrl,
        userName: user?.name || user?.email || 'Paniquill Client',
        isOwner: false,
        endsAt: booking.endsAt,
      });
      if (!tok) return res.status(502).json({ message: 'Could not generate session join token. Please try again.' });
      return res.json({
        provider: 'daily',
        role: 'guest',
        admitted: true,
        waitingForTherapist: false,
        bookingId: booking.id,
        sessionCode,
        status: booking.status,
        type: booking.type,
        sessionMinutes: booking.type === 'discovery' ? 15 : (therapist?.sessionMinutes || 50),
        joinUrl: tok.joinUrl,
        roomUrl,
        startsAt: booking.startsAt,
        endsAt: booking.endsAt,
        therapistName: therapist?.name || 'Therapist',
        pendingExtension,
      });
    }

    const fallback = roomUrl || therapist?.meetingLink || null;
    if (!fallback) return res.status(404).json({ message: 'Video link is not ready yet. Please check back shortly.' });
    res.json({
      provider: 'external',
      role: 'guest',
      admitted: true,
      waitingForTherapist: false,
      bookingId: booking.id,
      sessionCode,
      status: booking.status,
      type: booking.type,
      sessionMinutes: booking.type === 'discovery' ? 15 : (therapist?.sessionMinutes || 50),
      joinUrl: fallback,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      therapistName: therapist?.name || 'Therapist',
      pendingExtension,
    });
  } catch (err) { next(err); }
});

// ─── Therapist / Admin: Admit Client into Video Room (unlocks Daily nbf immediately even if early) ─
router.post('/:id/admit', authenticate, requireRole('THERAPIST', 'ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const therapist = await prisma.therapist.findUnique({ where: { id: booking.therapistId } });
    if (role === 'THERAPIST' && (!therapist || therapist.userId !== req.user.id)) {
      return res.status(403).json({ message: 'You can only admit clients into your own sessions.' });
    }

    const st = String(booking.status || '').toLowerCase();
    if (['cancelled', 'completed', 'expired'].includes(st)) {
      return res.status(400).json({ message: 'Completed or cancelled sessions cannot be started.' });
    }

    if (booking.meetingLink && isDailyUrl(booking.meetingLink)) {
      await unlockDailyRoomNow(booking.meetingLink).catch(() => { });
    }

    const admitRecord = { admittedAt: new Date().toISOString(), by: therapist?.name || req.user?.email || 'Therapist' };
    await cacheSet(`booking:admit:${booking.id}`, admitRecord, 6 * 3600);

    logBookingEvent({
      bookingId: booking.id,
      eventType: 'CLIENT_ADMITTED',
      actorRole: role,
      actorName: therapist?.name || req.user?.email || 'Therapist',
      summary: `${therapist?.name || 'Therapist'} admitted the client into the live video room.`,
    });

    res.json({ ok: true, admitted: true, ...admitRecord });
  } catch (err) { next(err); }
});

// ─── Live session status poll (syncs timer & extension offers inside embedded video room) ─
router.get('/:id/live-status', authenticate, async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    let isAssignedTherapist = false;
    if (role === 'THERAPIST') {
      const t = await prisma.therapist.findFirst({ where: { userId: req.user.id }, select: { id: true } });
      isAssignedTherapist = Boolean(t && t.id === booking.therapistId);
    }
    if (!isOwner && !isAdmin && !isAssignedTherapist) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const [pendingExtension, admittedInfo, clientWaiting] = await Promise.all([
      cacheGet(`booking:ext:${booking.id}`).catch(() => null),
      cacheGet(`booking:admit:${booking.id}`).catch(() => null),
      cacheGet(`booking:waiting:${booking.id}`).catch(() => null),
    ]);
    if (isOwner && !admittedInfo) {
      await cacheSet(
        `booking:waiting:${booking.id}`,
        { name: req.user?.email || 'Client', at: new Date().toISOString() },
        90
      ).catch(() => { });
    }
    res.set('Cache-Control', 'no-store');
    res.json({
      bookingId: booking.id,
      sessionCode: formatSessionId(booking.id),
      status: booking.status,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      amountPaise: booking.amountPaise,
      admitted: Boolean(admittedInfo),
      clientWaiting: clientWaiting || null,
      pendingExtension,
    });
  } catch (err) { next(err); }
});

// ─── Complete Audit History Timeline for a Booking (Admin, Therapist, or Booking Owner) ─
router.get('/:id/history', authenticate, async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    let isAssignedTherapist = false;
    if (role === 'THERAPIST') {
      const t = await prisma.therapist.findFirst({ where: { userId: req.user.id }, select: { id: true } });
      isAssignedTherapist = Boolean(t && t.id === booking.therapistId);
    }
    if (!isOwner && !isAdmin && !isAssignedTherapist) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const events = await getBookingEvents(booking.id);
    res.set('Cache-Control', 'no-store');
    res.json({ bookingId: booking.id, sessionCode: formatSessionId(booking.id), events });
  } catch (err) { next(err); }
});

// ─── Complete Session Detail Page API (owner, assigned therapist, or admin) ───
router.get('/:id/detail', authenticate, async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const isOwner = booking.userId === req.user.id;
    const isAdmin = ['ADMIN', 'OWNER', 'STAFF'].includes(role);
    let isAssignedTherapist = false;
    if (role === 'THERAPIST') {
      const t = await prisma.therapist.findFirst({ where: { userId: req.user.id }, select: { id: true } });
      isAssignedTherapist = Boolean(t && t.id === booking.therapistId);
    }
    if (!isOwner && !isAdmin && !isAssignedTherapist) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const [therapist, paymentAttempts, events] = await Promise.all([
      prisma.therapist.findUnique({
        where: { id: booking.therapistId },
        select: {
          id: true,
          name: true,
          slug: true,
          photoUrl: true,
          credentials: true,
          qualifications: true,
          city: true,
          sessionMode: true,
          sessionMinutes: true,
          showPrice: true,
          feePaise: true,
        },
      }),
      prisma.paymentAttempt.findMany({
        where: { referenceId: booking.id },
        orderBy: { createdAt: 'desc' },
      }).catch(() => []),
      getBookingEvents(booking.id),
    ]);

    const st = String(booking.status || '').toLowerCase();
    const canReschedule =
      st === 'paid_needs_reschedule' ||
      (st === 'confirmed' && new Date(booking.startsAt).getTime() > Date.now());

    res.set('Cache-Control', 'no-store');
    res.json({
      booking,
      therapist,
      paymentAttempts,
      events,
      canReschedule,
      sessionCode: formatSessionId(booking.id),
    });
  } catch (err) { next(err); }
});

// ─── Therapist / Admin: Request Paid Session Extension (shares pay link + live in-call offer) ─
router.post('/:id/extend/request', authenticate, requireRole('THERAPIST', 'ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    const role = String(req.user.role || '').toUpperCase();
    const therapist = await prisma.therapist.findUnique({ where: { id: booking.therapistId } });
    if (role === 'THERAPIST' && (!therapist || therapist.userId !== req.user.id)) {
      return res.status(403).json({ message: 'You can only extend your own sessions.' });
    }

    const st = String(booking.status || '').toLowerCase();
    if (['cancelled', 'completed', 'expired'].includes(st)) {
      return res.status(400).json({ message: 'Completed or cancelled sessions cannot be extended.' });
    }

    const extraMinutes = Math.max(5, Math.min(120, parseInt(req.body?.extraMinutes, 10) || 15));
    const baseMins = Math.max(15, therapist?.sessionMinutes || 50);
    const baseFeePaise = therapist?.feePaise || booking.amountPaise || 0;
    const defaultPaise = Math.max(100, Math.round((baseFeePaise / baseMins) * extraMinutes));
    const amountPaise = req.body?.amountPaise !== undefined
      ? Math.max(100, parseInt(req.body.amountPaise, 10) || defaultPaise)
      : defaultPaise;

    const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
    const payUrl = `${siteUrl}/session/${booking.id}?extend=1`;
    const extension = {
      id: `ext_${Date.now()}`,
      bookingId: booking.id,
      extraMinutes,
      amountPaise,
      payUrl,
      requestedBy: therapist?.name || 'Therapist',
      createdAt: new Date().toISOString(),
    };

    await cacheSet(`booking:ext:${booking.id}`, extension, 2 * 3600);
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'EXTENSION_REQUESTED',
      actorRole: role,
      actorName: therapist?.name || req.user?.email || 'Therapist',
      summary: `Offered +${extraMinutes} min session extension (₹${(amountPaise / 100).toLocaleString('en-IN')}).`,
      meta: { extraMinutes, amountPaise },
    });

    if (booking.user?.email) {
      const amountLabel = `₹${(amountPaise / 100).toLocaleString('en-IN')}`;
      const sessionCode = formatSessionId(booking.id);
      sendMail({
        from: `"Paniquill Therapy" <${process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com'}>`,
        to: booking.user.email,
        subject: `Extend your session (+${extraMinutes} min) with ${therapist?.name || 'your therapist'} — Paniquill`,
        html: `<!doctype html><html><body style="margin:0;padding:24px;background:#faf7f4;font-family:system-ui,-apple-system,sans-serif;color:#122640"><div style="max-width:540px;margin:0 auto;background:#fff;border:1px solid #e9dfd5;border-radius:18px;overflow:hidden"><div style="background:#24192a;padding:22px 26px;color:#fff"><strong style="letter-spacing:0.14em;font-size:12px">PANIQUILL THERAPY</strong><h2 style="margin:8px 0 0;font-weight:500;font-size:20px">Session Extension Request (+${extraMinutes} min)</h2></div><div style="padding:24px 26px;line-height:1.6;font-size:15px"><p style="margin:0 0 14px">Hi ${booking.user.name || 'there'},</p><p style="margin:0 0 16px"><strong>${therapist?.name || 'Your therapist'}</strong> has offered to extend your ongoing session (<code>${sessionCode}</code>) by <strong>${extraMinutes} minutes</strong> for <strong>${amountLabel}</strong>.</p><p style="margin:0 0 20px"><a href="${payUrl}" style="display:inline-block;background:#122640;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px">Pay ${amountLabel} &amp; Extend Session →</a></p><p style="margin:0;font-size:13px;color:#64748b">Once payment completes, your video room and countdown timer extend automatically without disconnecting your call.</p></div></div></body></html>`,
        text: `Hi ${booking.user.name || 'there'},\n\n${therapist?.name || 'Your therapist'} offered to extend your session (${sessionCode}) by ${extraMinutes} minutes (${amountLabel}).\nPay & extend here: ${payUrl}`,
      }).catch(() => { });
    }

    res.status(201).json({ ok: true, extension, payUrl });
  } catch (err) { next(err); }
});

// ─── Update booking (Meeting link, status, reopen completed if payout not yet released) ─
router.patch('/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF', 'THERAPIST'), async (req, res, next) => {
  try {
    const role = String(req.user.role || '').toUpperCase();
    const existing = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ message: 'Booking not found.' });

    let actorName = req.user?.email || role;
    if (role === 'THERAPIST') {
      const myTherapist = await prisma.therapist.findFirst({ where: { userId: req.user.id } });
      if (!myTherapist || existing.therapistId !== myTherapist.id) {
        return res.status(403).json({ message: 'Therapists can only update their own bookings.' });
      }
      actorName = myTherapist.name || actorName;
    }

    const { meetingLink, status } = req.body;
    const data = {};
    if (meetingLink !== undefined) data.meetingLink = meetingLink;

    const prevStatus = String(existing.status || '').toLowerCase();
    let nextStatus = null;
    if (status !== undefined) {
      nextStatus = String(status).trim().toLowerCase();
      const ALLOWED = ['confirmed', 'completed', 'paid_needs_reschedule', 'cancelled'];
      if (!ALLOWED.includes(nextStatus)) {
        return res.status(400).json({ message: `Invalid status "${status}". Allowed: ${ALLOWED.join(', ')}` });
      }
      // Protect financial audit ledger: never reopen a session whose payout was already released (PAID)
      if (prevStatus === 'completed' && nextStatus !== 'completed') {
        const paidRows = await prisma.$queryRaw`
          SELECT id, status FROM therapist_payouts
          WHERE "bookingId" = ${existing.id}::uuid AND status = 'RELEASED'
          LIMIT 1
        `.catch(() => []);
        if (paidRows && paidRows.length > 0) {
          return res.status(400).json({
            code: 'PAYOUT_ALREADY_RELEASED',
            message: 'Cannot change status because the therapist payout for this session has already been released (PAID).',
          });
        }
      }
      data.status = nextStatus;
    }

    const booking = await prisma.booking.update({
      where: { id: req.params.id },
      data,
    });

    if (nextStatus && nextStatus !== prevStatus) {
      const therapist = await prisma.therapist.findUnique({ where: { id: existing.therapistId }, select: { slug: true } });
      if (therapist?.slug) await invalidateTherapistSlotsCache(therapist.slug).catch(() => { });
      logBookingEvent({
        bookingId: existing.id,
        eventType: 'STATUS_CHANGED',
        actorRole: role,
        actorName,
        summary: `Session status changed from ${prevStatus} → ${nextStatus}.`,
        meta: { prevStatus, nextStatus },
      });
    }

    res.json(booking);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Booking not found.' });
    next(err);
  }
});

// ─── Admin: all bookings ──────────────────────────────────────────────────────
router.get('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const where = {};
    if (req.query.status && req.query.status !== 'ALL') {
      const s = req.query.status.toLowerCase();
      where.status = { in: [s, s.toUpperCase()] };
    }

    const [items, total] = await prisma.$transaction([
      prisma.booking.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true } } },
        skip,
        take,
        orderBy: { startsAt: 'desc' },
      }),
      prisma.booking.count({ where }),
    ]);

    const enriched = await enrichWithTherapists(items);
    const ids = enriched.map((b) => b.id);
    const extraMap = new Map();
    if (ids.length) {
      const extraRows = await prisma.$queryRaw`
        SELECT b.id::text AS id, b."therapistJoinedAt", b."customerJoinedAt", b."sessionEndedAt",
               b."actualDurationMins", b."attendanceStatus", b."resolutionType", b."resolutionNote",
               tp.status AS "payoutStatus", tp."payoutCycle", tp."netPaise" AS "payoutNetPaise",
               tp."scheduledReleaseAt", tp."releasedAt", tp.utr AS "payoutUtr"
        FROM bookings b
        LEFT JOIN therapist_payouts tp ON tp."bookingId" = b.id
        WHERE b.id::text = ANY(${ids}::text[])
      `.catch(() => []);
      for (const r of extraRows || []) extraMap.set(r.id, r);
    }

    res.json({
      items: enriched.map((b) => ({
        ...b,
        sessionCode: formatSessionId(b.id),
        ...(extraMap.get(b.id) || {}),
      })),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) { next(err); }
});

// ─── Rebook a PAID booking whose original slot was taken during checkout (zero extra charge) ─
router.post('/:id/rebook-paid', authenticate, async (req, res, next) => {
  try {
    const { startsAt } = req.body;
    if (!startsAt) return res.status(400).json({ message: 'Please select a new time slot (startsAt).' });

    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    if (!booking.paidAt || String(booking.status).toLowerCase() !== 'paid_needs_reschedule') {
      return res.status(400).json({ message: 'Only paid bookings awaiting a new slot can use this recovery flow.' });
    }

    const therapist = await prisma.therapist.findUnique({ where: { id: booking.therapistId } });
    if (!therapist || !therapist.active) return res.status(404).json({ message: 'Therapist not found.' });

    const nextStart = new Date(startsAt);
    if (Number.isNaN(nextStart.getTime()) || nextStart.getTime() < Date.now() + 5 * 60_000) {
      return res.status(400).json({ message: 'Please select a valid future slot.' });
    }
    const durationMs = Math.max(15 * 60_000, new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime());
    const nextEnd = new Date(nextStart.getTime() + durationMs);

    const lockKey = `lock:slot:${booking.therapistId}:${nextStart.toISOString()}`;
    const lockToken = await acquireLock(lockKey, 15);
    if (!lockToken) {
      return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'This slot is currently being reserved. Please choose another time.' });
    }

    try {
      const clash = await prisma.booking.findFirst({
        where: {
          id: { not: booking.id },
          therapistId: booking.therapistId,
          status: { in: ['PENDING', 'CONFIRMED', 'pending', 'confirmed'] },
          startsAt: { lt: nextEnd },
          endsAt: { gt: nextStart },
        },
      });
      if (clash) {
        return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'That slot is already booked. Please choose another available time.' });
      }

      const gcalCheck = await getBusyWindows(therapist.googleCalendarId, nextStart, nextEnd);
      if (gcalCheck.synced && gcalCheck.busy.some((b) => nextStart.getTime() < b.end && nextEnd.getTime() > b.start)) {
        return res.status(409).json({ code: 'SLOT_ALREADY_BOOKED', message: 'That slot is busy on the therapist’s Google Calendar.' });
      }

      const summary = `Paniquill Therapy Session with ${therapist.name}`;
      let meetingLink = null;
      if (isDailyConfigured()) {
        const room = await createDailyRoom({
          bookingId: booking.id,
          startsAt: nextStart,
          endsAt: nextEnd,
          isDiscovery: booking.type === 'discovery',
        });
        meetingLink = room?.roomUrl || null;
      }
      let calendarEventId = null;
      if (!meetingLink) {
        const calEvent = await createCalendarEvent({
          calendarId: therapist.googleCalendarId,
          summary,
          description: `Private Paniquill session (Recovered paid booking ${booking.paymentRef || booking.id}). Restricted to therapist and booked client.`,
          startsAt: nextStart,
          endsAt: nextEnd,
          attendeeEmails: [req.user?.email, therapist.email],
        });
        meetingLink = calEvent?.meetingLink || therapist.meetingLink || null;
        calendarEventId = calEvent?.eventId || null;
      }

      const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          startsAt: nextStart,
          endsAt: nextEnd,
          status: 'confirmed',
          meetingLink,
          rescheduledAt: new Date(),
        },
      });

      await invalidateTherapistSlotsCache(therapist.slug);
      const whenIst = nextStart.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
      if (req.user?.email) {
        sendBookingConfirmation({ to: req.user.email, booking: { ...updated, therapist }, therapistName: therapist.name }).catch(() => { });
      }
      if (therapist.email) {
        sendMail({
          to: therapist.email,
          subject: `New Session Booked — ${whenIst} IST`,
          text: `Hi ${therapist.name},\n\nA paid therapy session has been confirmed for ${whenIst} IST.\nClient: ${req.user?.email || 'Paniquill Member'}\n${meetingLink ? `Google Meet: ${meetingLink}\n` : ''}\nView in your Therapist Portal.`,
        }).catch(() => { });
      }

      res.json({ ok: true, booking: updated, calendarEventId });
    } finally {
      await releaseLock(lockKey, lockToken).catch(() => { });
    }
  } catch (err) { next(err); }
});

module.exports = router;
