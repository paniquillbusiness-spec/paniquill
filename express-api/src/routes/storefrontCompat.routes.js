'use strict';
const router = require('express').Router();
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { requireHubAccess, hasActiveHubAccess } = require('../middleware/requireHubAccess');
const { writeRateLimit } = require('../middleware/rateLimit');
const { cacheGet, cacheSet, cacheDelPrefix, acquireLock, releaseLock } = require('../lib/redis');
const { generateText } = require('../lib/ai');
const { sendMail, sendOrderConfirmation, sendBookingConfirmation } = require('../lib/mail');
const { createCalendarEvent } = require('../lib/googleCalendar');
const { sendWhatsAppTemplate } = require('../lib/whatsapp');
const { enqueue } = require('../lib/queues');
const authStore = require('../lib/authStore');
const { encrypt, decrypt } = require('../lib/crypto');
const packEnc = (obj) => encrypt(JSON.stringify(obj));
const unpackEnc = (enc) => {
  if (!enc) return {};
  try { return JSON.parse(decrypt(enc)); } catch { return {}; }
};
const { clearAuthCookies } = require('../lib/tokens');

// ─── Helpers ──────────────────────────────────────────────────────────────────
const SLUG_TO_DB = {
  journal: 'anxiety-management-journal',
  careinabox: 'care-in-a-box',
  bundle: 'paniquill-bundle',
};
const DB_TO_UI_SLUG = {
  'anxiety-management-journal': 'journal',
  'care-in-a-box': 'careinabox',
  'paniquill-bundle': 'bundle',
};
const DEFAULT_PRODUCT_IMAGES = {
  journal: ['/img/sceneJournal.webp', '/img/cover.webp', '/img/spread.webp', '/img/jpage.webp'],
  careinabox: ['/img/sceneCare.webp', '/img/careBox.webp', '/img/careOpen.webp', '/img/giftWrap.webp'],
  bundle: ['/img/sceneBundle.webp', '/img/sceneBundlePeach.webp', '/img/boxJ.webp', '/img/giftWrap.webp'],
};

function parseImages(raw, uiSlug) {
  let list = [];
  if (Array.isArray(raw)) list = raw.filter(Boolean);
  else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      list = Array.isArray(parsed) ? parsed.filter(Boolean) : [raw.trim()];
    } catch {
      list = raw.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  if (list.length > 0) return list;
  return DEFAULT_PRODUCT_IMAGES[uiSlug] || DEFAULT_PRODUCT_IMAGES.journal;
}

function formatProduct(p) {
  const uiSlug = DB_TO_UI_SLUG[p.slug] || p.slug;
  return {
    id: p.id,
    slug: uiSlug,
    dbSlug: p.slug,
    name: p.name,
    tagline: p.tagline || '',
    description: p.description || '',
    price: p.pricePaise,
    mrp: p.mrpPaise || p.pricePaise,
    stock: p.stock,
    inStock: p.stock > 0,
    badge: uiSlug === 'bundle' ? 'Best value' : uiSlug === 'journal' ? 'Bestseller' : null,
    category: p.category || 'Journal',
    images: parseImages(p.images, uiSlug),
    includes: Array.isArray(p.highlights) ? p.highlights : [],
    details: Array.isArray(p.highlights) && p.highlights.length
      ? p.highlights.join(' · ')
      : `${p.weightGrams || 350}g · Packed by hand in Bangalore · ${p.gstPercent || 18}% GST included`,
  };
}

function formatTherapist(t) {
  const photo = t.photoUrl && (t.photoUrl.startsWith('/img/') || t.photoUrl.startsWith('/uploads/') || t.photoUrl.startsWith('http'))
    ? t.photoUrl
    : null;
  const showPrice = Boolean(t.showPrice);
  const feePaise = t.feePaise != null ? Number(t.feePaise) : null;
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    qualification: t.credentials || t.qualifications || '',
    city: t.city || '',
    years: t.yearsExperience ?? null,
    bio: t.fullBio || t.shortBio || '',
    photo,
    specialities: Array.isArray(t.expertise) ? t.expertise.filter(Boolean) : [],
    languages: Array.isArray(t.languages) ? t.languages.filter(Boolean) : [],
    sessionMinutes: t.sessionMinutes ?? null,
    sessionMode: t.sessionMode || '',
    showPrice,
    price: showPrice && feePaise != null ? feePaise : null,
    checkoutPricePaise: feePaise,
    discoveryEnabled: Boolean(t.discoveryEnabled),
  };
}

function getRazorpay() {
  if (process.env.RAZORPAY_TEST_MODE === 'true') return null;
  const k = process.env.RAZORPAY_KEY_ID || '';
  const s = process.env.RAZORPAY_KEY_SECRET || '';
  if (!k || !s || k.includes('placeholder') || s.includes('placeholder')) return null;
  const Razorpay = require('razorpay');
  return new Razorpay({ key_id: k, key_secret: s });
}

// ─── 1. Blog Posts (PostgreSQL blog_posts) ────────────────────────────────────
const FALLBACK_BLOG_COVERS = [
  '/img/nightJournal.webp',
  '/img/chaiNote.webp',
  '/img/reading.webp',
  '/img/balcony.webp',
  '/img/parkWalk.webp',
  '/img/breathWindow.webp',
  '/img/handsFidget.webp',
  '/img/seedling.webp',
  '/img/chaiHands.webp',
];

