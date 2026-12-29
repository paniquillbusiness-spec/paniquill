'use strict';
const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const { paymentRateLimit } = require('../middleware/rateLimit');
const { idempotency } = require('../middleware/idempotency');
const { validate, z } = require('../middleware/validate');
const { cacheGet, cacheDel, cacheDelPrefix, acquireLock, releaseLock } = require('../lib/redis');
const { enqueue } = require('../lib/queues');
const { sendBookingConfirmation, sendMail } = require('../lib/mail');
const { createCalendarEvent } = require('../lib/googleCalendar');
const { isDailyConfigured, createDailyRoom, createDailyMeetingToken, extractDailyRoomName, extendDailyRoom } = require('../lib/dailyVideo');
const { invalidateTherapistSlotsCache } = require('../lib/therapistSlots');
const { logBookingEvent } = require('../lib/bookingHistory');

function isRazorpayConfigured() {
  const id = process.env.RAZORPAY_KEY_ID || '';
  const secret = process.env.RAZORPAY_KEY_SECRET || '';
  return Boolean(
    id && secret &&
    !id.includes('placeholder') && !id.startsWith('your_') &&
    !secret.includes('placeholder') && !secret.startsWith('your_')
  );
}

// Dev-only sandbox checkout when real Razorpay keys aren't added yet (NEVER active in production)
function isTestCheckoutEnabled() {
  return process.env.NODE_ENV !== 'production' && process.env.RAZORPAY_TEST_MODE === 'true' && !isRazorpayConfigured();
}

function getRazorpayClient() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'placeholder',
  });
}

function safeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

const refundSchema = z.object({
  orderId: z.string().uuid(),
  amountPaise: z.number().int().min(1).optional(),
  reason: z.string().max(200).default('Admin refund'),
  returnRequestId: z.string().uuid().optional(),
  restock: z.boolean().default(false),
  manual: z.boolean().default(false), // allows recording offline/UPI/bank refund when Razorpay isn't used
});

// ─── Create Razorpay order for a shop order ───────────────────────────────────
router.post('/create-order', paymentRateLimit, authenticate, idempotency(), async (req, res, next) => {
  try {
    const { orderId } = req.body;
    if (!orderId) return res.status(400).json({ message: 'orderId is required.' });
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.userId && order.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    if (order.paidAt || order.status === 'paid') return res.status(400).json({ message: 'Order already paid.' });

    if (!isRazorpayConfigured()) {
      if (isTestCheckoutEnabled()) {
        const fakeRzpOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
        await prisma.order.update({ where: { id: orderId }, data: { gatewayOrderId: fakeRzpOrderId } });
        const apiOrigin = process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}`;
        return res.json({
          razorpayOrderId: fakeRzpOrderId,
          amount: order.totalPaise,
          currency: 'INR',
          keyId: 'rzp_test_sandbox',
          testMode: true,
          testCheckoutUrl: `${apiOrigin}/api/payments/test-checkout?orderId=${encodeURIComponent(order.id)}&rzpOrderId=${encodeURIComponent(fakeRzpOrderId)}`,
        });
      }
      return res.status(503).json({ message: 'Razorpay is not configured yet. Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET.' });
    }

    const rzp = getRazorpayClient();
    const rzpOrder = await rzp.orders.create({
      amount: order.totalPaise,
      currency: 'INR',
      receipt: order.id.slice(0, 40),
      notes: { orderId: order.id },
    });

    await prisma.order.update({
      where: { id: orderId },
      data: { gatewayOrderId: rzpOrder.id },
    });

    res.json({
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) { next(err); }
});

// ─── Verify Razorpay payment ──────────────────────────────────────────────────
router.post('/verify', paymentRateLimit, authenticate, idempotency(), async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, orderId } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !orderId) {
      return res.status(400).json({ message: 'Missing Razorpay verification fields.' });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (!safeHexEqual(expected, String(razorpay_signature))) {
      return res.status(400).json({ message: 'Payment signature verification failed.' });
    }

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) return res.status(404).json({ message: 'Order not found.' });
    if (existing.userId && existing.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'paid',
          gatewayOrderId: razorpay_order_id,
          paymentRef: razorpay_payment_id,
          paidAt: new Date(),
        },
        include: { orderItems: true, user: { select: { email: true, name: true } } },
      });
      await tx.orderEvent.create({
        data: {
          orderId: updated.id,
          type: 'payment_verified',
          message: `Payment verified (${razorpay_payment_id}) — ₹${(updated.totalPaise / 100).toFixed(2)}`,
          meta: { razorpay_order_id, razorpay_payment_id },
          actorId: req.user.id,
        },
      });
      return updated;
    });

    const to = order.user?.email || order.address?.email;
    if (to) {
      enqueue('email', 'order_confirmation', { to, order }).catch(() => {});
    }
    enqueue('alerts', 'payment_captured', {
      channel: 'orders',
      title: `Order Paid #${order.id.slice(0, 8)}`,
      message: `₹${(order.totalPaise / 100).toFixed(2)} via Razorpay (${razorpay_payment_id})`,
    }).catch(() => {});

    res.json({ ok: true, orderId: order.id });
  } catch (err) { next(err); }
});

