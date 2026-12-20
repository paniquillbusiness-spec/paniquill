'use strict';
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

let _client = null;

function isR2Configured() {
  return Boolean(
    process.env.R2_ENDPOINT &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_PUBLIC_BUCKET
  );
}

function getR2Client() {
  if (_client) return _client;
  _client = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    },
  });
  return _client;
}

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

function mimeForExt(ext) {
  return MIME_BY_EXT[String(ext || '').toLowerCase()] || 'application/octet-stream';
}

function sanitizeKey(key) {
  return String(key || '')
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/^\/+/, '')
    .replace(/[^a-zA-Z0-9/_\-.]/g, '-');
}

/**
 * Upload a Buffer to Cloudflare R2 (paniquill-public or paniquill-private).
 */
async function uploadToR2({ buffer, key, contentType, isPrivate = false }) {
  if (!isR2Configured()) throw new Error('Cloudflare R2 is not configured.');
  const cleanKey = sanitizeKey(key);
  const bucket = isPrivate
    ? (process.env.R2_PRIVATE_BUCKET || 'paniquill-private')
    : (process.env.R2_PUBLIC_BUCKET || 'paniquill-public');

  const client = getR2Client();
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: cleanKey,
    Body: buffer,
    ContentType: contentType || 'application/octet-stream',
    CacheControl: isPrivate ? 'private, no-store' : 'public, max-age=31536000, immutable',
  }));

  if (isPrivate) {
    const signedUrl = await getSignedPrivateUrl(cleanKey, 900);
    return {
      bucket,
      key: cleanKey,
      url: `r2://private/${cleanKey}`,
      signedUrl,
      isPrivate: true,
    };
  }

  const base = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
  return {
    bucket,
    key: cleanKey,
    url: `${base}/${cleanKey}`,
    isPrivate: false,
  };
}

/**
 * Generate a short-lived signed URL for an object in paniquill-private (default 15 minutes).
 */
async function getSignedPrivateUrl(keyOrUri, expiresInSec = 900) {
  if (!isR2Configured()) return null;
  const cleanKey = sanitizeKey(String(keyOrUri || '').replace(/^r2:\/\/private\//i, ''));
  const bucket = process.env.R2_PRIVATE_BUCKET || 'paniquill-private';
  const cmd = new GetObjectCommand({ Bucket: bucket, Key: cleanKey });
  return getSignedUrl(getR2Client(), cmd, { expiresIn: expiresInSec });
}

async function deleteFromR2(keyOrUri, isPrivate = false) {
  if (!isR2Configured()) return false;
  const cleanKey = sanitizeKey(String(keyOrUri || '').replace(/^r2:\/\/private\//i, ''));
  const bucket = isPrivate
    ? (process.env.R2_PRIVATE_BUCKET || 'paniquill-private')
    : (process.env.R2_PUBLIC_BUCKET || 'paniquill-public');
  await getR2Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: cleanKey }));
  return true;
}

module.exports = {
  isR2Configured,
  getR2Client,
  mimeForExt,
  sanitizeKey,
  uploadToR2,
  getSignedPrivateUrl,
  deleteFromR2,
};
