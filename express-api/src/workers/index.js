'use strict';
require('dotenv').config();
const { Worker } = require('bullmq');
const { getBullMQConnection } = require('../lib/redis');
const { FROM_NOREPLY, sendMail } = require('../lib/mail');
const { sendCliqAlert } = require('../lib/zohoCliq');
const { syncZohoInbox } = require('../lib/imapSync');
const { sendWhatsAppMessage } = require('../lib/whatsapp');
const { acquireLock } = require('../lib/redis');
const prisma = require('../prisma');

const connection = getBullMQConnection();
if (!connection) {
  console.log('ℹ️  REDIS_URL is not set — BullMQ standalone worker idle (API uses inline fallback).');
  process.exit(0);
}

const workers = [];

function registerWorker(name, processor, concurrency = 5) {
  const w = new Worker(`pq-${name}`, processor, { connection, concurrency });
  w.on('failed', (job, err) => {
    console.error(`[worker:${name}] job ${job?.id} (${job?.name}) failed:`, err.message);
  });
  workers.push(w);
  return w;
}

// 1. Transactional & Support Emails (Zoho Mail SMTP)
registerWorker('email', async (job) => {
  const { to, cc, bcc, subject, html, text, from } = job.data;
  await sendMail({ to, cc, bcc, subject, html, text, from });
}, 10);

// 2. Zoho Cliq Ops & Safety Alerts
registerWorker('alerts', async (job) => {
  const { channel, title, text, message } = job.data;
  await sendCliqAlert(channel, { title, text: text || message });
}, 5);

// 3. Fulfilment (Shiprocket AWB / Label / Tracking)
registerWorker('fulfilment', async (job) => {
  console.log(`[worker:fulfilment] processed ${job.name} for order ${job.data?.orderId || 'n/a'}`);
}, 5);

// 4. Payments & Refunds Reconciliation
registerWorker('payments', async (job) => {
  console.log(`[worker:payments] processed ${job.name} ref=${job.data?.ref || 'n/a'}`);
}, 5);

// 5. Reminders (24h/1h therapy sessions, daily hub prompts, trial nudges)
registerWorker('reminders', async (job) => {
  if (job.data?.to && job.data?.subject) {
    await sendMail(job.data);
  }
}, 5);

// 6. Server-side Marketing CAPI (GA4 Measurement Protocol)
registerWorker('marketing', async (job) => {
  const { eventName, clientId, params, value, currency, transactionId } = job.data || {};
  const mpId = process.env.GA4_MEASUREMENT_ID;
  const mpSecret = process.env.GA4_API_SECRET;
  if (mpId && mpSecret && eventName) {
    const eventParams = {
      ...(params || {}),
      ...(value !== undefined ? { value } : {}),
      ...(currency ? { currency } : {}),
      ...(transactionId ? { transaction_id: transactionId } : {}),
    };
    await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(mpId)}&api_secret=${encodeURIComponent(mpSecret)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId || 'paniquill-server',
          events: [{ name: eventName, params: eventParams }],
        }),
      }
    );
  }
}, 10);

console.log(`✅  Paniquill BullMQ workers listening on ${workers.length} queues.`);

// 7. Zoho Mail IMAP Inbound Sync (isolated worker, non-overlapping, auto-backoff on errors)
if (process.env.SMTP_USER && process.env.SMTP_PASS) {
  let imapRunning = false;
  let consecutiveFailures = 0;

  const scheduleNext = () => {
    // Normal: 60s; on repeated Zoho disconnects back off up to 5 min so zero CPU/network waste
    const delayMs = consecutiveFailures >= 3 ? 300_000 : consecutiveFailures > 0 ? 120_000 : 60_000;
    setTimeout(runImapPoll, delayMs);
  };

  const runImapPoll = async () => {
    if (imapRunning) return;
    imapRunning = true;
    try {
      const r = await syncZohoInbox({ lookbackHours: 72 });
      if (r?.ok === false) {
        consecutiveFailures += 1;
      } else {
        consecutiveFailures = 0;
        if (r?.imported > 0) {
          console.log(`📥  [imapSync] Imported ${r.imported} customer email repl(y/ies) into Support Inbox.`);
        }
      }
    } catch {
      consecutiveFailures += 1;
    } finally {
      imapRunning = false;
      scheduleNext();
    }
  };
  setTimeout(runImapPoll, 5000);
}