function resolveBlogCover(coverImage, idx = 0) {
  if (coverImage && (coverImage.startsWith('/img/') || coverImage.startsWith('/uploads/') || coverImage.startsWith('http'))) {
    return coverImage;
  }
  return FALLBACK_BLOG_COVERS[idx % FALLBACK_BLOG_COVERS.length];
}

router.get('/posts', async (req, res, next) => {
  try {
    const cat = req.query.category ? String(req.query.category).trim() : null;
    const where = { publishedAt: { not: null }, ...(cat ? { category: { equals: cat, mode: 'insensitive' } } : {}) };
    const rows = await prisma.blogPost.findMany({ where, orderBy: { publishedAt: 'desc' }, take: 60 });
    const posts = rows.map((p, idx) => ({
      slug: p.slug,
      title: p.title,
      subtitle: p.excerpt || '',
      cover: resolveBlogCover(p.coverImage, idx),
      category: p.category || 'Wellbeing',
      tags: [],
      author_name: p.authorName || 'Paniquill Team',
      published_at: p.publishedAt,
      minutes: p.readMinutes || 4,
    }));
    res.json({ posts });
  } catch (err) { next(err); }
});

router.get('/posts/:slug', async (req, res, next) => {
  try {
    const p = await prisma.blogPost.findUnique({ where: { slug: req.params.slug } });
    if (!p || !p.publishedAt) return res.status(404).json({ message: 'Post not found.' });
    res.json({
      post: {
        slug: p.slug,
        title: p.title,
        subtitle: p.excerpt || '',
        cover: resolveBlogCover(p.coverImage, p.slug.length),
        body: p.body || p.bodyHtml || '',
        bodyHtml: p.bodyHtml || '',
        category: p.category || 'Wellbeing',
        tags: [],
        author_name: p.authorName || 'Paniquill Team',
        published_at: p.publishedAt,
        minutes: p.readMinutes || 4,
      },
    });
  } catch (err) { next(err); }
});

// ─── 2. Products & Cart Quote & Pincode ───────────────────────────────────────
router.get('/products', async (_req, res, next) => {
  try {
    const rows = await prisma.product.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } });
    res.json({ products: rows.map(formatProduct) });
  } catch (err) { next(err); }
});

router.get('/products/:slug', async (req, res, next) => {
  try {
    const rawSlug = req.params.slug;
    const dbSlug = SLUG_TO_DB[rawSlug] || rawSlug;
    const p = await prisma.product.findFirst({
      where: { active: true, OR: [{ slug: rawSlug }, { slug: dbSlug }] },
    });
    if (!p) return res.status(404).json({ message: 'Product not found.' });
    res.json({ product: formatProduct(p) });
  } catch (err) { next(err); }
});

