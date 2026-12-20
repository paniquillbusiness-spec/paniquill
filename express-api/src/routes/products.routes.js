'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole, requirePermission } = require('../middleware/rbac');
const { validate, z } = require('../middleware/validate');
const { slugify, paginate } = require('../lib/utils');
const { cacheGet, cacheSet, cacheDelPrefix } = require('../lib/redis');

function buildCodeFromText(text, maxLen = 5) {
  const words = String(text || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'ITEM';
  if (words.length === 1) return words[0].slice(0, maxLen);
  const acronym = words.map((w) => w[0]).join('').slice(0, maxLen);
  return acronym.length >= 2 ? acronym : words[0].slice(0, maxLen);
}

async function generateUniqueProductSku(tx, name, preferredSku) {
  const clean = String(preferredSku || '').trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
  if (clean) return clean.slice(0, 64);
  const prefix = `PQ-${buildCodeFromText(name, 4)}`;
  for (let i = 1; i <= 99; i++) {
    const candidate = `${prefix}-${String(i).padStart(2, '0')}`;
    const exists = await tx.product.findUnique({ where: { sku: candidate }, select: { id: true } });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

async function generateUniqueVariantSku(tx, baseSku, title, preferredSku, excludeId = null, usedInBatch = new Set()) {
  const clean = String(preferredSku || '').trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
  if (clean && !usedInBatch.has(clean)) {
    usedInBatch.add(clean);
    return clean.slice(0, 64);
  }
  const base = String(baseSku || 'PQ-ITEM').trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
  const varCode = buildCodeFromText(title, 4);
  const root = `${base}-${varCode}`.slice(0, 56);
  for (let i = 0; i <= 99; i++) {
    const candidate = i === 0 ? root : `${root}-${i}`;
    if (usedInBatch.has(candidate)) continue;
    const exists = await tx.productVariant.findUnique({ where: { sku: candidate }, select: { id: true } });
    if (!exists || (excludeId && exists.id === excludeId)) {
      usedInBatch.add(candidate);
      return candidate;
    }
  }
  const fallback = `${root}-${Date.now().toString(36).toUpperCase().slice(-4)}`.slice(0, 64);
  usedInBatch.add(fallback);
  return fallback;
}

const variantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().max(64).optional().or(z.literal('')),
  title: z.string().trim().min(1, 'Variant title is required').max(120),
  pricePaise: z.coerce.number().int().min(0),
  mrpPaise: z.coerce.number().int().min(0).default(0),
  weightGrams: z.coerce.number().int().min(1).default(350),
  dimensionsCm: z.record(z.any()).optional().nullable(),
  stock: z.coerce.number().int().min(0).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  imageUrl: z.string().trim().max(500).optional().nullable().or(z.literal('')),
  active: z.boolean().default(true),
});

const productSchema = z.object({
  slug: z.string().trim().max(120).optional().or(z.literal('')),
  name: z.string().trim().min(2, 'Product title must be at least 2 characters').max(200),
  tagline: z.string().trim().max(300).default(''),
  description: z.string().default(''),
  sku: z.string().trim().max(64).optional().or(z.literal('')),
  hsn: z.string().trim().max(20).optional().or(z.literal('')),
  category: z.string().trim().max(64).default('Journal'),
  weightGrams: z.coerce.number().int().min(0).optional(),
  weight: z.coerce.number().min(0).optional(), // backward-compat alias
  gstPercent: z.coerce.number().int().min(0).max(28).default(18),
  highlights: z.array(z.string().trim().max(160)).max(20).optional(),
  pricePaise: z.coerce.number().int().min(0),
  mrpPaise: z.coerce.number().int().min(0).default(0),
  stock: z.coerce.number().int().min(0).default(0),
  images: z.union([z.array(z.string()), z.string()]).default([]),
  videos: z.array(z.string().trim().max(500)).max(20).optional(),
  active: z.boolean().default(true),
  variants: z.array(variantInputSchema).max(50).optional(),
});

const stockAdjustSchema = z.object({
  delta: z.number().int().refine((n) => n !== 0, 'delta must be non-zero'),
  reason: z.enum(['restock', 'manual_adjust', 'damage', 'return_restock']).default('manual_adjust'),
  refId: z.string().max(120).optional(),
});

async function hydrateVariantImages(products) {
  const list = Array.isArray(products) ? products : (products ? [products] : []);
  const ids = list.flatMap((p) => (p?.variants || []).map((v) => v.id)).filter(Boolean);
  if (!ids.length) return products;
  try {
    const rows = await prisma.$queryRaw`
      SELECT id::text AS id, "imageUrl"
      FROM product_variants
      WHERE id::text = ANY(${ids}::text[])
    `;
    const map = new Map(rows.map((r) => [r.id, r.imageUrl || null]));
    for (const p of list) {
      if (Array.isArray(p?.variants)) {
        p.variants = p.variants.map((v) => ({ ...v, imageUrl: map.get(v.id) ?? null }));
      }
    }
  } catch { /* column may not exist on first boot before ensureRuntimeSchema */ }
  return products;
}

function formatProduct(p) {
  if (!p) return null;
  let imgList = [];
  if (Array.isArray(p.images)) {
    imgList = p.images;
  } else if (typeof p.images === 'string' && p.images.trim()) {
    try {
      const parsed = JSON.parse(p.images);
      imgList = Array.isArray(parsed) ? parsed : [p.images];
    } catch {
      imgList = p.images.includes(',') ? p.images.split(',').map((s) => s.trim()).filter(Boolean) : [p.images];
    }
  }
  return { ...p, images: imgList, weight: p.weightGrams };
}

function pickProductFields(body) {
  const data = {};
  if (body.name !== undefined) data.name = body.name.trim();
  if (body.slug !== undefined && body.slug.trim()) data.slug = slugify(body.slug.trim());
  if (body.tagline !== undefined) data.tagline = body.tagline.trim();
  if (body.description !== undefined) data.description = body.description;
  if (body.hsn !== undefined) data.hsn = body.hsn.trim() || null;
  if (body.category !== undefined) data.category = body.category.trim() || 'Journal';
  if (body.weightGrams !== undefined) data.weightGrams = Math.max(0, Math.round(Number(body.weightGrams) || 0));
  else if (body.weight !== undefined) data.weightGrams = Math.max(0, Math.round(Number(body.weight) || 0));
  if (body.gstPercent !== undefined) data.gstPercent = Number(body.gstPercent) || 0;
  if (body.highlights !== undefined) data.highlights = body.highlights.filter(Boolean);
  if (body.pricePaise !== undefined) data.pricePaise = body.pricePaise;
  if (body.mrpPaise !== undefined) data.mrpPaise = body.mrpPaise;
  if (body.stock !== undefined) data.stock = body.stock;
  if (body.active !== undefined) data.active = Boolean(body.active);
  if (body.images !== undefined) {
    data.images = Array.isArray(body.images) ? JSON.stringify(body.images) : String(body.images || '');
  }
  if (body.videos !== undefined) {
    data.videos = body.videos.map((v) => v.trim()).filter(Boolean);
  }
  return data;
}

// ─── Admin: all products (incl. inactive & variants) — MUST be before /:slug ──
router.get('/admin/all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { skip, take, page, limit } = paginate(req.query.page, req.query.limit || 100);
    const where = req.query.q
      ? {
          OR: [
            { name: { contains: req.query.q, mode: 'insensitive' } },
            { slug: { contains: req.query.q, mode: 'insensitive' } },
            { sku: { contains: req.query.q, mode: 'insensitive' } },
          ],
        }
      : {};
    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        include: { variants: { orderBy: { createdAt: 'asc' } } },
        skip,
        take,
        orderBy: { createdAt: 'asc' },
      }),
      prisma.product.count({ where }),
    ]);
    await hydrateVariantImages(items);
    res.json({ items: items.map(formatProduct), total, page, pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

// ─── Public: list active products (Redis cached 60s) ──────────────────────────
router.get('/', async (_req, res, next) => {
  try {
    const cacheKey = 'cache:products:list';
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const products = await prisma.product.findMany({
      where: { active: true },
      include: { variants: { where: { active: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'asc' },
    });
    await hydrateVariantImages(products);
    const formatted = products.map(formatProduct);
    await cacheSet(cacheKey, formatted, 60);
    res.json(formatted);
  } catch (err) { next(err); }
});

// ─── Public: single product by slug (Redis cached 60s) ────────────────────────
router.get('/:slug', async (req, res, next) => {
  try {
    const cacheKey = `cache:products:slug:${req.params.slug}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return res.json(cached);

    const product = await prisma.product.findUnique({
      where: { slug: req.params.slug },
      include: { variants: { where: { active: true }, orderBy: { createdAt: 'asc' } } },
    });
    if (!product || !product.active) return res.status(404).json({ message: 'Product not found.' });
    await hydrateVariantImages(product);
    const formatted = formatProduct(product);
    await cacheSet(cacheKey, formatted, 60);
    res.json(formatted);
  } catch (err) { next(err); }
});

// ─── Admin: create product (with optional variants + auto-SKU) ────────────────
router.post('/', authenticate, requirePermission('products.write'), validate(productSchema), async (req, res, next) => {
  try {
    const { variants, ...rest } = req.body;
    const data = pickProductFields(rest);
    if (!data.slug) data.slug = slugify(data.name);

    const product = await prisma.$transaction(async (tx) => {
      data.sku = await generateUniqueProductSku(tx, data.name, rest.sku);
      if (Array.isArray(variants) && variants.length > 0) {
        data.stock = variants.reduce((sum, v) => sum + (v.stock || 0), 0);
      }
      const created = await tx.product.create({ data });

      if (Array.isArray(variants) && variants.length > 0) {
        const usedSkus = new Set();
        for (const v of variants) {
          const vSku = await generateUniqueVariantSku(tx, created.sku, v.title, v.sku, null, usedSkus);
          const createdVar = await tx.productVariant.create({
            data: {
              productId: created.id,
              sku: vSku,
              title: v.title.trim(),
              pricePaise: v.pricePaise,
              mrpPaise: v.mrpPaise || 0,
              weightGrams: v.weightGrams || created.weightGrams || 350,
              dimensionsCm: v.dimensionsCm || undefined,
              stock: v.stock || 0,
              lowStockThreshold: v.lowStockThreshold ?? 5,
              active: v.active !== false,
            },
          });
          if (v.imageUrl !== undefined) {
            await tx.$executeRaw`UPDATE product_variants SET "imageUrl" = ${v.imageUrl || null} WHERE id = ${createdVar.id}::uuid`;
          }
          if (createdVar.stock > 0) {
            await tx.inventoryLedger.create({
              data: { variantId: createdVar.id, delta: createdVar.stock, reason: 'initial_stock', actorId: req.user.id },
            });
          }
        }
      }

      return tx.product.findUnique({
        where: { id: created.id },
        include: { variants: { orderBy: { createdAt: 'asc' } } },
      });
    });

    await cacheDelPrefix('cache:products:');
    await hydrateVariantImages(product);
    res.status(201).json(formatProduct(product));
  } catch (err) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'Slug or SKU';
      return res.status(409).json({ message: `Duplicate value for ${target}. Please use a unique slug/SKU.` });
    }
    next(err);
  }
});

// ─── Admin: update product (and sync variants + auto-SKU) ─────────────────────
router.put('/:id', authenticate, requirePermission('products.write'), validate(productSchema.partial()), async (req, res, next) => {
  try {
    const { variants, ...rest } = req.body;
    const data = pickProductFields(rest);

    const product = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: req.params.id },
        include: { variants: true },
      });
      if (!existing) throw Object.assign(new Error('Product not found.'), { status: 404 });

      if (rest.sku !== undefined) {
        data.sku = await generateUniqueProductSku(tx, data.name || existing.name, rest.sku);
      } else if (!existing.sku) {
        data.sku = await generateUniqueProductSku(tx, data.name || existing.name, '');
      }

      const baseSku = data.sku || existing.sku;

      if (Array.isArray(variants)) {
        const keepIds = new Set(variants.map((v) => v.id).filter(Boolean));
        const toDelete = existing.variants.filter((ev) => !keepIds.has(ev.id)).map((ev) => ev.id);
        if (toDelete.length) {
          await tx.productVariant.deleteMany({ where: { id: { in: toDelete }, productId: existing.id } });
        }

        const usedSkus = new Set();
        for (const v of variants) {
          const vSku = await generateUniqueVariantSku(tx, baseSku, v.title, v.sku, v.id || null, usedSkus);
          if (v.id && existing.variants.some((ev) => ev.id === v.id)) {
            const prev = existing.variants.find((ev) => ev.id === v.id);
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                sku: vSku,
                title: v.title.trim(),
                pricePaise: v.pricePaise,
                mrpPaise: v.mrpPaise || 0,
                weightGrams: v.weightGrams || data.weightGrams || existing.weightGrams || 350,
                dimensionsCm: v.dimensionsCm ?? undefined,
                stock: v.stock || 0,
                lowStockThreshold: v.lowStockThreshold ?? 5,
                active: v.active !== false,
              },
            });
            if (v.imageUrl !== undefined) {
              await tx.$executeRaw`UPDATE product_variants SET "imageUrl" = ${v.imageUrl || null} WHERE id = ${v.id}::uuid`;
            }
            const delta = (v.stock || 0) - (prev.stock || 0);
            if (delta !== 0) {
              await tx.inventoryLedger.create({
                data: { variantId: v.id, delta, reason: 'manual_adjust', actorId: req.user.id },
              });
            }
          } else {
            const createdVar = await tx.productVariant.create({
              data: {
                productId: existing.id,
                sku: vSku,
                title: v.title.trim(),
                pricePaise: v.pricePaise,
                mrpPaise: v.mrpPaise || 0,
                weightGrams: v.weightGrams || data.weightGrams || existing.weightGrams || 350,
                dimensionsCm: v.dimensionsCm || undefined,
                stock: v.stock || 0,
                lowStockThreshold: v.lowStockThreshold ?? 5,
                active: v.active !== false,
              },
            });
            if (v.imageUrl !== undefined) {
              await tx.$executeRaw`UPDATE product_variants SET "imageUrl" = ${v.imageUrl || null} WHERE id = ${createdVar.id}::uuid`;
            }
            if (createdVar.stock > 0) {
              await tx.inventoryLedger.create({
                data: { variantId: createdVar.id, delta: createdVar.stock, reason: 'initial_stock', actorId: req.user.id },
              });
            }
          }
        }
        if (variants.length > 0) {
          data.stock = variants.reduce((sum, v) => sum + (v.stock || 0), 0);
        }
      }

      return tx.product.update({
        where: { id: existing.id },
        data,
        include: { variants: { orderBy: { createdAt: 'asc' } } },
      });
    });

    await cacheDelPrefix('cache:products:');
    await hydrateVariantImages(product);
    res.json(formatProduct(product));
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    if (err.code === 'P2025') return res.status(404).json({ message: 'Product not found.' });
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'Slug or SKU';
      return res.status(409).json({ message: `Duplicate value for ${target}. Please choose a unique value.` });
    }
    next(err);
  }
});

// ─── Admin: delete product ────────────────────────────────────────────────────
router.delete('/:id', authenticate, requirePermission('products.write'), async (req, res, next) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    await cacheDelPrefix('cache:products:');
    res.json({ ok: true });
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ message: 'Product not found.' });
    next(err);
  }
});

// ─── Admin: create product variant (auto-generates SKU if blank) ──────────────
router.post('/:productId/variants', authenticate, requirePermission('products.write'), validate(variantInputSchema), async (req, res, next) => {
  try {
    const variant = await prisma.$transaction(async (tx) => {
      const parent = await tx.product.findUnique({ where: { id: req.params.productId } });
      if (!parent) throw Object.assign(new Error('Product not found.'), { status: 404 });
      const baseSku = parent.sku || await generateUniqueProductSku(tx, parent.name, '');
      const sku = await generateUniqueVariantSku(tx, baseSku, req.body.title, req.body.sku);
      const v = await tx.productVariant.create({
        data: {
          productId: parent.id,
          sku,
          title: req.body.title.trim(),
          pricePaise: req.body.pricePaise,
          mrpPaise: req.body.mrpPaise || 0,
          weightGrams: req.body.weightGrams || parent.weightGrams || 350,
          dimensionsCm: req.body.dimensionsCm || undefined,
          stock: req.body.stock || 0,
          lowStockThreshold: req.body.lowStockThreshold ?? 5,
          active: req.body.active !== false,
        },
      });
      if (req.body.imageUrl !== undefined) {
        await tx.$executeRaw`UPDATE product_variants SET "imageUrl" = ${req.body.imageUrl || null} WHERE id = ${v.id}::uuid`;
      }
      if (v.stock > 0) {
        await tx.inventoryLedger.create({
          data: { variantId: v.id, delta: v.stock, reason: 'initial_stock', actorId: req.user.id },
        });
      }
      return v;
    });
    await cacheDelPrefix('cache:products:');
    res.status(201).json(variant);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message });
    if (err.code === 'P2002') return res.status(409).json({ message: 'SKU already in use.' });
    if (err.code === 'P2003') return res.status(404).json({ message: 'Product not found.' });
    next(err);
  }
});

// ─── Admin: atomic variant stock adjustment + ledger ──────────────────────────
router.patch('/variants/:variantId/stock', authenticate, requirePermission('products.write'), validate(stockAdjustSchema), async (req, res, next) => {
  try {
    const { delta, reason, refId } = req.body;
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.productVariant.findUnique({ where: { id: req.params.variantId } });
      if (!current) throw Object.assign(new Error('Variant not found.'), { status: 404 });
      if (current.stock + delta < 0) {
        throw Object.assign(new Error('Resulting stock cannot be negative.'), { status: 400 });
      }
      const v = await tx.productVariant.update({
        where: { id: current.id },
        data: { stock: { increment: delta } },
      });
      await tx.inventoryLedger.create({
        data: { variantId: v.id, delta, reason, refId: refId || null, actorId: req.user.id },
      });
      return v;
    });
    await cacheDelPrefix('cache:products:');
    res.json(updated);
  } catch (err) { next(err); }
});

// ─── Admin: inventory ledger for a variant ────────────────────────────────────
router.get('/variants/:variantId/ledger', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const entries = await prisma.inventoryLedger.findMany({
      where: { variantId: req.params.variantId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json(entries);
  } catch (err) { next(err); }
});

module.exports = router;
