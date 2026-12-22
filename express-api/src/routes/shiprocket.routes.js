'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { idempotency } = require('../middleware/idempotency');
const { cacheGet, cacheSet } = require('../lib/redis');
const { enqueue } = require('../lib/queues');

let cachedToken = null;
let tokenExpiresAt = null;

async function getShiprocketToken() {
  if (cachedToken && tokenExpiresAt && tokenExpiresAt > Date.now()) {
    return cachedToken;
  }
  const email = process.env.SHIPROCKET_EMAIL;
  const password = process.env.SHIPROCKET_PASSWORD;
  if (!email || !password) return null;

  try {
    const res = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    cachedToken = data.token;
    tokenExpiresAt = Date.now() + 9 * 24 * 3600 * 1000;
    return cachedToken;
  } catch (err) {
    console.error('Shiprocket auth error:', err.message);
    return null;
  }
}

// ─── Public: Pincode serviceability + ETA (Redis cached 15 min) ───────────────
router.get('/serviceability', async (req, res, next) => {
  try {
    const pincode = String(req.query.pincode || '').trim();
    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({ message: 'Valid 6-digit Indian pincode is required.' });
    }
    const weight = Number(req.query.weight || 0.5);
    const cacheKey = `cache:shiprocket:pin:${pincode}:${weight}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const token = await getShiprocketToken();
    const pickupPin = process.env.SHIPROCKET_PICKUP_PINCODE || '560001';

    let payload;
    if (token) {
      const url = `https://apiv2.shiprocket.in/v1/external/courier/serviceability/?pickup_postcode=${pickupPin}&delivery_postcode=${pincode}&cod=0&weight=${weight}`;
      const sRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await sRes.json();
      const couriers = data?.data?.available_courier_companies || [];
      const fastest = couriers.sort((a, b) => Number(a.estimated_delivery_days) - Number(b.estimated_delivery_days))[0];
      payload = {
        serviceable: couriers.length > 0,
        pincode,
        estimatedDays: fastest ? Number(fastest.estimated_delivery_days) : null,
        courierName: fastest?.courier_name || null,
        source: 'shiprocket',
      };
    } else {
      // Fallback estimate when Shiprocket keys aren't configured yet
      payload = {
        serviceable: true,
        pincode,
        estimatedDays: 4,
        courierName: 'Pan-India Express',
        source: 'estimate',
      };
    }

    await cacheSet(cacheKey, payload, 900);
    res.json(payload);
  } catch (err) { next(err); }
});

// ─── Admin: Status check ──────────────────────────────────────────────────────
router.get('/status', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (_req, res) => {
  const token = await getShiprocketToken();
  res.json({
    configured: Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD),
    connected: Boolean(token),
  });
});