async function priceCart(items, rawCoupon) {
  if (!Array.isArray(items) || !items.length) {
    const err = new Error('Cart is empty.');
    err.status = 400;
    throw err;
  }
  const dbSlugs = items.map((i) => SLUG_TO_DB[i.slug] || i.slug);
  const allSlugs = [...new Set([...items.map((i) => i.slug), ...dbSlugs])];
  const rows = await prisma.product.findMany({ where: { slug: { in: allSlugs }, active: true } });

  const lines = items.map((i) => {
    const qty = Math.max(1, Math.min(10, parseInt(i.qty, 10) || 1));
    const targetDb = SLUG_TO_DB[i.slug] || i.slug;
    const p = rows.find((x) => x.slug === i.slug || x.slug === targetDb);
    if (!p) {
      const err = new Error('One of the items is no longer available.');
      err.status = 400;
      throw err;
    }
    if (p.stock < qty) {
      const err = new Error(`Only ${p.stock} left of ${p.name}.`);
      err.status = 409;
      throw err;
    }
    const uiSlug = DB_TO_UI_SLUG[p.slug] || p.slug;
    const imgs = parseImages(p.images, uiSlug);
    return {
      productId: p.id,
      slug: uiSlug,
      name: p.name,
      qty,
      unit: p.pricePaise,
      total: p.pricePaise * qty,
      image: imgs[0] || null,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const shipping = 0;

  let discountPaise = 0;
  let couponCode = null;
  let couponMessage = '';
  const codeStr = String(rawCoupon || '').trim().toUpperCase();
  if (codeStr) {
    const c = await prisma.coupons.findUnique({ where: { code: codeStr } }).catch(() => null);
    if (!c || !c.active) {
      couponMessage = 'Invalid or inactive promo code.';
    } else if (c.expiresAt && c.expiresAt <= new Date()) {
      couponMessage = 'This promo code has expired.';
    } else if (c.maxUses && c.used >= c.maxUses) {
      couponMessage = 'This promo code has reached its usage limit.';
    } else {
      discountPaise = c.percentOff > 0
        ? Math.floor((subtotal * c.percentOff) / 100)
        : Math.min(c.amountOffPaise || 0, subtotal);
      couponCode = c.code;
      couponMessage = `Code ${c.code} applied!`;
    }
  }

  return {
    lines,
    subtotal,
    discountPaise,
    couponCode,
    couponMessage,
    shipping,
    total: Math.max(0, subtotal - discountPaise) + shipping,
  };
}

router.post('/cart/quote', async (req, res, next) => {
  try {
    res.json(await priceCart(req.body?.items, req.body?.couponCode));
  } catch (err) { next(err); }
});

router.get('/pincode/:pin', (req, res) => {
  const pin = String(req.params.pin || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(pin)) {
    return res.status(400).json({ message: 'Enter a valid 6-digit pincode.' });
  }
  res.json({ deliverable: true, days: '3–5 business days', message: 'We deliver here. Free shipping across India.' });
});

// ─── 3. Checkout, Orders & Verification ───────────────────────────────────────
router.post('/checkout', optionalAuth, writeRateLimit, async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = String(b.phone || '').trim();
    const addr = b.address || {};
    if (name.length < 2 || !email.includes('@') || phone.length < 10) {
      return res.status(400).json({ message: 'Please provide a valid name, email, and 10-digit phone number.' });
    }
    if (!addr.line1 || !addr.city || !addr.state || !/^[1-9][0-9]{5}$/.test(String(addr.pincode || ''))) {
      return res.status(400).json({ message: 'Please enter a complete delivery address with a valid 6-digit pincode.' });
    }

    const priced = await priceCart(b.items, b.couponCode);
    const rzp = getRazorpay();
    let rzpOrder = null;
    const orderNumber = Math.floor(100000 + Math.random() * 900000);

    const order = await prisma.order.create({
      data: {
        userId: req.user?.id || null,
        items: priced.lines,
        address: { name, email, phone, label: b.saveAs || addr.label || 'Home', ...addr },
        gift: b.giftNote ? { note: String(b.giftNote).slice(0, 300), hidePrices: Boolean(b.hidePrices) } : null,
        subtotalPaise: priced.subtotal,
        discountPaise: priced.discountPaise || 0,
        couponCode: priced.couponCode || null,
        totalPaise: priced.total,
        status: rzp ? 'pending' : 'paid',
        paidAt: rzp ? null : new Date(),
        paymentRef: rzp ? null : `sandbox_${Date.now()}`,
      },
    });

    if (priced.couponCode) {
      await prisma.coupons.update({
        where: { code: priced.couponCode },
        data: { used: { increment: 1 } },
      }).catch(() => {});
    }

    if (rzp) {
      rzpOrder = await rzp.orders.create({
        amount: priced.total,
        currency: 'INR',
        receipt: `PQ${orderNumber}`,
        notes: { orderId: order.id },
      });
      await prisma.order.update({ where: { id: order.id }, data: { gatewayOrderId: rzpOrder.id } });
    } else {
      for (const l of priced.lines) {
        await prisma.product.updateMany({
          where: { id: l.productId, stock: { gte: l.qty } },
          data: { stock: { decrement: l.qty } },
        });
      }
      sendOrderConfirmation({ to: email, orderId: order.id, totalPaise: priced.total, items: priced.lines }).catch(() => {});
    }

    await prisma.paymentAttempt.create({
      data: {
        kind: 'order',
        referenceId: order.id,
        userId: req.user?.id || null,
        gateway: rzp ? 'razorpay' : 'sandbox',
        gatewayOrderId: rzpOrder?.id || null,
        amountPaise: priced.total,
        status: rzp ? 'created' : 'captured',
      },
    }).catch(() => {});

    res.status(201).json({
      orderId: order.id,
      number: order.id.slice(0, 8).toUpperCase(),
      total: priced.total,
      razorpay: rzpOrder
        ? { keyId: process.env.RAZORPAY_KEY_ID, orderId: rzpOrder.id, amount: priced.total, currency: 'INR' }
        : null,
    });
  } catch (err) { next(err); }
});

router.post('/checkout/verify', async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    const expected = crypto.createHmac('sha256', secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    if (!secret || expected !== razorpay_signature) {
      return res.status(400).json({ message: 'Payment signature could not be verified.' });
    }
    const order = await prisma.order.findFirst({ where: { gatewayOrderId: razorpay_order_id } });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: 'paid', paymentRef: razorpay_payment_id, paidAt: new Date() },
    });
    res.json({ orderId: updated.id, number: updated.id.slice(0, 8).toUpperCase(), status: updated.status });
  } catch (err) { next(err); }
});

router.post('/checkout/failed', async (req, res, next) => {
  try {
    const { orderId } = req.body || {};
    if (orderId) {
      await prisma.order.updateMany({ where: { id: orderId, status: 'pending' }, data: { status: 'failed' } });
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/orders/:id', optionalAuth, async (req, res, next) => {
  try {
    const o = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!o) return res.status(404).json({ message: 'Order not found.' });
    if (o.userId && req.user && req.user.id !== o.userId && !['OWNER', 'ADMIN', 'owner', 'admin'].includes(req.user.role)) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const addr = o.address || {};
    res.json({
      order: {
        id: o.id,
        number: o.id.slice(0, 8).toUpperCase(),
        name: addr.name || 'Customer',
        email: addr.email || '',
        items: Array.isArray(o.items) ? o.items : [],
        subtotal_paise: o.subtotalPaise || o.totalPaise,
        shipping_paise: 0,
        total_paise: o.totalPaise,
        status: o.status,
        address: addr,
        gift_note: o.gift?.note || null,
        created_at: o.createdAt,
      },
    });
  } catch (err) { next(err); }
});

router.get('/my/orders', authenticate, async (req, res, next) => {
  try {
    const rows = await prisma.order.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      orders: rows.map((o) => ({
        id: o.id,
        number: o.id.slice(0, 8).toUpperCase(),
        items: Array.isArray(o.items) ? o.items : [],
        total_paise: o.totalPaise,
        status: o.status,
        created_at: o.createdAt,
      })),
    });
  } catch (err) { next(err); }
});