// ─── Razorpay webhook (uses req.rawBody preserved by server.js) ───────────────
router.post('/webhook', async (req, res, next) => {
  try {
    const sig = String(req.headers['x-razorpay-signature'] || '');
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    if (!secret) return res.status(503).json({ message: 'Webhook secret not configured.' });

    const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    if (!safeHexEqual(expected, sig)) {
      return res.status(400).json({ message: 'Invalid webhook signature.' });
    }

    const event = typeof req.body === 'object' ? req.body : JSON.parse(raw.toString('utf8'));
    const evtName = String(event.event || '');
    const pay = event.payload?.payment?.entity || null;
    const ref = event.payload?.refund?.entity || null;
    const dispute = event.payload?.dispute?.entity || null;

    if (evtName === 'payment.captured' && pay) {
      const orderId = pay.notes?.orderId || null;
      const bookingId = pay.notes?.bookingId || null;
      const planOrderId = pay.notes?.planOrderId || null;

      await prisma.paymentAttempt.create({
        data: {
          orderId,
          bookingId,
          planOrderId,
          gateway: 'razorpay',
          gatewayOrderId: pay.order_id || null,
          gatewayPaymentId: pay.id || null,
          amountPaise: Number(pay.amount || 0),
          currency: pay.currency || 'INR',
          status: 'captured',
          method: pay.method || null,
          meta: {
            email: pay.email || null,
            contact: pay.contact || null,
            bank: pay.bank || null,
            wallet: pay.wallet || null,
            vpa: pay.vpa || null,
            acquirer: pay.acquirer_data || null,
          },
        },
      }).catch(() => {});

      if (orderId) {
        const order = await prisma.order.findUnique({ where: { id: orderId } });
        if (order && !order.paidAt) {
          await prisma.$transaction([
            prisma.order.update({
              where: { id: orderId },
              data: { status: 'paid', paymentRef: pay.id, paidAt: new Date() },
            }),
            prisma.orderEvent.create({
              data: {
                orderId,
                type: 'webhook_payment_captured',
                message: `Webhook confirmed payment (${pay.id}) via ${pay.method || 'razorpay'} — ₹${(Number(pay.amount || 0) / 100).toFixed(2)}`,
                meta: { paymentId: pay.id, method: pay.method, orderId: pay.order_id },
              },
            }),
          ]);
        }
      } else if (bookingId) {
        const bk = await prisma.booking.findUnique({ where: { id: bookingId } });
        if (bk && !bk.paidAt) {
          await prisma.booking.update({
            where: { id: bookingId },
            data: { status: 'confirmed', paymentRef: pay.id, paidAt: new Date() },
          }).catch(() => {});
        }
      }
    } else if (evtName === 'payment.failed' && pay) {
      const orderId = pay.notes?.orderId || null;
      const bookingId = pay.notes?.bookingId || null;
      const planOrderId = pay.notes?.planOrderId || null;
      const errCode = String(pay.error_code || 'PAYMENT_FAILED').slice(0, 80);
      const errDesc = String(pay.error_description || pay.error_reason || 'Transaction failed at payment gateway.').slice(0, 300);
      const errMeta = {
        errorCode: pay.error_code || null,
        errorDescription: pay.error_description || null,
        errorReason: pay.error_reason || null,
        errorSource: pay.error_source || null,
        errorStep: pay.error_step || null,
        method: pay.method || null,
        bank: pay.bank || null,
        wallet: pay.wallet || null,
        vpa: pay.vpa || null,
        email: pay.email || null,
        contact: pay.contact || null,
      };

      await prisma.paymentAttempt.create({
        data: {
          orderId,
          bookingId,
          planOrderId,
          gateway: 'razorpay',
          gatewayOrderId: pay.order_id || null,
          gatewayPaymentId: pay.id || null,
          amountPaise: Number(pay.amount || 0),
          currency: pay.currency || 'INR',
          status: 'failed',
          method: pay.method || null,
          errorCode: errCode,
          errorDescription: errDesc,
          meta: errMeta,
        },
      }).catch(() => {});

      if (orderId) {
        await prisma.orderEvent.create({
          data: {
            orderId,
            type: 'webhook_payment_failed',
            message: `Payment failed (${pay.method || 'razorpay'}): [${errCode}] ${errDesc}${pay.error_step ? ` (step: ${pay.error_step}, source: ${pay.error_source || 'bank'})` : ''}`,
            meta: errMeta,
          },
        }).catch(() => {});
      }
      if (bookingId) {
        const bk = await prisma.booking.findUnique({ where: { id: bookingId }, include: { therapist: { select: { slug: true } } } });
        if (bk && !bk.paidAt) {
          await prisma.booking.update({ where: { id: bookingId }, data: { status: 'payment_failed' } }).catch(() => {});
          if (bk.therapist?.slug) await invalidateTherapistSlotsCache(bk.therapist.slug).catch(() => {});
        }
      }

      enqueue('alerts', 'payment_failed', {
        channel: 'orders',
        title: `Payment Failed (${pay.method || 'Razorpay'})`,
        message: `Ref: ${pay.id || 'n/a'} | ₹${(Number(pay.amount || 0) / 100).toFixed(2)} | [${errCode}] ${errDesc} (${pay.error_source || 'gateway'} / ${pay.error_step || 'n/a'})`,
      }).catch(() => {});
    } else if ((evtName === 'refund.processed' || evtName === 'refund.failed') && ref) {
      const failed = evtName === 'refund.failed';
      const orderId = ref.notes?.orderId || null;
      await prisma.refund.updateMany({
        where: { gatewayRefundId: ref.id },
        data: { status: failed ? 'failed' : 'processed', processedAt: failed ? undefined : new Date() },
      }).catch(() => {});
      if (orderId) {
        await prisma.orderEvent.create({
          data: {
            orderId,
            type: failed ? 'webhook_refund_failed' : 'webhook_refund_processed',
            message: failed
              ? `Refund FAILED (${ref.id}): ${ref.status || 'failed'} — ₹${(Number(ref.amount || 0) / 100).toFixed(2)}`
              : `Refund processed by bank (${ref.id}) — ₹${(Number(ref.amount || 0) / 100).toFixed(2)}`,
            meta: { refundId: ref.id, status: ref.status, speed: ref.speed_processed || ref.speed_requested || null },
          },
        }).catch(() => {});
      }
      if (failed) {
        enqueue('alerts', 'refund_failed', {
          channel: 'orders',
          title: `Refund Failed (${ref.id})`,
          message: `Order: ${orderId || 'n/a'} | ₹${(Number(ref.amount || 0) / 100).toFixed(2)} | Status: ${ref.status}`,
        }).catch(() => {});
      }
    } else if (evtName.startsWith('payment.dispute.') && dispute) {
      enqueue('alerts', 'payment_dispute', {
        channel: 'orders',
        title: `Razorpay Dispute (${evtName})`,
        message: `Dispute ${dispute.id} | Payment ${dispute.payment_id} | ₹${(Number(dispute.amount || 0) / 100).toFixed(2)} | Reason: ${dispute.reason_code || 'n/a'} | Status: ${dispute.status || 'open'}`,
      }).catch(() => {});
    }

    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Admin: partial or full refund + optional restock + Refund ledger ─────────
router.post('/refund', authenticate, requirePermission('orders:refund'), idempotency(), validate(refundSchema), async (req, res, next) => {
  try {
    const { orderId, amountPaise, reason, returnRequestId, restock, manual } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { orderItems: true, user: { select: { email: true, name: true } } },
    });
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const refundablePaise = order.totalPaise - order.refundedPaise;
    if (refundablePaise <= 0) return res.status(400).json({ message: 'Order is already fully refunded.' });

    const refundAmount = amountPaise ?? refundablePaise;
    if (refundAmount > refundablePaise) {
      return res.status(400).json({
        message: `Refund amount (${refundAmount}) exceeds remaining refundable balance (${refundablePaise}).`,
      });
    }

    let gatewayRefundId = null;
    if (!manual) {
      if (!order.paymentRef) {
        return res.status(400).json({ message: 'No gateway payment reference on this order. Use manual: true for offline refunds.' });
      }
      if (!isRazorpayConfigured()) {
        return res.status(503).json({ message: 'Razorpay is not configured. Use manual: true to record an offline refund.' });
      }
      const rzp = getRazorpayClient();
      const rzpRefund = await rzp.payments.refund(order.paymentRef, {
        amount: refundAmount,
        notes: { reason, orderId },
      });
      gatewayRefundId = rzpRefund.id;
    } else {
      gatewayRefundId = `manual_${Date.now()}`;
    }

    const newTotalRefunded = order.refundedPaise + refundAmount;
    const isFullRefund = newTotalRefunded >= order.totalPaise;

    const result = await prisma.$transaction(async (tx) => {
      const refundRecord = await tx.refund.create({
        data: {
          orderId: order.id,
          returnRequestId: returnRequestId || null,
          amountPaise: refundAmount,
          reason,
          gatewayRefundId,
          status: 'processed',
          actorId: req.user.id,
          processedAt: new Date(),
        },
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          refundedPaise: { increment: refundAmount },
          refundRef: gatewayRefundId,
          refundedAt: new Date(),
          status: isFullRefund ? 'refunded' : 'partially_refunded',
        },
      });

      if (returnRequestId) {
        await tx.returnRequest.update({
          where: { id: returnRequestId },
          data: { status: 'refunded' },
        }).catch(() => {});
      }

      if (restock) {
        for (const item of order.orderItems) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.qty } },
            });
            await tx.inventoryLedger.create({
              data: {
                variantId: item.variantId,
                delta: item.qty,
                reason: 'refund_restock',
                refId: refundRecord.id,
                actorId: req.user.id,
              },
            });
          } else if (item.productId) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.qty } },
            }).catch(() => {});
          }
        }
      }

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: isFullRefund ? 'order_refunded' : 'order_partially_refunded',
          message: `Refunded ₹${(refundAmount / 100).toFixed(2)} (${gatewayRefundId})${restock ? ' + restocked' : ''} — ${reason}`,
          meta: { refundId: refundRecord.id, amountPaise: refundAmount, restock },
          actorId: req.user.id,
        },
      });

      return { refundRecord, updatedOrder };
    });

    if (restock) await cacheDelPrefix('cache:products:');

    const to = order.user?.email || order.address?.email;
    if (to) {
      const ordersFrom = `"${process.env.EMAIL_FROM_NAME || 'Paniquill'} Orders" <${process.env.EMAIL_FROM_ORDERS || 'orders@paniquill.com'}>`;
      enqueue('email', 'generic', {
        from: ordersFrom,
        to,
        subject: `Refund processed for Paniquill Order #${order.id.slice(0, 8)}`,
        text: `Your refund of ₹${(refundAmount / 100).toFixed(2)} has been processed (Ref: ${gatewayRefundId}).`,
      }).catch(() => {});
    }

    res.json({
      ok: true,
      refund: result.refundRecord,
      orderStatus: result.updatedOrder.status,
      refundedPaise: result.updatedOrder.refundedPaise,
    });
  } catch (err) { next(err); }
});

