'use strict';
const prisma = require('../prisma');
const { getBusyWindows } = require('./googleCalendar');
const { cacheGet, cacheSet, cacheDelPrefix } = require('./redis');

const HOUR = 3_600_000;
const IST_OFFSET = 330 * 60_000;
const MIN_NOTICE_HOURS = 2;
const HORIZON_DAYS = 21;
// shortcut: temporary immediate test slot for live QA; set ALLOW_IMMEDIATE_TEST_SLOT=false in Render or remove before launch
const ALLOW_IMMEDIATE_TEST_SLOT = process.env.ALLOW_IMMEDIATE_TEST_SLOT !== 'false';

function istParts(d) {
  const t = new Date(d.getTime() + IST_OFFSET);
  const p = (n) => String(n).padStart(2, '0');
  return {
    date: `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`,
    weekday: t.getUTCDay(),
    time: `${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`,
  };
}

function istMoment(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET);
}

/**
 * Compute real-time available slots for a therapist from PostgreSQL (availability + days off + bookings)
 * and Google Calendar FreeBusy, cached in Redis under `cache:slots:<slug>:<type>` (60s TTL).
 * Instantly invalidated whenever the therapist changes availability, days off, profile, or bookings.
 */
async function getTherapistSlots(therapist, { type = 'session', skipCache = false } = {}) {
  const slotType = type === 'discovery' ? 'discovery' : 'session';
  const cacheKey = `cache:slots:${therapist.slug}:${slotType}`;

  if (!skipCache) {
    const cached = await cacheGet(cacheKey);
    if (cached) return cached;
  }

  const now = Date.now();
  const from = new Date(now);
  const to = new Date(now + (HORIZON_DAYS + 1) * 24 * HOUR);
  const holdCutoff = new Date(now - 10 * 60_000);
  const slotMinutes = slotType === 'discovery' ? 15 : (therapist.sessionMinutes || 50);

  const [av, off, busy, gcal] = await Promise.all([
    prisma.therapistAvailability.findMany({ where: { therapistId: therapist.id } }),
    prisma.therapistDayOff.findMany({ where: { therapistId: therapist.id } }),
    prisma.booking.findMany({
      where: {
        therapistId: therapist.id,
        startsAt: { gte: from },
        OR: [
          { status: { in: ['confirmed', 'completed', 'CONFIRMED', 'COMPLETED'] } },
          { status: { in: ['pending', 'PENDING'] }, createdAt: { gte: holdCutoff } },
        ],
      },
      select: { startsAt: true, endsAt: true },
    }),
    getBusyWindows(therapist.googleCalendarId, from, to),
  ]);

  // Strictly use the therapist's saved weekly availability — never fabricate default slots when all days are off.
  const byDay = new Map(av.map((a) => [a.weekday, Array.isArray(a.times) ? a.times : []]));

  const offSet = new Set(off.map((o) => o.date));
  const busyIntervals = [
    ...busy.map((b) => ({
      start: new Date(b.startsAt).getTime(),
      end: b.endsAt
        ? new Date(b.endsAt).getTime()
        : new Date(b.startsAt).getTime() + (therapist.sessionMinutes || 50) * 60_000,
    })),
    ...(gcal?.busy || []),
  ];

  const overlapsBusy = (slotStartMs, slotEndMs) =>
    busyIntervals.some((b) => slotStartMs < b.end && slotEndMs > b.start);

  const days = [];
  const flatSlots = [];

  // Temporary QA immediate slot snapped to a fixed 15-min boundary (:00/:15/:30/:45) so it never jumps minute-by-minute while filling the form
  const hasAnyAvailability = av.some((a) => Array.isArray(a.times) && a.times.length > 0);
  if (ALLOW_IMMEDIATE_TEST_SLOT && hasAnyAvailability) {
    const STEP_MS = 15 * 60_000;
    const immMs = Math.ceil((now + 60_000) / STEP_MS) * STEP_MS;
    const immEndMs = immMs + slotMinutes * 60_000;
    const immParts = istParts(new Date(immMs));
    if (!offSet.has(immParts.date) && !overlapsBusy(immMs, immEndMs)) {
      const immIso = new Date(immMs).toISOString();
      flatSlots.push(immIso);
      days.push({ date: immParts.date, times: [{ time: immParts.time, startsAt: immIso, immediateTest: true }] });
    }
  }

  for (let i = 0; i <= HORIZON_DAYS; i++) {
    const probe = new Date(now + i * 24 * HOUR);
    const { date, weekday } = istParts(probe);
    if (offSet.has(date)) continue;

    const rawTimes = byDay.get(weekday) || [];
    const times = rawTimes
      .slice()
      .sort()
      .map((time) => ({ time, at: istMoment(date, time) }))
      .filter((x) => {
        const startMs = x.at.getTime();
        const endMs = startMs + slotMinutes * 60_000;
        return startMs >= now + MIN_NOTICE_HOURS * HOUR && x.at < to && !overlapsBusy(startMs, endMs);
      })
      .map((x) => {
        const iso = x.at.toISOString();
        flatSlots.push(iso);
        return { time: x.time, startsAt: iso };
      });

    if (times.length) {
      const existing = days.find((d) => d.date === date);
      if (existing) {
        for (const t of times) {
          if (!existing.times.some((e) => e.startsAt === t.startsAt)) existing.times.push(t);
        }
      } else {
        days.push({ date, times });
      }
    }
  }

  const result = {
    days,
    flatSlots,
    sessionMinutes: therapist.sessionMinutes || 50,
    feePaise: therapist.feePaise,
    discoveryEnabled: therapist.discoveryEnabled,
    timezone: 'Asia/Kolkata',
    calendarSynced: Boolean(gcal?.synced),
    calendarSource: gcal?.synced ? 'google_calendar' : 'schedule',
    updatedAt: new Date().toISOString(),
  };

  await cacheSet(cacheKey, result, ALLOW_IMMEDIATE_TEST_SLOT ? 20 : 60);
  return result;
}