const { getTherapistSlots, invalidateTherapistSlotsCache } = require('../lib/therapistSlots');
const { isDailyConfigured, createDailyRoom } = require('../lib/dailyVideo');

// ─── 4. Therapists, Real-Time Slots, Matchmaker & Bookings ───────────────────
router.get('/therapists', async (_req, res, next) => {
  try {
    const rows = await prisma.therapist.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } });
    res.json({ therapists: rows.map(formatTherapist) });
  } catch (err) { next(err); }
});

router.get('/therapists/:slug', async (req, res, next) => {
  try {
    const t = await prisma.therapist.findFirst({ where: { slug: req.params.slug, active: true } });
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });
    const slotData = await getTherapistSlots(t, { type: req.query.type });
    res.set('Cache-Control', 'no-store');
    res.json({
      therapist: formatTherapist(t),
      slots: slotData.flatSlots,
      updatedAt: slotData.updatedAt,
    });
  } catch (err) { next(err); }
});

router.post('/match', async (req, res, next) => {
  try {
    const concerns = Array.isArray(req.body?.concerns) ? req.body.concerns : [];
    const languages = Array.isArray(req.body?.languages) ? req.body.languages : [];
    const rows = await prisma.therapist.findMany({ where: { active: true } });
    const ranked = rows.map((t) => {
      const ft = formatTherapist(t);
      const why = [];
      const sp = concerns.filter((c) => ft.specialities.some((s) => s.toLowerCase().includes(c.toLowerCase())));
      const lg = languages.filter((l) => ft.languages.some((s) => s.toLowerCase() === l.toLowerCase()));
      if (sp.length) why.push(`Focuses on ${sp.join(' and ').toLowerCase()}`);
      if (lg.length) why.push(`Speaks ${lg.join(' and ')}`);
      if (ft.years) why.push(`${ft.years} years of clinical practice`);
      return { therapist: ft, score: sp.length * 3 + lg.length * 2 + 1, why };
    }).sort((a, b) => b.score - a.score).slice(0, 3);

    if (ranked.length && (concerns.length || languages.length)) {
      const top = ranked[0];
      const ck = `ai:match:${top.therapist.slug}:${concerns.join(',').toLowerCase()}:${languages.join(',').toLowerCase()}`;
      let aiReason = await cacheGet(ck).catch(() => null);
      if (!aiReason) {
        aiReason = await generateText({
          system: 'You write a single calm, warm sentence (max 18 words) explaining why a therapist fits a user. No medical diagnosis, no emojis, no quotes.',
          prompt: `Therapist: ${top.therapist.name} (${top.therapist.credentials || 'Clinical Psychologist'}), specialities: ${top.therapist.specialities.join(', ')}, languages: ${top.therapist.languages.join(', ')}. User wants support with: ${concerns.join(', ') || 'general wellbeing'}, language: ${languages.join(', ') || 'any'}.`,
          maxTokens: 60,
          temperature: 0.5,
        });
        if (aiReason) await cacheSet(ck, aiReason, 3600).catch(() => {});
      }
      if (aiReason) top.why = [aiReason, ...top.why.slice(0, 2)];
    }

    res.json({ matches: ranked });
  } catch (err) { next(err); }
});

router.post('/bookings', optionalAuth, writeRateLimit, async (req, res, next) => {
  try {
    const b = req.body || {};
    const slug = String(b.therapist || '').trim();
    const startsAt = new Date(b.startsAt);
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const phone = b.phone ? String(b.phone).trim().slice(0, 32) : null;

    if (!slug || Number.isNaN(startsAt.getTime()) || name.length < 2 || !email.includes('@')) {
      return res.status(400).json({ message: 'Please select a slot and enter your name and valid email.' });
    }
    const t = await prisma.therapist.findFirst({ where: { slug, active: true } });
    if (!t) return res.status(404).json({ message: 'Therapist not found.' });

    const lockKey = `slot:${t.id}:${startsAt.toISOString()}`;
    const lockVal = await acquireLock(lockKey, 15);
    if (!lockVal) return res.status(409).json({ message: 'That slot is currently being booked. Please choose another.' });

    try {
      const clash = await prisma.booking.findFirst({
        where: { therapistId: t.id, startsAt, status: { in: ['pending', 'confirmed'] } },
      });
      if (clash) return res.status(409).json({ message: 'That time was just taken. Please choose another.' });

      const endsAt = new Date(startsAt.getTime() + 15 * 60000);
      let meetingLink = null;
      if (isDailyConfigured()) {
        const room = await createDailyRoom({ startsAt, endsAt, isDiscovery: true });
        meetingLink = room?.roomUrl || null;
      }
      if (!meetingLink) {
        const calEvent = await createCalendarEvent({
          calendarId: t.googleCalendarId,
          summary: `Paniquill Discovery Call with ${t.name}`,
          description: `Booked via Paniquill (Free 15-min Discovery Call) for ${name}.`,
          startsAt,
          endsAt,
          attendeeEmail: email,
        });
        meetingLink = calEvent?.meetingLink || t.meetingLink || null;
      }

      const booking = await prisma.booking.create({
        data: {
          therapistId: t.id,
          userId: req.user?.id || null,
          type: 'discovery',
          startsAt,
          endsAt,
          status: 'confirmed',
          amountPaise: 0,
          meetingLink,
          customerPhone: phone,
        },
      });

      sendBookingConfirmation({ to: email, therapistName: t.name, startsAt, meetingLink }).catch(() => {});
      if (phone) {
        sendWhatsAppTemplate({
          to: phone,
          templateName: 'booking_confirmed',
          params: [name, t.name, startsAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), meetingLink],
        }).catch(() => {});
      }
      await invalidateTherapistSlotsCache(t.slug);
      res.status(201).json({ booking: { id: booking.id, starts_at: booking.startsAt, meetingLink } });
    } finally {
      await releaseLock(lockKey, lockVal);
    }
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ message: 'That time was just taken. Please choose another.' });
    next(err);
  }
});