// ─── Create booking payment ───────────────────────────────────────────────────
router.post('/booking/create', paymentRateLimit, authenticate, idempotency(), async (req, res, next) => {
  try {
    const { bookingId } = req.body;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    if (String(booking.status).toLowerCase() === 'confirmed' && booking.paidAt) {
      return res.status(400).json({ message: 'This booking is already paid and confirmed.' });
    }

    if (isRazorpayConfigured()) {
      const rzp = getRazorpayClient();
      const rzpOrder = await rzp.orders.create({
        amount: booking.amountPaise,
        currency: 'INR',
        receipt: booking.id.slice(0, 40),
        notes: { bookingId: booking.id },
      });

      await prisma.booking.update({
        where: { id: bookingId },
        data: { gatewayOrderId: rzpOrder.id },
      });

      return res.json({
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    }

    if (isTestCheckoutEnabled()) {
      const testOrderId = `order_test_bk_${crypto.randomBytes(6).toString('hex')}`;
      await prisma.booking.update({
        where: { id: bookingId },
        data: { gatewayOrderId: testOrderId },
      });
      return res.json({
        testMode: true,
        razorpayOrderId: testOrderId,
        amount: booking.amountPaise,
        currency: 'INR',
        keyId: 'rzp_test_paniquill',
      });
    }

    return res.status(503).json({ message: 'Razorpay is not configured yet.' });
  } catch (err) { next(err); }
});

// ─── Verify booking payment (locks slot, handles paid-slot-conflict recovery, creates private Meet & emails from noreply@) ─
router.post('/booking/verify', paymentRateLimit, authenticate, idempotency(), async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId, testMode } = req.body;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });

    const isDevTest = Boolean(testMode) && isTestCheckoutEnabled() && String(razorpay_order_id || '').startsWith('order_test_bk_');
    if (!isDevTest) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (!safeHexEqual(expected, String(razorpay_signature || ''))) {
        return res.status(400).json({ code: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' });
      }
    }

    const paymentId = razorpay_payment_id || `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    const lockKey = `lock:slot:${booking.therapistId}:${new Date(booking.startsAt).toISOString()}`;
    const lockToken = await acquireLock(lockKey, 15);

    try {
      // Check if another confirmed booking took this slot while payment was processing
      const clash = await prisma.booking.findFirst({
        where: {
          id: { not: booking.id },
          therapistId: booking.therapistId,
          status: { in: ['CONFIRMED', 'confirmed'] },
          startsAt: { lt: booking.endsAt },
          endsAt: { gt: booking.startsAt },
        },
      });

      if (clash) {
        // Payment succeeded, but slot was taken — NEVER lose payment; mark for zero-cost rebooking
        const saved = await prisma.booking.update({
          where: { id: booking.id },
          data: {
            gatewayOrderId: razorpay_order_id || booking.gatewayOrderId,
            paymentRef: paymentId,
            paidAt: new Date(),
            status: 'paid_needs_reschedule',
          },
        });
        return res.status(409).json({
          code: 'PAID_SLOT_UNAVAILABLE',
          bookingId: saved.id,
          paymentRef: paymentId,
          message: 'Your payment succeeded, but this slot was taken while payment was processing. Please choose a new slot at no extra charge.',
        });
      }

      const therapist = await prisma.therapist.findUnique({ where: { id: booking.therapistId } });
      let meetingLink = booking.meetingLink || null;
      let calendarEventId = null;

      if (!meetingLink && therapist) {
        const isDiscovery = booking.type === 'discovery';
        if (isDailyConfigured()) {
          const room = await createDailyRoom({
            bookingId: booking.id,
            startsAt: booking.startsAt,
            endsAt: booking.endsAt,
            isDiscovery,
          });
          meetingLink = room?.roomUrl || null;
        }
        if (!meetingLink) {
          const summary = isDiscovery
            ? `Paniquill 15-min Discovery Call with ${therapist.name}`
            : `Paniquill Therapy Session with ${therapist.name}`;
          const calEvent = await createCalendarEvent({
            calendarId: therapist.googleCalendarId,
            summary,
            description: `Private Paniquill session (${paymentId}). Restricted to therapist and booked client.`,
            startsAt: booking.startsAt,
            endsAt: booking.endsAt,
            attendeeEmails: [req.user?.email, therapist.email],
          });
          meetingLink = calEvent?.meetingLink || therapist.meetingLink || null;
          calendarEventId = calEvent?.eventId || null;
        }
      }

      const confirmed = await prisma.booking.update({
        where: { id: booking.id },
        data: {
          gatewayOrderId: razorpay_order_id || booking.gatewayOrderId,
          paymentRef: paymentId,
          paidAt: new Date(),
          status: 'confirmed',
          meetingLink,
        },
      });

      const whenIst = new Date(confirmed.startsAt).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      const sessionCode = `PQ-SES-${String(confirmed.id).replace(/-/g, '').slice(0, 6).toUpperCase()}`;

      logBookingEvent({
        bookingId: confirmed.id,
        eventType: 'PAYMENT_CONFIRMED',
        actorRole: 'CUSTOMER',
        actorName: req.user?.name || req.user?.email || 'Customer',
        summary: `Payment confirmed (₹${((confirmed.amountPaise || 0) / 100).toLocaleString('en-IN')} · ${paymentId}) for ${whenIst} IST.`,
        meta: { paymentRef: paymentId, amountPaise: confirmed.amountPaise, startsAt: confirmed.startsAt },
      });

      const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
      const brandedRoomUrl = `${siteUrl}/session/${confirmed.id}`;

      if (req.user?.email) {
        sendBookingConfirmation({
          to: req.user.email,
          name: req.user?.name,
          booking: { ...confirmed, therapist },
          therapistName: therapist?.name,
          meetingLink: brandedRoomUrl,
        }).catch((e) => console.error('[BookingConfirmEmail] Customer email error:', e.message));
      }
      if (therapist?.email) {
        const portalSessionsUrl = `${(process.env.THERAPIST_PORTAL_URL || 'https://therapist.paniquill.com').replace(/\/$/, '')}/sessions`;
        const amountLabel = `₹${((confirmed.amountPaise || 0) / 100).toLocaleString('en-IN')}`;
        const therapistHtml = `<!doctype html><html><body style="margin:0;padding:24px;background:#faf7f4;font-family:system-ui,-apple-system,sans-serif;color:#122640">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e9dfd5;border-radius:18px;overflow:hidden">
  <div style="background:#24192a;padding:24px 28px;color:#fff"><strong style="letter-spacing:0.14em;font-size:13px">PANIQUILL THERAPY</strong><h2 style="margin:8px 0 0;font-weight:500;font-size:21px">New Paid Session Confirmed</h2></div>
  <div style="padding:26px 28px;line-height:1.6;font-size:15px">
    <p style="margin:0 0 14px">Hi ${therapist.name},</p>
    <p style="margin:0 0 18px">A new paid therapy session has been booked and confirmed on your schedule.</p>
    <table style="width:100%;border-collapse:collapse;background:#faf7f4;border-radius:12px;margin-bottom:20px;font-size:14px">
      <tr><td style="padding:10px 14px;color:#64748b">Session ID</td><td style="padding:10px 14px;font-weight:600;font-family:monospace">${sessionCode}</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Client</td><td style="padding:10px 14px;font-weight:600">${req.user?.name || 'Paniquill Member'} (${req.user?.email || '—'})</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Date &amp; Time</td><td style="padding:10px 14px;font-weight:600">${whenIst} IST</td></tr>
      <tr><td style="padding:10px 14px;color:#64748b">Fee Paid</td><td style="padding:10px 14px;font-weight:600">${amountLabel}</td></tr>
    </table>
    <p style="margin:0 0 22px"><a href="${portalSessionsUrl}" style="display:inline-block;background:#122640;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600;font-size:14px">Open Therapist Portal &amp; Start Call →</a></p>
    <p style="margin:0;font-size:13px;color:#64748b">Click <strong>Start call (Host)</strong> from your Therapist Portal to enter as Host with waiting-room controls.</p>
  </div>
</div></body></html>`;
        sendMail({
          from: `"Paniquill Therapy" <${process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com'}>`,
          to: therapist.email,
          subject: `New Paid Session (${sessionCode}) — ${whenIst} IST`,
          html: therapistHtml,
          text: `Hi ${therapist.name},\n\nNew paid therapy session confirmed.\nSession ID: ${sessionCode}\nClient: ${req.user?.name || 'Paniquill Member'} (${req.user?.email || ''})\nDate & Time: ${whenIst} IST\nFee Paid: ${amountLabel}\nStart call as Host in Therapist Portal: ${portalSessionsUrl}`,
        }).catch((e) => console.error('[BookingConfirmEmail] Therapist email error:', e.message));
      }

      res.json({ ok: true, booking: confirmed, meetingLink: brandedRoomUrl || meetingLink, calendarEventId });
    } finally {
      if (lockToken) await releaseLock(lockKey, lockToken).catch(() => {});
    }
  } catch (err) { next(err); }
});

