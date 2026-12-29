'use strict';
const prisma = require('../prisma');

let tableReady = false;

async function ensureBookingEventsTable() {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS booking_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      "bookingId" UUID NOT NULL,
      "eventType" TEXT NOT NULL,
      "actorRole" TEXT,
      "actorName" TEXT,
      summary TEXT NOT NULL,
      meta JSONB DEFAULT '{}'::jsonb,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_booking_events_booking
    ON booking_events ("bookingId", "createdAt" ASC)
  `);
  tableReady = true;
}

async function logBookingEvent({ bookingId, eventType, actorRole = 'SYSTEM', actorName = null, summary, meta = {} }) {
  if (!bookingId || !eventType || !summary) return;
  try {
    await ensureBookingEventsTable();
    await prisma.$executeRaw`
      INSERT INTO booking_events ("bookingId", "eventType", "actorRole", "actorName", summary, meta)
      VALUES (${bookingId}::uuid, ${String(eventType)}, ${String(actorRole || 'SYSTEM')}, ${actorName ? String(actorName) : null}, ${String(summary)}, ${JSON.stringify(meta || {})}::jsonb)
    `;
  } catch (err) {
    console.warn('[bookingHistory] log failed:', err.message);
  }
}

async function getBookingEvents(bookingId) {
  if (!bookingId) return [];
  try {
    await ensureBookingEventsTable();
    const rows = await prisma.$queryRaw`
      SELECT id::text AS id, "bookingId"::text AS "bookingId", "eventType", "actorRole", "actorName", summary, meta, "createdAt"
      FROM booking_events
      WHERE "bookingId" = ${bookingId}::uuid
      ORDER BY "createdAt" ASC
    `;
    return rows || [];
  } catch (err) {
    console.warn('[bookingHistory] read failed:', err.message);
    return [];
  }
}

module.exports = { logBookingEvent, getBookingEvents };