// ─── 5. Public Anxiety Meter, Messages, Newsletter ───────────────────────────
router.post('/meter', optionalAuth, async (req, res, next) => {
  try {
    const answers = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
    if (answers.length !== 7 || answers.some((n) => Number.isNaN(n) || n < 0 || n > 3)) {
      return res.status(400).json({ message: 'Please answer all 7 questions.' });
    }
    const score = answers.reduce((s, x) => s + x, 0);
    const band = score <= 4 ? 'Minimal' : score <= 9 ? 'Mild' : score <= 14 ? 'Moderate' : 'Severe';
    let saved = false;
    if (req.user) {
      const canSave = await hasActiveHubAccess(req.user.id, req.user.role);
      if (canSave) {
        await prisma.hub_meter_results.create({
          data: { userId: req.user.id, enc: packEnc({ score, band, answers }) },
        });
        saved = true;
      }
    }
    res.json({ score, band, saved });
  } catch (err) { next(err); }
});

router.post('/messages', writeRateLimit, async (req, res, next) => {
  try {
    const b = req.body || {};
    const kind = String(b.kind || 'contact');
    const name = String(b.name || '').trim().slice(0, 120);
    const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
    const phone = b.phone ? String(b.phone).trim().slice(0, 32) : '';
    const topic = String(b.meta?.topic || kind || 'general').trim().slice(0, 48);
    const body = String(b.body || '').trim().slice(0, 4000);
    if (name.length < 2 || !email.includes('@') || body.length < 2) {
      return res.status(400).json({ message: 'Please enter your name, valid email, and message.' });
    }

    let ticketNumber = null;

    if (kind === 'collaboration') {
      const collab = await prisma.collaboration.create({
        data: {
          fullName: name,
          email,
          phone: phone || 'Not provided',
          collabType: b.meta?.role || 'Other',
          organization: b.meta?.organization || null,
          proposal: body,
          status: 'new',
        },
      });
      enqueue('alerts', 'collaboration_received', {
        channel: 'support',
        title: `New Collaboration Inquiry (${collab.collabType})`,
        message: `${name} <${email}>${phone ? ` (${phone})` : ''} — ${body.slice(0, 160)}`,
      }).catch(() => {});
    } else {
      // 1. Save in contact_messages (Admin -> Messages)
      await prisma.contactMessage.create({
        data: {
          topic,
          name,
          email,
          phone: phone || null,
          message: body,
          handled: false,
        },
      });

      // 2. Mirror into unified Support Desk (Admin -> Support Inbox) with clean subject
      const firstLine = body.split(/[\r\n]+/)[0].trim().replace(/\s+/g, ' ');
      const smartSubject = firstLine.length >= 6
        ? (firstLine.length > 78 ? `${firstLine.slice(0, 75).trim()}…` : firstLine)
        : `${topic.charAt(0).toUpperCase() + topic.slice(1)} enquiry from ${name}`;

      ticketNumber = `TKT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const matchedUser = await prisma.user.findUnique({ where: { email }, select: { id: true } }).catch(() => null);

      const ticket = await prisma.supportTicket.create({
        data: {
          ticketNumber,
          userId: matchedUser?.id || null,
          customerName: name,
          customerEmail: email,
          customerPhone: phone || null,
          channel: 'contact_form',
          subject: smartSubject,
          category: topic.toLowerCase(),
          status: 'open',
          priority: 'normal',
          slaDueAt: new Date(Date.now() + 24 * 3600 * 1000),
          messages: {
            create: {
              senderType: 'customer',
              senderId: matchedUser?.id || null,
              body,
            },
          },
        },
      });

      // 3. Push real-time Zoho Cliq #support alert via BullMQ
      enqueue('alerts', 'contact_enquiry', {
        channel: 'support',
        title: `Contact Enquiry (${ticket.ticketNumber})`,
        message: `${name} <${email}>${phone ? ` | ${phone}` : ''} — ${topic}: ${body.slice(0, 160)}`,
      }).catch(() => {});
    }

    // 4. Send Zoho Mail confirmation with [TKT-...] tag so customer replies auto-sync back into the ticket
    sendMail({
      to: email,
      subject: ticketNumber ? `[${ticketNumber}] We received your message — Paniquill Support` : 'We received your message — Paniquill',
      text: `Hi ${name},\n\nThank you for reaching out to Paniquill.${ticketNumber ? ` Your support ticket reference is ${ticketNumber}.` : ''}\n\nOur team has received your message and will reply shortly. You can reply directly to this email to add more details.\n\nWarmly,\nPaniquill Support`,
    }).catch(() => {});

    res.status(201).json({ ok: true, ticketNumber });
  } catch (err) { next(err); }
});

router.post('/subscribe', writeRateLimit, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email.includes('@')) return res.status(400).json({ message: 'Please enter a valid email address.' });
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: {},
      create: { email },
    }).catch(() => {});
    res.status(201).json({ ok: true });
  } catch (err) { next(err); }
});

// ─── 6. Logged-in Hub Endpoints (Encrypted PostgreSQL) ───────────────────────
const PROMPTS = {
  Calm: ['What helped you feel steady today?', 'Describe a small moment you want to remember.'],
  Happy: ['What made you smile today, and who was there?', 'How can you make a little more room for this feeling?'],
  Angry: ['What boundary was crossed today, and what do you need now?'],
  Hopeful: ['What are you looking forward to this week?', 'What is one kind thing you can do for future you?'],
  Tired: ['What can wait until tomorrow?', 'Where could you rest for five minutes today?'],
  Anxious: ['What would help you feel a little safer right now?', 'Write the worry down, then write one thing you can control.'],
  Sad: ['What would you say to a friend who felt this way?', 'Who or what has comforted you before?'],
  Overwhelmed: ['List everything on your mind, then circle just one.', 'What is the smallest next step?'],
  default: ['What is one small thing that went right today?', 'What is one worry you can set down today?'],
};

const dayKey = (d) => new Date(new Date(d).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);

router.post('/hub/checkins', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const { mood, intensity = 3, note = '' } = req.body || {};
    if (!mood) return res.status(400).json({ message: 'Please choose a mood.' });
    const cleanMood = String(mood).slice(0, 40);
    const cleanInt = Math.max(1, Math.min(5, parseInt(intensity, 10) || 3));
    const cleanNote = note ? String(note).slice(0, 500) : '';
    const row = await prisma.hub_mood_entries.create({
      data: {
        userId: req.user.id,
        enc: packEnc({ mood: cleanMood, intensity: cleanInt, note: cleanNote }),
      },
    });
    res.status(201).json({ checkin: { id: row.id, mood: cleanMood, intensity: cleanInt, note: cleanNote, created_at: row.createdAt } });
  } catch (err) { next(err); }
});

router.get('/hub/checkins', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const days = Math.min(90, parseInt(req.query.days, 10) || 7);
    const since = new Date(Date.now() - days * 86400000);
    const rows = await prisma.hub_mood_entries.findMany({
      where: { userId: req.user.id, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      checkins: rows.map((c) => {
        const p = unpackEnc(c.enc);
        return {
          id: c.id,
          mood: p.mood || 'Calm',
          intensity: Number(p.intensity) || 3,
          note: p.note || '',
          created_at: c.createdAt,
        };
      }),
    });
  } catch (err) { next(err); }
});

router.post('/hub/entries', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const { prompt = '', body = '' } = req.body || {};
    if (!String(body).trim()) return res.status(400).json({ message: 'Please write something before saving.' });
    const cleanPrompt = String(prompt || 'Free reflection').slice(0, 300);
    const cleanBody = String(body).trim().slice(0, 20000);
    const row = await prisma.hub_prompt_entries.create({
      data: {
        userId: req.user.id,
        enc: packEnc({ prompt: cleanPrompt, body: cleanBody }),
      },
    });
    res.status(201).json({ entry: { id: row.id, prompt: cleanPrompt, body: cleanBody, created_at: row.createdAt } });
  } catch (err) { next(err); }
});

router.get('/hub/entries', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const rows = await prisma.hub_prompt_entries.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({
      entries: rows.map((e) => {
        const p = unpackEnc(e.enc);
        return {
          id: e.id,
          prompt: p.prompt || '',
          body: p.body || '',
          created_at: e.createdAt,
        };
      }),
    });
  } catch (err) { next(err); }
});

router.delete('/hub/entries/:id', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    await prisma.hub_prompt_entries.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/hub/breaths', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const seconds = Math.max(10, Math.min(3600, parseInt(req.body?.seconds, 10) || 60));
    await prisma.$executeRaw`INSERT INTO hub_breath_sessions ("userId", seconds) VALUES (${req.user.id}::uuid, ${seconds})`;
    res.status(201).json({ ok: true, seconds });
  } catch (err) { next(err); }
});

router.get('/hub/meter', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const rows = await prisma.hub_meter_results.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({
      results: rows.map((r) => {
        const p = unpackEnc(r.enc);
        return { score: Number(p.score) || 0, band: p.band || 'Minimal', created_at: r.createdAt };
      }),
    });
  } catch (err) { next(err); }
});

router.get('/hub/prompt', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const last = await prisma.hub_mood_entries.findFirst({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    const lastMood = last ? unpackEnc(last.enc).mood : null;
    const offset = parseInt(req.query.n, 10) || 0;
    const list = PROMPTS[lastMood] || PROMPTS.default;
    let pick = list[(new Date().getDate() + offset) % list.length];

    const ck = `ai:prompt:${req.user.id}:${lastMood || 'general'}:${dayKey(new Date())}:${offset}`;
    let aiPrompt = await cacheGet(ck).catch(() => null);
    if (!aiPrompt) {
      aiPrompt = await generateText({
        system: 'You write ONE gentle, grounding journaling question (max 16 words) for an anxiety wellness journal. No quotes, no preamble, no emojis.',
        prompt: `Write a fresh daily reflection question for someone feeling ${lastMood || 'reflective'} today (variation #${offset + 1}).`,
        maxTokens: 50,
        temperature: 0.8,
      });
      if (aiPrompt) await cacheSet(ck, aiPrompt, 12 * 3600).catch(() => {});
    }
    if (aiPrompt) pick = aiPrompt.replace(/^["']|["']$/g, '').trim();

    res.json({ prompt: pick, basedOn: lastMood || null });
  } catch (err) { next(err); }
});

router.get('/hub/journey', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const [c, e, m, breaths] = await Promise.all([
      prisma.hub_mood_entries.findMany({ where: { userId: req.user.id }, select: { createdAt: true } }),
      prisma.hub_prompt_entries.findMany({ where: { userId: req.user.id }, select: { createdAt: true } }),
      prisma.hub_meter_results.findMany({ where: { userId: req.user.id }, select: { createdAt: true } }),
      prisma.$queryRaw`SELECT seconds, "createdAt" FROM hub_breath_sessions WHERE "userId" = ${req.user.id}::uuid`.catch(() => []),
    ]);
    const days = new Set([...c, ...e, ...m, ...breaths].map((x) => dayKey(x.createdAt)));
    const today = dayKey(new Date());
    const totalBreathSec = breaths.reduce((sum, b) => sum + (Number(b.seconds) || 0), 0);
    const breathingMinutes = totalBreathSec > 0 ? Math.max(1, Math.round(totalBreathSec / 60)) : 0;
    const ritual = {
      checkin: c.some((x) => dayKey(x.createdAt) === today),
      breathe: breaths.some((x) => dayKey(x.createdAt) === today),
      write: e.some((x) => dayKey(x.createdAt) === today),
    };
    const milestones = [
      { key: 'first_page', title: 'First page', got: e.length >= 1 },
      { key: 'seven_days', title: '7 gentle days', got: days.size >= 7, reward: 'Morning light theme' },
      { key: 'name_it', title: 'Name it', got: c.length >= 10, progress: [Math.min(c.length, 10), 10] },
      { key: 'twentyone', title: '21 days', got: days.size >= 21, progress: [Math.min(days.size, 21), 21] },
      { key: 'thirty_pages', title: '30 pages', got: e.length >= 30, progress: [Math.min(e.length, 30), 30] },
    ];
    res.json({
      leaves: days.size,
      daysShowingUp: days.size,
      pagesWritten: e.length,
      breathingMinutes,
      ritual,
      milestones,
      onThisDay: null,
    });
  } catch (err) { next(err); }
});