// ─── Session Extension Payment: Create Razorpay Order ────────────────────────
router.post('/booking/extend/create', paymentRateLimit, authenticate, async (req, res, next) => {
  try {
    const { bookingId } = req.body || {};
    if (!bookingId) return res.status(400).json({ message: 'bookingId is required.' });
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });

    const ext = await cacheGet(`booking:ext:${bookingId}`).catch(() => null);
    if (!ext || !ext.extraMinutes) {
      return res.status(404).json({ message: 'No active session extension request found.' });
    }

    if (isRazorpayConfigured()) {
      const rzp = getRazorpayClient();
      const rzpOrder = await rzp.orders.create({
        amount: ext.amountPaise,
        currency: 'INR',
        receipt: `ext_${booking.id.slice(0, 28)}`,
        notes: { bookingId: booking.id, extensionId: ext.id, extraMinutes: String(ext.extraMinutes) },
      });
      return res.json({
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        extraMinutes: ext.extraMinutes,
      });
    }

    if (isTestCheckoutEnabled()) {
      return res.json({
        testMode: true,
        razorpayOrderId: `order_test_ext_${crypto.randomBytes(6).toString('hex')}`,
        amount: ext.amountPaise,
        currency: 'INR',
        keyId: 'rzp_test_paniquill',
        extraMinutes: ext.extraMinutes,
      });
    }

    return res.status(503).json({ message: 'Razorpay is not configured yet.' });
  } catch (err) { next(err); }
});