// 8. Automated Session Join Reminders (15 min before) + Trial/Plan Expiry Alerts (every 5 min, Redis-locked)
async function runScheduledReminders() {
  const locked = await acquireLock('lock:scheduled-reminders', 240);
  if (!locked) return;
  try {
    const now = new Date();
    // (a) 15-minute session reminders for confirmed therapy bookings
    const soonWindow = new Date(now.getTime() + 20 * 60_000);
    const dueSessions = await prisma.booking.findMany({
      where: {
        status: { in: ['confirmed', 'CONFIRMED'] },
        remind15mSent: false,
        startsAt: { gte: now, lte: soonWindow },
      },
      include: { user: { select: { name: true, email: true } } },
      take: 25,
    });
    for (const b of dueSessions) {
      const t = await prisma.therapist.findUnique({ where: { id: b.therapistId }, select: { name: true, email: true } });
      const when = new Date(b.startsAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
      const linkText = b.meetingLink ? `\nJoin link: ${b.meetingLink}` : '';
      if (b.user?.email) {
        await sendMail({
          from: FROM_NOREPLY,
          to: b.user.email,
          subject: `Starting soon (${when} IST) — Therapy Session with ${t?.name || 'your therapist'}`,
          text: `Hi ${b.user.name || 'there'},\n\nYour Paniquill therapy session starts shortly at ${when} IST.${linkText}\n\nTake a deep breath — we're here with you.`,
        }).catch(() => {});
      }
      if (b.customerPhone) {
        await sendWhatsAppMessage(
          b.customerPhone,
          `Paniquill Reminder: Your session with ${t?.name || 'your therapist'} starts at ${when} IST.${b.meetingLink ? ` Join: ${b.meetingLink}` : ''}`
        ).catch(() => {});
      }
      if (t?.email) {
        await sendMail({
          to: t.email,
          subject: `Session starting at ${when} IST — ${b.user?.name || 'Client'}`,
          text: `Hi ${t.name},\n\nYour Paniquill session starts shortly at ${when} IST.${linkText}`,
        }).catch(() => {});
      }
      await prisma.booking.update({ where: { id: b.id }, data: { remind15mSent: true } }).catch(() => {});
    }

    // (b) 48-hour Trial / Membership Expiry Reminders
    const in48h = new Date(now.getTime() + 48 * 3600_000);
    const expiringUsers = await prisma.user.findMany({
      where: {
        role: { in: ['user', 'USER'] },
        lastTrialReminder: null,
        OR: [
          { planActiveUntil: null, trialEndsAt: { gte: now, lte: in48h } },
          { planActiveUntil: { gte: now, lte: in48h } },
        ],
      },
      take: 25,
    });
    for (const u of expiringUsers) {
      const isPaid = Boolean(u.planActiveUntil && new Date(u.planActiveUntil) > now);
      const endDate = new Date(isPaid ? u.planActiveUntil : u.trialEndsAt).toLocaleDateString('en-IN');
      await sendMail({
        to: u.email,
        subject: isPaid ? 'Your Paniquill Membership is expiring soon' : 'Your 7-day Paniquill Free Trial ends soon',
        text: `Hi ${u.name},\n\nYour ${isPaid ? 'Paniquill membership' : '7-day free trial'} ends on ${endDate}. Renew anytime from your Account → My Plan page to keep uninterrupted access to your journal hub & AI companion.\n\nWarm regards,\nPaniquill`,
      }).catch(() => {});
      await prisma.user.update({ where: { id: u.id }, data: { lastTrialReminder: '48h' } }).catch(() => {});
    }
  } catch (err) {
    console.error('[Worker] Scheduled reminders error:', err.message);
  }
}
setInterval(() => { runScheduledReminders().catch(() => {}); }, 5 * 60_000);

// Keep worker alive on transient third-party socket/network errors (never crashes web/API)
process.on('unhandledRejection', (err) => {
  console.error('[Worker] Unhandled rejection (kept alive):', err?.message || err);
});
process.on('uncaughtException', (err) => {
  console.error('[Worker] Uncaught exception (kept alive):', err?.message || err);
});

process.on('SIGTERM', async () => {
  await Promise.all(workers.map((w) => w.close()));
  process.exit(0);
});