router.get('/hub/insights', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const userRecord = await authStore.findUserById(req.user.id);
    const optedIn = userRecord?.prefs?.insights !== false;
    if (!optedIn) {
      return res.json({ optedIn: false, counts: {}, total: 0, notes: [], disclaimer: 'Patterns, not a diagnosis.' });
    }
    const since = new Date(Date.now() - 7 * 86400000);
    const [rawRows, entries] = await Promise.all([
      prisma.hub_mood_entries.findMany({ where: { userId: req.user.id, createdAt: { gte: since } } }),
      prisma.hub_prompt_entries.findMany({ where: { userId: req.user.id, createdAt: { gte: since } } }),
    ]);
    const rows = rawRows.map((r) => ({ ...unpackEnc(r.enc), createdAt: r.createdAt }));
    const entryDays = new Set(entries.map((x) => dayKey(x.createdAt)));
    const counts = {};
    rows.forEach((x) => { const k = x.mood || 'Calm'; counts[k] = (counts[k] || 0) + 1; });
    const calmOnWriting = rows.filter((x) => ['Calm', 'Hopeful'].includes(x.mood) && entryDays.has(dayKey(x.createdAt))).length;
    const notes = [];
    if (rows.length) {
      const ck = `ai:insights:${req.user.id}:${dayKey(new Date())}:${rows.length}:${entries.length}`;
      let aiSummary = await cacheGet(ck).catch(() => null);
      if (!aiSummary) {
        const summaryInput = Object.entries(counts).map(([m, n]) => `${m}: ${n}`).join(', ');
        aiSummary = await generateText({
          system: 'You write a gentle, warm 2-sentence weekly wellness summary (max 35 words). Never diagnose or give medical advice. No bullet points or emojis.',
          prompt: `This week the user logged ${rows.length} mood check-ins (${summaryInput}) and wrote ${entries.length} journal pages. Calm/hopeful check-ins on writing days: ${calmOnWriting}.`,
          maxTokens: 90,
          temperature: 0.6,
        });
        if (aiSummary) await cacheSet(ck, aiSummary, 6 * 3600).catch(() => {});
      }
      if (aiSummary) notes.push(aiSummary);
    }
    if (!notes.length) {
      if (calmOnWriting) notes.push('You felt calmer on days you wrote.');
      if ((counts.Anxious || 0) >= 3) notes.push('Anxiety showed up a few times this week. A breathing session or a free call might help.');
      if (!rows.length) notes.push('No check-ins this week yet. Even one tells you something.');
      else if (!notes.length) notes.push(`You checked in ${rows.length} time${rows.length === 1 ? '' : 's'} this week.`);
    }
    res.json({ optedIn: true, counts, total: rows.length, notes, disclaimer: 'Patterns, not a diagnosis.' });
  } catch (err) { next(err); }
});

