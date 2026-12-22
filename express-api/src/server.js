'use strict';
require('dotenv').config();
const express = require('express');
const helmet = require('helmet').default;
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs');

const { globalRateLimit } = require('./middleware/rateLimit');
const { sanitizeInput } = require('./middleware/sanitize');
const { auditAdminMutations } = require('./middleware/audit');
const { isRedisConnected } = require('./lib/redis');
const prisma = require('./prisma');

const app = express();
const PORT = process.env.PORT || 4000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Behind Cloudflare / reverse proxy, trust first hop so req.ip & Secure cookies work accurately
app.set('trust proxy', 1);
app.disable('x-powered-by');

// ─── Enforce HTTPS everywhere in production ───────────────────────────────────
if (IS_PROD) {
  app.use((req, res, next) => {
    if (req.path === '/api/health') return next();
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '').split(',')[0].trim().toLowerCase();
    if (proto !== 'https') {
      if (req.method === 'GET' || req.method === 'HEAD') {
        return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
      }
      return res.status(403).json({ message: 'HTTPS is required.' });
    }
    return next();
  });
}

// ─── Security headers ─────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'checkout.razorpay.com', 'challenges.cloudflare.com', 'www.google.com', 'www.gstatic.com'],
      connectSrc: ["'self'", 'api.razorpay.com', 'lumberjack.razorpay.com', 'accounts.google.com', 'oauth2.googleapis.com'],
      imgSrc: ["'self'", 'data:', 'blob:', '*'],
      frameSrc: ['checkout.razorpay.com', 'challenges.cloudflare.com', 'accounts.google.com'],
      frameAncestors: ["'none'"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  frameguard: { action: 'deny' },
  crossOriginEmbedderPolicy: false,
}));

// ─── CORS ─────────────────────────────────────────────────────────────────────
const rawOrigins = [
  ...(process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),
  process.env.WEBSITE_URL,
  process.env.ADMIN_URL,
  process.env.THERAPIST_PORTAL_URL,
];
const allowedOrigins = [...new Set(
  rawOrigins
    .map((s) => (s || '').trim().replace(/\/+$/, ''))
    .filter((o) => Boolean(o) && (!IS_PROD || o !== '*'))
)];
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(Object.assign(new Error('CORS: origin not allowed — ' + origin), { status: 403 }));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token', 'Idempotency-Key'],
}));

// ─── Body / Cookie / Compression ─────────────────────────────────────────────
app.use(compression());
app.use(cookieParser());
app.use(express.json({
  limit: '100kb',
  verify: (req, _res, buf) => {
    // Preserve raw bytes for Razorpay / Shiprocket HMAC-SHA256 webhook verification
    if (req.originalUrl && req.originalUrl.includes('webhook')) {
      req.rawBody = buf;
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// ─── Logging ──────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(IS_PROD ? 'combined' : 'dev'));
}

// ─── Health check (registered before rate-limit so Render/Uptime probes never 429) ──
app.get('/api/health', async (_req, res) => {
  let dbOk = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch {
    dbOk = false;
  }
  res.json({
    ok: true,
    db: dbOk ? 'connected' : 'fallback',
    redis: isRedisConnected() ? 'connected' : 'memory-fallback',
    ts: new Date().toISOString(),
  });
});

// ─── Global rate limit + Input Protection + Admin Audit Trail ─────────────────
app.use('/api', globalRateLimit);
app.use('/api', sanitizeInput);
app.use('/api', auditAdminMutations);

// ─── Static uploads (strict nosniff; R2/Cloudflare Images deferred post-UI refresh) ──
const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir, {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  },
}));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/products', require('./routes/products.routes'));
app.use('/api/orders', require('./routes/orders.routes'));
app.use('/api/payments', require('./routes/payments.routes'));
app.use('/api/bookings', require('./routes/bookings.routes'));
app.use('/api/therapists', require('./routes/therapists.routes'));
app.use('/api/therapist', require('./routes/therapist.routes'));
app.use('/api/hub', require('./routes/hub.routes'));
app.use('/api/tools', require('./routes/tools.routes'));
app.use('/api/companion', require('./routes/companion.routes'));
app.use('/api/plans', require('./routes/plans.routes'));
app.use('/api/reviews', require('./routes/reviews.routes'));
app.use('/api/blog', require('./routes/blog.routes'));
app.use('/api/contact', require('./routes/contact.routes'));
app.use('/api/newsletter', require('./routes/newsletter.routes'));
app.use('/api/search', require('./routes/search.routes'));
app.use('/api/admin', require('./routes/admin.routes'));
app.use('/api/uploads', require('./routes/uploads.routes'));
app.use('/api/careers', require('./routes/careers.routes'));
app.use('/api/settings', require('./routes/settings.routes'));
app.use('/api/account', require('./routes/account.routes'));
app.use('/api/shiprocket', require('./routes/shiprocket.routes'));
app.use('/api/returns', require('./routes/returns.routes'));
app.use('/api/crm', require('./routes/crm.routes'));
app.use('/api/support', require('./routes/support.routes'));
app.use('/api/collaborations', require('./routes/collaborations.routes'));
app.use('/api/marketing', require('./routes/marketing.routes'));
app.use('/api/sf', require('./routes/storefrontCompat.routes'));

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));

