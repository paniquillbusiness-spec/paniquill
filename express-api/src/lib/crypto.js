'use strict';
const crypto = require('crypto');

const KEY_HEX = process.env.DATA_ENCRYPTION_KEY || '';
// The key must be 32 bytes (64 hex chars). We derive it from whatever is in .env.
function deriveKey() {
  const raw = Buffer.from(KEY_HEX, 'utf8');
  // Use SHA-256 to normalise any length key to 32 bytes
  return crypto.createHash('sha256').update(raw).digest();
}

const KEY = deriveKey();
const ALGO = 'aes-256-gcm';

/**
 * Encrypts plaintext with AES-256-GCM.
 * Returns a base64 string of: iv(12 bytes) + authTag(16 bytes) + ciphertext
 */
function encrypt(plaintext) {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, KEY, iv);
  const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString('base64');
}

/**
 * Decrypts a base64 AES-256-GCM blob produced by encrypt().
 * Returns the original plaintext string (or '' on empty input).
 */
function decrypt(blob) {
  if (!blob) return '';
  const buf = Buffer.from(blob, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const enc = buf.subarray(28);
  const decipher = crypto.createDecipheriv(ALGO, KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

/**
 * Encrypts a JSON-serialisable value (object/array/primitive).
 */
function encryptJson(value) {
  return encrypt(JSON.stringify(value));
}

/**
 * Decrypts a blob back to a JS value. Returns null on failure.
 */
function decryptJson(blob) {
  try {
    const txt = decrypt(blob);
    return txt ? JSON.parse(txt) : null;
  } catch {
    return null;
  }
}

module.exports = { encrypt, decrypt, encryptJson, decryptJson };