const CRISIS = /(suicide|kill myself|end my life|self harm|hurt myself|want to die|no reason to live)/i;
router.get('/hub/companion', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const rows = await prisma.companion_messages.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    res.json({
      messages: rows.map((r) => {
        const p = unpackEnc(r.enc);
        return { id: r.id, from: r.role === 'user' ? 'me' : 'bot', text: p.text || '', safety: Boolean(p.safety), created_at: r.createdAt };
      }),
    });
  } catch (err) { next(err); }
});

const COMPANION_SYSTEM = 'You are Paniquill Companion, a calm, warm, empathetic journaling companion for anxiety and stress. Keep replies concise (2-4 short sentences), gentle, and grounding. Never diagnose medical conditions, never prescribe medication, and never claim to be a licensed therapist. Offer one small next step like a slow breath or a gentle reflection question.';

router.post('/hub/companion', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const message = String(req.body?.message || '').trim().slice(0, 2000);
    if (!message) return res.status(400).json({ message: 'Please type a message.' });
    const isCrisis = CRISIS.test(message);
    let reply;
    if (isCrisis) {
      reply = 'I am really glad you told me. You deserve support right now from a real person. Please call Tele-MANAS at 14416 or 1800-891-4416 (24×7 India), or reach out to someone you trust.';
    } else {
      const recent = await prisma.companion_messages.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: 8,
      });
      const history = recent.reverse().map((r) => ({
        role: r.role === 'user' ? 'user' : 'assistant',
        content: unpackEnc(r.enc).text || '',
      })).filter((m) => m.content);
      history.push({ role: 'user', content: message });

      const aiReply = await generateText({
        system: COMPANION_SYSTEM,
        messages: history,
        maxTokens: 220,
        temperature: 0.7,
      });
      reply = aiReply || 'Thank you for sharing that. Would it help to slow down with one steady breath, or write down the single thought that feels loudest right now?';
    }
    await prisma.companion_messages.create({
      data: { userId: req.user.id, role: 'user', enc: packEnc({ text: message, safety: false }) },
    });
    await prisma.companion_messages.create({
      data: { userId: req.user.id, role: 'assistant', enc: packEnc({ text: reply, safety: isCrisis }) },
    });
    res.json({ safety: isCrisis, reply });
  } catch (err) { next(err); }
});