// ─── Error handler ────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (process.env.NODE_ENV !== 'production') console.error(err);
  res.status(status).json({
    message: status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : (err.message || 'Internal server error'),
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
});

async function ensureRuntimeSchema() {
  try {
    await prisma.$executeRawUnsafe('ALTER TABLE users ADD COLUMN IF NOT EXISTS "avatarUrl" VARCHAR');
    await prisma.$executeRawUnsafe('ALTER TABLE users ADD COLUMN IF NOT EXISTS "googleSub" VARCHAR');
    await prisma.$executeRawUnsafe('ALTER TABLE users ADD COLUMN IF NOT EXISTS "phone" VARCHAR(32)');
    await prisma.$executeRawUnsafe('ALTER TABLE users ADD COLUMN IF NOT EXISTS "prefs" JSONB');
    await prisma.$executeRawUnsafe('ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS hub_breath_sessions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        seconds INT NOT NULL DEFAULT 60,
        "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_hub_breath_user ON hub_breath_sessions ("userId", "createdAt" DESC)');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS therapist_session_notes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "therapistId" UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
        "clientUserId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        "bookingId" UUID REFERENCES bookings(id) ON DELETE SET NULL,
        "enc" TEXT NOT NULL,
        "progressScore" INT,
        "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
        "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_tsn_therapist_client ON therapist_session_notes ("therapistId", "clientUserId", "createdAt" DESC)');
    await prisma.$executeRawUnsafe('CREATE UNIQUE INDEX IF NOT EXISTS uq_tsn_therapist_booking ON therapist_session_notes ("therapistId", "bookingId") WHERE "bookingId" IS NOT NULL');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS therapist_client_profiles (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "therapistId" UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
        "clientUserId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        "enc" TEXT NOT NULL,
        "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
        UNIQUE("therapistId", "clientUserId")
      )
    `);
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS email_templates (
        "key" VARCHAR(64) PRIMARY KEY,
        subject VARCHAR(240) NOT NULL,
        preheader VARCHAR(240) NOT NULL DEFAULT '',
        heading VARCHAR(240) NOT NULL DEFAULT '',
        body TEXT NOT NULL,
        "ctaLabel" VARCHAR(120) NOT NULL DEFAULT '',
        "footerNote" VARCHAR(300) NOT NULL DEFAULT '',
        "updatedBy" VARCHAR(180),
        "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe('ALTER TABLE therapists ADD COLUMN IF NOT EXISTS "payoutCycle" VARCHAR(20) NOT NULL DEFAULT \'MONTHLY\'');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "therapistJoinedAt" TIMESTAMPTZ(6)');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "customerJoinedAt" TIMESTAMPTZ(6)');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "sessionEndedAt" TIMESTAMPTZ(6)');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "actualDurationMins" INT');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "attendanceStatus" VARCHAR(32) NOT NULL DEFAULT \'PENDING\'');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "resolutionType" VARCHAR(40) NOT NULL DEFAULT \'NONE\'');
    await prisma.$executeRawUnsafe('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS "resolutionNote" TEXT');
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS therapist_payouts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "bookingId" UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        "therapistId" UUID NOT NULL REFERENCES therapists(id) ON DELETE CASCADE,
        "payoutCycle" VARCHAR(20) NOT NULL DEFAULT 'MONTHLY',
        "grossPaise" INT NOT NULL DEFAULT 0,
        "commissionPct" INT NOT NULL DEFAULT 20,
        "commissionPaise" INT NOT NULL DEFAULT 0,
        "netPaise" INT NOT NULL DEFAULT 0,
        status VARCHAR(24) NOT NULL DEFAULT 'PENDING_APPROVAL',
        "approvedBy" VARCHAR(180),
        "approvedAt" TIMESTAMPTZ(6),
        "scheduledReleaseAt" TIMESTAMPTZ(6),
        "releasedAt" TIMESTAMPTZ(6),
        utr VARCHAR(120),
        notes TEXT,
        "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
        "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS idx_tp_therapist_status ON therapist_payouts ("therapistId", status, "scheduledReleaseAt")');
  } catch (err) {
    console.warn('[Schema] Runtime schema check skipped:', err.message);
  }
}

// ─── Start (only when run directly, so supertest/test harnesses can import app cleanly) ──
if (require.main === module) {
  ensureRuntimeSchema().finally(() => {
    app.listen(PORT, () => {
      console.log(`\n🚀  Paniquill API  →  http://localhost:${PORT}/api/health`);
      console.log(`   ENV: ${process.env.NODE_ENV || 'development'}`);
    });
  });
}

module.exports = app;