// ─── Session Extension Payment: Verify & Extend Live Daily Room + Booking EndsAt ─
router.post('/booking/extend/verify', paymentRateLimit, authenticate, async (req, res, next) => {
  try {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature, testMode } = req.body || {};
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });

    const ext = await cacheGet(`booking:ext:${bookingId}`).catch(() => null);
    if (!ext || !ext.extraMinutes) {
      return res.status(404).json({ message: 'Extension request expired or already completed.' });
    }

    const isDevTest = Boolean(testMode) && isTestCheckoutEnabled() && String(razorpay_order_id || '').startsWith('order_test_ext_');
    if (!isDevTest) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (!safeHexEqual(expected, String(razorpay_signature || ''))) {
        return res.status(400).json({ code: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' });
      }
    }

    const baseEndMs = Math.max(Date.now(), new Date(booking.endsAt).getTime());
    const newEndsAt = new Date(baseEndMs + ext.extraMinutes * 60_000);

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        endsAt: newEndsAt,
        amountPaise: (booking.amountPaise || 0) + (ext.amountPaise || 0),
      },
    });

    if (booking.meetingLink) {
      await extendDailyRoom(booking.meetingLink, newEndsAt, booking.type === 'discovery').catch(() => {});
    }

    await prisma.paymentAttempt.create({
      data: {
        kind: 'booking_extension',
        referenceId: booking.id,
        userId: req.user.id,
        gateway: isDevTest ? 'sandbox' : 'razorpay',
        gatewayOrderId: razorpay_order_id || null,
        gatewayPaymentId: razorpay_payment_id || `pay_ext_${Date.now()}`,
        amountPaise: ext.amountPaise,
        status: 'captured',
      },
    }).catch(() => {});

    await cacheDel(`booking:ext:${booking.id}`).catch(() => {});
    logBookingEvent({
      bookingId: booking.id,
      eventType: 'EXTENSION_PAID',
      actorRole: 'CUSTOMER',
      actorName: req.user?.name || req.user?.email || 'Customer',
      summary: `Paid ₹${((ext.amountPaise || 0) / 100).toLocaleString('en-IN')} for +${ext.extraMinutes} min extension (new end: ${newEndsAt.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })} IST).`,
      meta: { extraMinutes: ext.extraMinutes, amountPaise: ext.amountPaise, newEndsAt: newEndsAt.toISOString(), paymentRef: razorpay_payment_id || null },
    });

    res.json({
      ok: true,
      booking: updated,
      newEndsAt: newEndsAt.toISOString(),
      extraMinutes: ext.extraMinutes,
      message: `Session extended by ${ext.extraMinutes} minutes!`,
    });
  } catch (err) { next(err); }
});

