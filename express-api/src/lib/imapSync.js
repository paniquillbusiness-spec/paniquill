'use strict';
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const prisma = require('../prisma');
const { acquireLock, releaseLock } = require('./redis');
const { sendCliqAlert } = require('./zohoCliq');

const TICKET_REGEX = /TKT-\d{8}-[A-F0-9]{4}/i;

/**
 * Strips quoted Gmail/Outlook/Zoho reply chains so only the customer's new message is saved.
 */
function stripQuotedReply(text = '') {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (
      /^On .+ wrote:$/i.test(trimmed) ||
      /^-{2,}\s*Original Message\s*-{2,}$/i.test(trimmed) ||
      /^From:\s.+@.+$/i.test(trimmed) ||
      trimmed === '--'
    ) {
      break;
    }
    if (trimmed.startsWith('>')) continue;
    out.push(line);
  }
  const cleaned = out.join('\n').trim();
  return cleaned || String(text || '').trim().slice(0, 4000);
}

function getOwnAddresses() {
  return new Set(
    [
      process.env.SMTP_USER,
      process.env.EMAIL_FROM,
      process.env.EMAIL_FROM_ORDERS,
      process.env.EMAIL_FROM_THERAPY,
    ]
      .filter(Boolean)
      .map((s) => s.trim().toLowerCase())
  );
}

/**
 * Polls Zoho Mail IMAP (imap.zoho.in:993) for customer replies matching [TKT-YYYYMMDD-XXXX].
 * Protected by a Redis distributed lock so only 1 worker polls at a time across any cluster size.
 */
async function syncZohoInbox({ lookbackHours = 72 } = {}) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) return { skipped: true, reason: 'SMTP_USER/SMTP_PASS not set', imported: 0 };

  const lockKey = 'lock:zoho-imap-sync';
  const locked = await acquireLock(lockKey, 55);
  if (!locked) return { skipped: true, reason: 'lock_held', imported: 0 };

  const imapHost = process.env.IMAP_HOST || (process.env.SMTP_HOST || 'imap.zoho.in').replace(/^smtp\./i, 'imap.');
  const client = new ImapFlow({
    host: imapHost,
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    secure: true,
    auth: { user, pass },
    logger: false,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  // Prevent transient Zoho IMAP ECONNRESET from crashing the worker process
  client.on('error', (err) => {
    console.error('[imapSync] Zoho IMAP socket error:', err?.message || err);
  });

  const ownAddresses = getOwnAddresses();
  let imported = 0;

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const since = new Date(Date.now() - lookbackHours * 3600 * 1000);
      const uids = await client.search({ since });
      // Inspect at most the latest 40 messages per sync to keep memory/time tiny
      const recentUids = uids.slice(-40);

      for (const uid of recentUids) {
        const msg = await client.fetchOne(uid, { source: true, envelope: true });
        if (!msg?.source) continue;

        const parsed = await simpleParser(msg.source);
        const subject = String(parsed.subject || '');
        const match = subject.match(TICKET_REGEX);
        if (!match) continue;

        const fromEmail = parsed.from?.value?.[0]?.address?.trim().toLowerCase() || '';
        if (!fromEmail || ownAddresses.has(fromEmail)) continue;
        // Skip bounces / auto-replies so they never appear as a customer reply in the ticket
        if (/^(mailer-daemon|postmaster|no-?reply)@/i.test(fromEmail)) continue;

        const messageId = (parsed.messageId || `imap-uid-${uid}`).slice(0, 195);
        const alreadyImported = await prisma.ticketMessage.findFirst({
          where: { emailMessageId: messageId },
          select: { id: true },
        });
        if (alreadyImported) continue;

        const ticketNumber = match[0].toUpperCase();
        const ticket = await prisma.supportTicket.findUnique({ where: { ticketNumber } });
        if (!ticket) continue;

        const body = stripQuotedReply(parsed.text || '').slice(0, 4000);
        if (!body) continue;

        await prisma.$transaction([
          prisma.ticketMessage.create({
            data: {
              ticketId: ticket.id,
              senderType: 'customer',
              senderId: ticket.userId || null,
              body,
              emailMessageId: messageId,
            },
          }),
          prisma.supportTicket.update({
            where: { id: ticket.id },
            data: { status: 'open' },
          }),
        ]);

        imported += 1;
        sendCliqAlert('support', {
          title: `Customer Replied on ${ticket.ticketNumber}`,
          text: `${ticket.customerName} <${fromEmail}>: ${body.slice(0, 220)}`,
        }).catch(() => {});
      }
    } finally {
      lock.release();
    }
    await client.logout().catch(() => {});
    return { ok: true, imported };
  } catch (err) {
    console.error('[imapSync] Zoho IMAP sync error:', err.message);
    try { client.close(); } catch {}
    return { ok: false, error: err.message, imported };
  } finally {
    await releaseLock(lockKey).catch(() => {});
  }
}

module.exports = { syncZohoInbox, stripQuotedReply };
