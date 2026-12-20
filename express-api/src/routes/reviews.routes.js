'use strict';
const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { writeRateLimit } = require('../middleware/rateLimit');
const { verifyCaptcha } = require('../middleware/captcha');
const { paginate } = require('../lib/utils');
const { encrypt, decrypt } = require('../lib/crypto');

const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const IMG_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function isValidImageMagic(filePath, ext) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    if (ext === '.jpg' || ext === '.jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    if (ext === '.png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    if (ext === '.webp') return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    return false;
  } catch { return false; }
}

const reviewUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `rev-${crypto.randomUUID()}${IMG_EXTS.has(ext) ? ext : '.bin'}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (IMG_EXTS.has(ext)) return cb(null, true);
    cb(Object.assign(new Error('Only JPG, PNG, and WebP review photos are allowed.'), { status: 400 }));
  },
});

function decryptReviewText(r) {
  if (r.textEnc) {
    try { return decrypt(r.textEnc); } catch { /* fallback */ }
  }
  return r.text || '';
}

async function enrichWithProducts(reviews) {
  if (!reviews.length) return [];
  const pIds = [...new Set(reviews.map((r) => r.productId).filter(Boolean))];
  const products = pIds.length
    ? await prisma.product.findMany({
        where: { id: { in: pIds } },
        select: { id: true, name: true, slug: true },
      })
    : [];
  const pMap = new Map(products.map((p) => [p.id, p]));
  return reviews.map((r) => ({
    id: r.id,
    productId: r.productId,
    orderId: r.orderId,
    rating: r.rating,
    text: decryptReviewText(r),
    images: Array.isArray(r.images) ? r.images : [],
    verifiedPurchase: Boolean(r.verifiedPurchase),
    displayName: r.displayName,
    name: r.displayName,
    status: r.status,
    approved: r.status === 'approved',
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    reviewedAt: r.reviewedAt,
    product: pMap.get(r.productId) || null,
  }));
}

// ─── Public: latest approved reviews ──────────────────────────────────────────
router.get('/latest', async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { status: 'approved' },
      orderBy: { createdAt: 'desc' },
      take: 6,
    });
    res.json(await enrichWithProducts(reviews));
  } catch (err) { next(err); }
});

// ─── Public: reviews for a product ────────────────────────────────────────────
router.get('/product/:productId', async (req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { productId: req.params.productId, status: 'approved' },
      orderBy: { createdAt: 'desc' },
    });
    res.json(await enrichWithProducts(reviews));
  } catch (err) { next(err); }
});

// ─── Customer: upload a review image (magic-byte verified) ────────────────────
router.post('/upload', authenticate, writeRateLimit, reviewUpload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No image uploaded.' });
  const ext = path.extname(req.file.filename).toLowerCase();
  if (!isValidImageMagic(req.file.path, ext)) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ message: 'Invalid image content.' });
  }
  res.json({ url: `/uploads/${req.file.filename}`, filename: req.file.filename, size: req.file.size });
});

// ─── Verified Buyer ONLY: submit encrypted review with optional images ────────
router.post('/', authenticate, writeRateLimit, verifyCaptcha, async (req, res, next) => {
  try {
    const { productId, name, rating, text, images } = req.body || {};
    if (!productId || !rating || !text) {
      return res.status(400).json({ message: 'Product, rating and review text are required.' });
    }
    const score = parseInt(rating, 10);
    if (isNaN(score) || score < 1 || score > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
    }

    // Strict verified-purchase check: user must have a paid/fulfilled order containing this product
    const paidOrder = await prisma.order.findFirst({
      where: {
        userId: req.user.id,
        status: { in: ['paid', 'confirmed', 'packed', 'shipped', 'delivered', 'PAID', 'CONFIRMED', 'DELIVERED'] },
        orderItems: { some: { productId } },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (!paidOrder) {
      return res.status(403).json({
        message: 'Only customers who have purchased this product can write a review.',
        code: 'VERIFIED_PURCHASE_REQUIRED',
      });
    }

    const cleanText = String(text).trim().slice(0, 1500);
    const cleanImages = Array.isArray(images)
      ? images.map((u) => String(u).trim()).filter((u) => /^(\/uploads\/|https?:\/\/)/i.test(u)).slice(0, 4)
      : [];
    const authorName = String(name || req.user.name || 'Verified Customer').trim().slice(0, 120);

    const review = await prisma.review.upsert({
      where: { userId_productId: { userId: req.user.id, productId } },
      update: {
        orderId: paidOrder.id,
        displayName: authorName,
        rating: score,
        text: '',
        textEnc: encrypt(cleanText),
        images: cleanImages,
        verifiedPurchase: true,
        status: 'pending',
      },
      create: {
        userId: req.user.id,
        productId,
        orderId: paidOrder.id,
        displayName: authorName,
        rating: score,
        text: '',
        textEnc: encrypt(cleanText),
        images: cleanImages,
        verifiedPurchase: true,
        status: 'pending',
      },
    });

    res.status(201).json({
      message: 'Thank you! Your verified review has been encrypted and submitted for approval.',
      id: review.id,
      verifiedPurchase: true,
      createdAt: review.createdAt,
    });
  } catch (err) { next(err); }
});

// ─── Admin: list all reviews (decrypted for moderation with timestamps & images) ─
router.get('/admin/all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 50);
    const where = {};
    if (req.query.status) where.status = req.query.status;

    const [items, total] = await prisma.$transaction([
      prisma.review.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      prisma.review.count({ where }),
    ]);

    const enriched = await enrichWithProducts(items);
    res.json({ items: enriched, total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Admin: approve or reject review ──────────────────────────────────────────
router.patch('/admin/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const status = String(req.body?.status || '').toLowerCase();
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved, rejected, or pending.' });
    }
    const updated = await prisma.review.update({
      where: { id: req.params.id },
      data: { status, reviewedAt: new Date(), moderatedById: req.user.id },
    });
    res.json((await enrichWithProducts([updated]))[0]);
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Review not found.' });
    next(err);
  }
});

router.delete('/admin/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.review.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Review not found.' });
    next(err);
  }
});

module.exports = router;