// ─── Release slot immediately when payment fails or is cancelled ──────────────
router.post('/booking/failed', paymentRateLimit, authenticate, async (req, res, next) => {
  try {
    const { bookingId, reason } = req.body;
    const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { therapist: { select: { slug: true } } } });
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (booking.userId && booking.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    if (booking.paidAt || String(booking.status).toLowerCase() === 'confirmed') {
      return res.status(400).json({ message: 'Booking is already paid and confirmed.' });
    }
    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'payment_failed' },
    });
    if (booking.therapist?.slug) await invalidateTherapistSlotsCache(booking.therapist.slug).catch(() => {});
    res.json({ ok: true, released: true, reason: reason || 'Payment failed — slot released.' });
  } catch (err) { next(err); }
});

// ─── Dev-Only Razorpay Test Checkout Page (disabled in production) ────────────
router.get('/test-checkout', async (req, res, next) => {
  try {
    if (!isTestCheckoutEnabled()) {
      return res.status(404).send('Razorpay test checkout is disabled.');
    }
    const { orderId, rzpOrderId } = req.query;
    const order = orderId ? await prisma.order.findUnique({ where: { id: String(orderId) } }) : null;
    const amountRupees = order ? (order.totalPaise / 100).toFixed(2) : '0.00';
    const orderLabel = order ? `#${order.id.slice(0, 8).toUpperCase()}` : 'Demo Order';
    const webUrl = (process.env.WEBSITE_URL || (process.env.CORS_ORIGINS || 'https://www.paniquill.com').split(',')[0]).trim().replace(/\/$/, '');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paniquill — Razorpay Test Checkout</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fdf8f4;font-family:system-ui,-apple-system,sans-serif;color:#003366;padding:20px}
  .card{background:#fff;border:1px solid #ebe0d6;border-radius:18px;max-width:420px;width:100%;padding:28px;box-shadow:0 12px 32px rgba(0,51,102,.08)}
  .badge{display:inline-block;background:#fbeed7;color:#9a6315;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;margin-bottom:12px}
  h1{margin:0 0 6px;font-size:22px} p{margin:0 0 18px;color:#64748b;font-size:14px}
  .amt{font-size:28px;font-weight:700;margin:12px 0 20px;padding:14px;background:#f7eee6;border-radius:12px;text-align:center}
  button{width:100%;padding:12px 18px;border-radius:999px;border:0;font-size:14px;font-weight:600;cursor:pointer;margin-bottom:10px}
  .ok{background:#003366;color:#fff} .fail{background:#fff;color:#9b2c2c;border:1.5px solid #e5a5a5}
  .msg{font-size:13px;margin-top:10px;text-align:center}
</style></head><body>
<div class="card">
  <span class="badge">RAZORPAY TEST MODE (SANDBOX)</span>
  <h1>Paniquill Checkout</h1>
  <p>Order ${orderLabel} ${rzpOrderId ? `• ${String(rzpOrderId).replace(/[^a-zA-Z0-9_-]/g, '')}` : ''}</p>
  <div class="amt">₹${amountRupees}</div>
  <form method="POST" action="/api/payments/test-complete">
    <input type="hidden" name="orderId" value="${order ? order.id : ''}" />
    <input type="hidden" name="rzpOrderId" value="${String(rzpOrderId || '').replace(/[^a-zA-Z0-9_-]/g, '')}" />
    <button class="ok" type="submit" name="outcome" value="success">Simulate Successful Payment</button>
    <button class="fail" type="submit" name="outcome" value="failed">Simulate Failed Payment</button>
  </form>
  <p class="msg"><a href="${webUrl}" style="color:#003366">← Return to Paniquill Store</a></p>
</div></body></html>`);
  } catch (err) { next(err); }
});

router.post('/test-complete', async (req, res, next) => {
  try {
    if (!isTestCheckoutEnabled()) {
      return res.status(404).json({ message: 'Razorpay test checkout is disabled.' });
    }
    const { orderId, rzpOrderId, outcome } = req.body || {};
    const webUrl = (process.env.WEBSITE_URL || (process.env.CORS_ORIGINS || 'https://www.paniquill.com').split(',')[0]).trim().replace(/\/$/, '');

    if (outcome !== 'success') {
      if (orderId) {
        await prisma.paymentAttempt.create({
          data: {
            orderId,
            gateway: 'razorpay_test',
            gatewayOrderId: rzpOrderId || null,
            amountPaise: 0,
            status: 'failed',
            errorCode: 'PAYMENT_FAILED',
            errorDescription: 'Payment was declined or cancelled.',
          },
        }).catch(() => {});
        return res.redirect(`${webUrl}/order/${encodeURIComponent(orderId)}?payment=failed`);
      }
      return res.redirect(`${webUrl}/shop?payment=failed`);
    }

    if (orderId) {
      const fakePayId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
      const order = await prisma.$transaction(async (tx) => {
        const updated = await tx.order.update({
          where: { id: orderId },
          data: { status: 'paid', gatewayOrderId: rzpOrderId || undefined, paymentRef: fakePayId, paidAt: new Date() },
          include: { user: { select: { email: true, name: true } } },
        });
        await tx.paymentAttempt.create({
          data: {
            orderId: updated.id,
            userId: updated.userId,
            gateway: 'razorpay_test',
            gatewayOrderId: rzpOrderId || updated.gatewayOrderId || null,
            gatewayPaymentId: fakePayId,
            amountPaise: updated.totalPaise,
            status: 'captured',
            method: 'test_sandbox',
          },
        }).catch(() => {});
        await tx.orderEvent.create({
          data: {
            orderId: updated.id,
            type: 'payment_verified',
            message: `Sandbox Razorpay payment verified (${fakePayId}) — ₹${(updated.totalPaise / 100).toFixed(2)}`,
          },
        });
        return updated;
      });

      const to = order.user?.email || order.address?.email;
      if (to) enqueue('email', 'order_confirmation', { to, order }).catch(() => {});
      enqueue('alerts', 'payment_captured', {
        channel: 'orders',
        title: `Test Order Paid #${order.id.slice(0, 8)}`,
        message: `₹${(order.totalPaise / 100).toFixed(2)} via Razorpay Test Checkout (${fakePayId})`,
      }).catch(() => {});

      return res.redirect(`${webUrl}/order/${encodeURIComponent(order.id)}?payment=success`);
    }

    res.redirect(`${webUrl}/shop?payment=test_ok`);
  } catch (err) { next(err); }
});

module.exports = router;
