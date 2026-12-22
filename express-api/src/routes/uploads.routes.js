'use strict';
const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { isR2Configured, mimeForExt, uploadToR2, getSignedPrivateUrl } = require('../lib/r2Storage');

const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.mp4', '.webm', '.mov']);

// Strict folder allowlist matching Paniquill's organized R2 bucket layout
const PUBLIC_FOLDER_PREFIXES = [
  'brand',
  'pages',
  'products',
  'blog',
  'therapists/profile',
  'reviews',
  'users/avatars',
  'marketing/campaigns',
];

const PRIVATE_FOLDER_PREFIXES = [
  'therapists/licenses',
  'therapists/agreements',
  'careers/resumes',
  'returns/proof',
  'exports',
];

function resolveUploadFolder(rawFolder, isPrivateFlag, ext) {
  const cleaned = String(rawFolder || '')
    .trim()
    .toLowerCase()
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-z0-9/_-]/g, '');

  const isVideo = ['.mp4', '.webm', '.mov'].includes(ext);
  const isPdf = ext === '.pdf';

  if (PRIVATE_FOLDER_PREFIXES.some((p) => cleaned === p || cleaned.startsWith(p + '/'))) {
    return { folder: cleaned, isPrivate: true };
  }
  if (isPrivateFlag || isPdf) {
    return { folder: cleaned || 'therapists/licenses', isPrivate: true };
  }
  if (PUBLIC_FOLDER_PREFIXES.some((p) => cleaned === p || cleaned.startsWith(p + '/'))) {
    return { folder: cleaned, isPrivate: false };
  }
  return { folder: isVideo ? 'products/videos' : 'products/images', isPrivate: false };
}

/**
 * Inspects actual file magic bytes so renamed scripts/HTML/SVG files are rejected.
 */
function hasValidMagicBytes(buf, ext) {
  if (!buf || buf.length < 12) return false;
  if (ext === '.jpg' || ext === '.jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === '.png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (ext === '.webp') return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  if (ext === '.pdf') return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  if (ext === '.mp4' || ext === '.mov') return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  if (ext === '.webm') return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 25) * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTS.has(ext)) return cb(null, true);
    cb(Object.assign(new Error('Invalid file type. Allowed: jpg, png, webp, pdf, mp4, webm, mov.'), { status: 400 }));
  },
});

router.post('/', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF', 'THERAPIST'), upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!hasValidMagicBytes(req.file.buffer, ext)) {
      return res.status(400).json({ message: 'File content does not match allowed image/video/PDF format.' });
    }

    const filename = `${crypto.randomUUID()}${ext}`;
    const kind = ['.mp4', '.webm', '.mov'].includes(ext) ? 'video' : ext === '.pdf' ? 'document' : 'image';
    const rawFolder = req.query.folder || req.body?.folder || '';
    const isPrivateFlag = String(req.query.private || req.body?.private || '').toLowerCase() === 'true';

    if (isR2Configured()) {
      const { folder, isPrivate } = resolveUploadFolder(rawFolder, isPrivateFlag, ext);
      const key = `${folder}/${filename}`;
      const uploaded = await uploadToR2({
        buffer: req.file.buffer,
        key,
        contentType: mimeForExt(ext),
        isPrivate,
      });
      return res.json({
        url: uploaded.url,
        ...(uploaded.signedUrl ? { signedUrl: uploaded.signedUrl } : {}),
        key: uploaded.key,
        bucket: uploaded.bucket,
        isPrivate: uploaded.isPrivate,
        filename,
        size: req.file.size,
        kind,
        storage: 'r2',
      });
    }

    // Never expose confidential/private documents on public local disk if R2 is unavailable
    if (isPrivate) {
      return res.status(503).json({ message: 'Cloudflare R2 private storage is required for confidential files.' });
    }

    // Local disk fallback when R2 is not configured (public assets only)
    const targetPath = path.join(uploadDir, filename);
    fs.writeFileSync(targetPath, req.file.buffer);
    res.json({ url: `/uploads/${filename}`, filename, size: req.file.size, kind, storage: 'local' });
  } catch (err) {
    next(err);
  }
});

// ─── Signed URL for confidential/private R2 documents (Admin / Owner ONLY) ────
router.get('/private-url', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    const key = String(req.query.key || '').trim();
    if (!key) return res.status(400).json({ message: 'key query parameter is required.' });
    if (!isR2Configured()) return res.status(503).json({ message: 'Cloudflare R2 is not configured.' });

    const signedUrl = await getSignedPrivateUrl(key, 900);
    res.json({ signedUrl, expiresInSeconds: 900 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
