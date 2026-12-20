'use strict';
const prisma = require('../prisma');
const { sendMail, FROM_NOREPLY } = require('./mail');

const VALID_CYCLES = ['DAILY', 'WEEKLY', 'MONTHLY'];

function normalizeCycle(cycle) {
  const c = String(cycle || 'MONTHLY').trim().toUpperCase();
  if (c === 'SESSION') return 'DAILY';
  return VALID_CYCLES.includes(c) ? c : 'MONTHLY';
}

function formatSessionId(bookingId) {
  return `PQ-SES-${String(bookingId || '').replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

function fmtIst(d) {
  if (!d) return '';
  return new Date(d).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Compute scheduled release timestamp from therapist's payoutCycle:
 * - DAILY: next day at 10:00 IST (04:30 UTC) — no immediate transfer
 * - WEEKLY: next Monday 10:00 IST (04:30 UTC)
 * - MONTHLY: 1st of next month 10:00 IST (04:30 UTC)
 */
function computeScheduledReleaseAt(cycle, fromDate = new Date()) {
  const c = normalizeCycle(cycle);
  const base = new Date(fromDate);
  const IST_MS = 330 * 60_000;
  const ist = new Date(base.getTime() + IST_MS);

  if (c === 'DAILY') {
    const nextDayUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + 1, 4, 30, 0);
    return new Date(nextDayUtc);
  }
  if (c === 'WEEKLY') {
    const day = ist.getUTCDay(); // 0=Sun, 1=Mon...
    const daysToNextMon = day === 0 ? 1 : (8 - day);
    const nextMonUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + daysToNextMon, 4, 30, 0);
    return new Date(nextMonUtc);
  }
  // MONTHLY: 1st of next month at 10:00 IST
  const nextMonthUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1, 4, 30, 0);
  return new Date(nextMonthUtc);
}

/**
 * Idempotently ensure a therapist_payouts row exists for a paid booking.
 */
async function ensurePayoutForBooking(bookingId) {
  const b = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!b || !b.amountPaise || b.amountPaise <= 0) return null;

  const tRows = await prisma.$queryRaw`
    SELECT id::text AS id, commissionpct, "payoutCycle"
    FROM therapists WHERE id = ${b.therapistId}::uuid LIMIT 1
  `;
  const t = tRows?.[0];
  if (!t) return null;

  const cycle = normalizeCycle(t.payoutCycle);
  const commissionPct = Number(t.commissionpct ?? 20);
  const grossPaise = Number(b.amountPaise) || 0;
  const commissionPaise = Math.round(grossPaise * (commissionPct / 100));
  const netPaise = grossPaise - commissionPaise;

  await prisma.$executeRaw`
    INSERT INTO therapist_payouts (
      "bookingId", "therapistId", "payoutCycle", "grossPaise", "commissionPct", "commissionPaise", "netPaise", status
    )
    VALUES (
      ${b.id}::uuid, ${b.therapistId}::uuid, ${cycle}, ${grossPaise}, ${commissionPct}, ${commissionPaise}, ${netPaise}, 'PENDING_APPROVAL'
    )
    ON CONFLICT ("bookingId") DO NOTHING
  `;
  return true;
}

/**
 * Sync all paid completed (or resolved) bookings into therapist_payouts and auto-release
 * any admin-approved payouts whose scheduledReleaseAt <= NOW().
 */
async function syncAndAutoReleasePayouts() {
  // 1. Ensure completed paid bookings have payout rows
  const missing = await prisma.$queryRaw`
    SELECT b.id::text AS id
    FROM bookings b
    LEFT JOIN therapist_payouts tp ON tp."bookingId" = b.id
    WHERE tp.id IS NULL
      AND b."amountPaise" > 0
      AND LOWER(b.status) IN ('completed', 'confirmed')
      AND (LOWER(b.status) = 'completed' OR b."endsAt" < NOW())
    LIMIT 200
  `;
  for (const row of missing || []) {
    await ensurePayoutForBooking(row.id);
  }

  // 2. Auto-release APPROVED payouts whose scheduledReleaseAt has arrived
  const due = await prisma.$queryRaw`
    UPDATE therapist_payouts tp
    SET status = 'RELEASED',
        "releasedAt" = NOW(),
        utr = COALESCE(NULLIF(tp.utr, ''), 'AUTO-' || UPPER(SUBSTRING(tp.id::text, 1, 8))),
        "updatedAt" = NOW()
    WHERE tp.status = 'APPROVED'
      AND tp."scheduledReleaseAt" IS NOT NULL
      AND tp."scheduledReleaseAt" <= NOW()
    RETURNING tp.id::text AS id, tp."bookingId"::text AS "bookingId", tp."therapistId"::text AS "therapistId", tp."netPaise", tp.utr, tp."payoutCycle"
  `;

  for (const r of due || []) {
    const t = await prisma.therapist.findUnique({ where: { id: r.therapistId }, select: { name: true, email: true } });
    if (t?.email) {
      const sid = formatSessionId(r.bookingId);
      sendMail({
        from: FROM_NOREPLY,
        to: t.email,
        subject: `Payout Released for Session ${sid} — ₹${(r.netPaise / 100).toLocaleString('en-IN')}`,
        text: `Hi ${t.name},\n\nYour approved payout of ₹${(r.netPaise / 100).toLocaleString('en-IN')} for Session ${sid} (${r.payoutCycle} cycle) has been released.\nReference: ${r.utr}\n\nWarm regards,\nPaniquill Finance`,
      }).catch(() => {});
    }
  }
  return due || [];
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildAuditCsv(rows) {
  const headers = [
    'Session ID',
    'Booking UUID',
    'Payment Ref',
    'Gateway Order ID',
    'Session Type',
    'Booking Status',
    'Scheduled Start (IST)',
    'Scheduled End (IST)',
    'Therapist Name',
    'Therapist Email',
    'Therapist PAN',
    'Bank Name',
    'Bank Account No',
    'Bank IFSC',
    'Payout Cycle',
    'Customer Name',
    'Customer Email',
    'Therapist Joined (IST)',
    'Customer Joined (IST)',
    'Session Ended (IST)',
    'Actual Duration (mins)',
    'Attendance Status',
    'No-Show Resolution',
    'Resolution Note',
    'Gross Fee (INR)',
    'Commission (%)',
    'Platform Fee (INR)',
    'Net Therapist Payout (INR)',
    'Payout Status',
    'Approved By',
    'Approved At (IST)',
    'Scheduled Release (IST)',
    'Released At (IST)',
    'UTR / Bank Ref',
    'Payout Notes',
  ];

  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push([
      r.sessionId,
      r.bookingId,
      r.paymentRef || '',
      r.gatewayOrderId || '',
      r.sessionType || '',
      r.bookingStatus || '',
      fmtIst(r.startsAt),
      fmtIst(r.endsAt),
      r.therapistName || '',
      r.therapistEmail || '',
      r.panNumber || '',
      r.bankName || '',
      r.bankAccountNo || '',
      r.bankIfsc || '',
      r.payoutCycle || 'MONTHLY',
      r.customerName || '',
      r.customerEmail || '',
      fmtIst(r.therapistJoinedAt),
      fmtIst(r.customerJoinedAt),
      fmtIst(r.sessionEndedAt),
      r.actualDurationMins != null ? r.actualDurationMins : '',
      r.attendanceStatus || 'PENDING',
      r.resolutionType || 'NONE',
      r.resolutionNote || '',
      ((r.grossPaise || 0) / 100).toFixed(2),
      r.commissionPct ?? 20,
      ((r.commissionPaise || 0) / 100).toFixed(2),
      ((r.netPaise || 0) / 100).toFixed(2),
      r.payoutStatus || 'PENDING_APPROVAL',
      r.approvedBy || '',
      fmtIst(r.approvedAt),
      fmtIst(r.scheduledReleaseAt),
      fmtIst(r.releasedAt),
      r.utr || '',
      r.notes || '',
    ].map(csvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

module.exports = {
  VALID_CYCLES,
  normalizeCycle,
  formatSessionId,
  computeScheduledReleaseAt,
  ensurePayoutForBooking,
  syncAndAutoReleasePayouts,
  buildAuditCsv,
};