/**
 * Verify that a requested slot is still allowed by the therapist's live weekly availability & days off.
 * Prevents stale browser tabs from booking a slot right after the therapist turned it off.
 */
async function isSlotAllowedBySchedule(therapistId, startsAtDate, { allowCustomTime = false } = {}) {
  const { date, weekday, time } = istParts(startsAtDate);
  const [dayOff, avRows] = await Promise.all([
    prisma.therapistDayOff.findUnique({
      where: { therapistId_date: { therapistId, date } },
      select: { id: true },
    }),
    prisma.therapistAvailability.findMany({
      where: { therapistId },
      select: { weekday: true, times: true },
    }),
  ]);
  if (dayOff) {
    return { allowed: false, reason: 'The therapist has marked this date as a day off. Please choose another date.' };
  }
  const hasAnyAvailability = avRows.some((r) => Array.isArray(r.times) && r.times.length > 0);
  if (allowCustomTime) {
    if (!hasAnyAvailability) {
      return { allowed: false, reason: 'This therapist has not opened availability yet.' };
    }
    return { allowed: true };
  }
  const diffMs = startsAtDate.getTime() - Date.now();
  if (ALLOW_IMMEDIATE_TEST_SLOT && hasAnyAvailability && diffMs >= -60_000 && diffMs <= 16 * 60_000) {
    return { allowed: true };
  }
  const row = avRows.find((r) => r.weekday === weekday);
  const times = Array.isArray(row?.times) ? row.times : [];
  if (!times.includes(time)) {
    return { allowed: false, reason: 'This time slot is not available in the therapist’s schedule. Please choose another time.' };
  }
  return { allowed: true };
}

/**
 * Immediately purge all Redis cache keys for a therapist's slots and profile list.
 */
async function invalidateTherapistSlotsCache(slug) {
  await Promise.all([
    cacheDelPrefix(slug ? `cache:slots:${slug}:` : 'cache:slots:'),
    cacheDelPrefix('cache:therapists:'),
  ]);
}

module.exports = {
  getTherapistSlots,
  isSlotAllowedBySchedule,
  invalidateTherapistSlotsCache,
  istParts,
  istMoment,
};
