import crypto from 'node:crypto';
import QRCode from 'qrcode';

const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET environment variable must be set (min 16 chars) in production');
  }
  return 'dev-ephemeral-tadrik-auth-secret-do-not-use-in-prod';
}

function getMfaKey(): Buffer {
  const raw = process.env.MFA_ENCRYPTION_KEY || getAuthSecret();
  return crypto.createHash('sha256').update(raw).digest();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_COST, r: SCRYPT_R, p: SCRYPT_P },
      (err, buf) => (err ? reject(err) : resolve(buf)),
    );
  });
  return `scrypt$${SCRYPT_COST}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = parts[4];
    const expectedHex = parts[5];
    const derived = await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N, r, p }, (err, buf) =>
        err ? reject(err) : resolve(buf),
      );
    });
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function signValue(payload: string): string {
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySignedValue(signed: string): string | null {
  const idx = signed.lastIndexOf('.');
  if (idx === -1) return null;
  const payload = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? payload : null;
}

// AES-256-GCM encryption for MFA secrets & integration tokens
export function encryptSecret(plaintext: string): string {
  const key = getMfaKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`;
}

export function decryptSecret(ciphertext: string): string {
  const [ivB64, tagB64, encB64] = ciphertext.split('.');
  if (!ivB64 || !tagB64 || !encB64) throw new Error('Invalid encrypted secret format');
  const key = getMfaKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encB64, 'base64url')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

// ==============================================================================
// RFC-6238 TOTP MFA
// ==============================================================================
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(lengthBytes = 20): string {
  const buf = crypto.randomBytes(lengthBytes);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpCode(secretBase32: string, stepOffset = 0, nowMs = Date.now()): string {
  const counter = Math.floor(nowMs / 1000 / 30) + stepOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const key = decodeBase32(secretBase32);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, token: string): boolean {
  const cleaned = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secretBase32, offset);
    if (crypto.timingSafeEqual(Buffer.from(cleaned), Buffer.from(expected))) {
      return true;
    }
  }
  return false;
}

export async function generateTotpQrDataUrl(params: {
  email: string;
  issuer: string;
  secretBase32: string;
}): Promise<{ otpauthUrl: string; qrDataUrl: string }> {
  const label = encodeURIComponent(`${params.issuer}:${params.email}`);
  const issuer = encodeURIComponent(params.issuer);
  const otpauthUrl = `otpauth://totp/${label}?secret=${params.secretBase32}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { width: 220, margin: 1 });
  return { otpauthUrl, qrDataUrl };
}

export function generateRecoveryCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const code = `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    plain.push(code);
    hashes.push(sha256Hex(code));
  }
  return { plain, hashes };
}

// ==============================================================================
// Non-Sequential Dual-ID Generator (Anti-Enumeration)
// ==============================================================================
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generatePublicCode(prefix: 'ST' | 'REQ' | 'TCH' | 'CLS', length = 5): string {
  const year = String(new Date().getUTCFullYear()).slice(-2);
  let body = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    body += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  if (prefix === 'CLS') return `CLS-${body}`;
  return `${prefix}-${year}-${body}`;
}

// ==============================================================================
// Normalization Helpers (Egyptian Mobile + Gmail Anti-Alias)
// ==============================================================================
export function normalizeEgyptianPhone(rawPhone: string): string | null {
  const digits = rawPhone.replace(/[\s\-()]/g, '');
  let local10 = '';
  if (/^01[0125]\d{8}$/.test(digits)) {
    local10 = digits.slice(1);
  } else if (/^\+201[0125]\d{8}$/.test(digits)) {
    local10 = digits.slice(3);
  } else if (/^201[0125]\d{8}$/.test(digits)) {
    local10 = digits.slice(2);
  } else if (/^00201[0125]\d{8}$/.test(digits)) {
    local10 = digits.slice(4);
  } else {
    return null;
  }
  return `+20${local10}`;
}

export function toWhatsAppDigits(phoneE164OrLocal: string): string {
  const e164 = normalizeEgyptianPhone(phoneE164OrLocal);
  if (e164) return e164.replace(/^\+/, '');
  return phoneE164OrLocal.replace(/\D/g, '');
}

export function normalizeEmailForUniqueness(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const [local, domain] = trimmed.split('@');
  if (!local || !domain) return trimmed;
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const plusIdx = local.indexOf('+');
    const baseLocal = (plusIdx === -1 ? local : local.slice(0, plusIdx)).replace(/\./g, '');
    return `${baseLocal}@gmail.com`;
  }
  const plusIdx = local.indexOf('+');
  return `${plusIdx === -1 ? local : local.slice(0, plusIdx)}@${domain}`;
}

// ==============================================================================
// Sliding Window Rate Limiter
// ==============================================================================
const gRate = globalThis as unknown as {
  __tadrikRateLimits?: Map<string, { count: number; resetAt: number }>;
};
if (!gRate.__tadrikRateLimits) {
  gRate.__tadrikRateLimits = new Map();
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; remaining: number; resetInSec: number } {
  const store = gRate.__tadrikRateLimits!;
  const now = Date.now();
  const cur = store.get(key);
  if (!cur || cur.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetInSec: Math.ceil(windowMs / 1000) };
  }
  if (cur.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetInSec: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)),
    };
  }
  cur.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - cur.count),
    resetInSec: Math.ceil((cur.resetAt - now) / 1000),
  };
}