router.get('/hub/export', authenticate, async (req, res, next) => {
  try {
    const [user, checkins, entries, meter, breaths] = await Promise.all([
      prisma.user.findUnique({ where: { id: req.user.id }, select: { name: true, email: true } }),
      prisma.hub_mood_entries.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_prompt_entries.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } }),
      prisma.hub_meter_results.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } }),
      prisma.$queryRaw`SELECT seconds, "createdAt" FROM hub_breath_sessions WHERE "userId" = ${req.user.id}::uuid ORDER BY "createdAt" ASC`.catch(() => []),
    ]);
    res.setHeader('Content-Disposition', 'attachment; filename="paniquill_my_data.json"');
    res.json({
      user,
      checkins: checkins.map((c) => ({ ...unpackEnc(c.enc), created_at: c.createdAt })),
      entries: entries.map((e) => ({ ...unpackEnc(e.enc), created_at: e.createdAt })),
      meter: meter.map((m) => ({ ...unpackEnc(m.enc), created_at: m.createdAt })),
      breaths: breaths.map((b) => ({ seconds: b.seconds, created_at: b.createdAt })),
    });
  } catch (err) { next(err); }
});

router.delete('/hub/account', authenticate, async (req, res, next) => {
  try {
    if (req.body?.confirm !== 'DELETE') {
      return res.status(400).json({ message: 'Type DELETE to confirm account deletion.' });
    }
    await prisma.user.delete({ where: { id: req.user.id } });
    clearAuthCookies(res);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── 7. Approved Customer Reviews (Encrypted Storage → Public Display) ────────
router.get('/reviews', async (_req, res, next) => {
  try {
    const rows = await prisma.review.findMany({
      where: { status: 'approved' },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    const reviews = rows.map((r) => {
      let body = r.text || '';
      if (r.textEnc) {
        try { body = decrypt(r.textEnc) || body; } catch { /* fallback to plain */ }
      }
      const name = r.displayName || 'Verified Reader';
      const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'PQ';
      return {
        id: r.id,
        rating: r.rating,
        text: body,
        displayName: name,
        initials,
        verifiedPurchase: Boolean(r.verifiedPurchase),
        createdAt: r.createdAt,
      };
    });
    res.json({ reviews });
  } catch (err) { next(err); }
});

module.exports = router;