// ─── Admin: Create shipment (Shiprocket API OR manual courier/AWB) ────────────
router.post('/create-shipment/:orderId', authenticate, requirePermission('shipments:write'), idempotency(), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.orderId },
      include: { orderItems: true, user: { select: { email: true, name: true } } },
    });
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const { provider = 'shiprocket', carrier, awbCode, trackingUrl, weight = 0.5 } = req.body || {};

    let shipmentData = {
      orderId: order.id,
      provider,
      courierName: carrier || null,
      awbCode: awbCode || null,
      trackingUrl: trackingUrl || null,
      status: awbCode ? 'shipped' : 'created',
      shippedAt: awbCode ? new Date() : null,
    };

    if (provider === 'shiprocket') {
      const token = await getShiprocketToken();
      if (!token) {
        return res.status(400).json({
          message: 'Shiprocket account not configured yet. Pass provider: "manual" with carrier & awbCode to fulfil manually.',
        });
      }

      const addr = order.address || {};
      const lines = order.orderItems.length ? order.orderItems : (Array.isArray(order.items) ? order.items : []);
      const body = {
        order_id: order.id,
        order_date: new Date(order.createdAt).toISOString().slice(0, 10),
        pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
        billing_customer_name: addr.name || 'Customer',
        billing_last_name: '',
        billing_address: addr.line1 || '',
        billing_city: addr.city || '',
        billing_pincode: addr.pincode || '',
        billing_state: addr.state || '',
        billing_country: addr.country || 'India',
        billing_email: order.user?.email || addr.email || 'order@paniquill.com',
        billing_phone: addr.phone || '',
        shipping_is_billing: true,
        order_items: lines.map((i) => ({
          name: i.title || i.name || 'Paniquill Journal',
          sku: i.sku || 'SKU-PQ',
          units: i.qty || 1,
          selling_price: (i.unitPricePaise || i.unitPaise || 0) / 100,
        })),
        payment_method: 'Prepaid',
        sub_total: order.subtotalPaise / 100,
        length: 20,
        breadth: 15,
        height: 5,
        weight,
      };

      const sRes = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await sRes.json();
      if (!sRes.ok || !data.order_id) {
        return res.status(400).json({ message: data.message || 'Shiprocket rejected shipment request.', details: data });
      }
      shipmentData.shiprocketOrderId = String(data.order_id);
      shipmentData.shipmentId = data.shipment_id ? String(data.shipment_id) : null;
      shipmentData.awbCode = data.awb_code || null;
      shipmentData.courierName = data.courier_name || carrier || 'Shiprocket';
    }

    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.shipment.create({ data: shipmentData });

      // Mark order items fulfilled & update order status + tracking fields
      for (const item of order.orderItems) {
        await tx.orderItem.update({
          where: { id: item.id },
          data: { fulfilledQty: item.qty },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: shipmentData.awbCode ? 'shipped' : 'processing',
          carrier: shipmentData.courierName,
          trackingId: shipmentData.awbCode || shipmentData.shiprocketOrderId,
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: 'shipment_created',
          message: `Shipment created via ${shipmentData.courierName || provider}${shipmentData.awbCode ? ` (AWB: ${shipmentData.awbCode})` : ''}`,
          meta: { shipmentId: created.id, awbCode: shipmentData.awbCode },
          actorId: req.user.id,
        },
      });

      return created;
    });

    const to = order.user?.email || order.address?.email;
    if (to && shipment.awbCode) {
      const ordersFrom = `"${process.env.EMAIL_FROM_NAME || 'Paniquill'} Orders" <${process.env.EMAIL_FROM_ORDERS || 'orders@paniquill.com'}>`;
      enqueue('email', 'generic', {
        from: ordersFrom,
        to,
        subject: `Your Paniquill Order #${order.id.slice(0, 8)} has shipped!`,
        text: `Carrier: ${shipment.courierName || 'Courier'}\nTracking ID: ${shipment.awbCode}\n${shipment.trackingUrl || ''}`,
      }).catch(() => {});
    }

    res.status(201).json({ ok: true, shipment });
  } catch (err) { next(err); }
});

// ─── Shiprocket Tracking Webhook ──────────────────────────────────────────────
const STATUS_MAP = {
  'PICKED UP': 'shipped',
  'IN TRANSIT': 'in_transit',
  'OUT FOR DELIVERY': 'out_for_delivery',
  'DELIVERED': 'delivered',
  'RTO INITIATED': 'rto',
  'RTO DELIVERED': 'rto',
  'CANCELLED': 'cancelled',
};

router.post('/webhook', async (req, res, next) => {
  try {
    const expectedToken = process.env.SHIPROCKET_WEBHOOK_TOKEN || '';
    const providedToken = String(req.headers['x-api-key'] || '');
    if (!expectedToken) {
      return res.status(503).json({ message: 'Shiprocket webhook token not configured.' });
    }
    if (
      providedToken.length !== expectedToken.length ||
      !crypto.timingSafeEqual(Buffer.from(providedToken), Buffer.from(expectedToken))
    ) {
      return res.status(401).json({ message: 'Invalid webhook token.' });
    }

    const { awb, current_status, scans } = req.body || {};
    if (!awb) return res.status(400).json({ message: 'Missing awb.' });

    const shipment = await prisma.shipment.findFirst({ where: { awbCode: String(awb) } });
    if (!shipment) return res.json({ ok: true, ignored: true });

    const mapped = STATUS_MAP[String(current_status || '').toUpperCase()] || 'in_transit';
    const isDelivered = mapped === 'delivered';

    await prisma.$transaction([
      prisma.shipment.update({
        where: { id: shipment.id },
        data: {
          status: mapped,
          checkpoints: Array.isArray(scans) ? scans : shipment.checkpoints,
          ...(isDelivered ? { deliveredAt: new Date() } : {}),
        },
      }),
      prisma.order.update({
        where: { id: shipment.orderId },
        data: {
          status: mapped,
          ...(isDelivered ? { deliveredAt: new Date() } : {}),
        },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: shipment.orderId,
          type: 'shipment_tracking_update',
          message: `Courier update (${awb}): ${current_status || mapped}`,
        },
      }),
    ]);

    res.json({ ok: true, status: mapped });
  } catch (err) { next(err); }
});

module.exports = router;
