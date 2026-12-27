/**
 * utils/authUtils.js — Bcrypt password hashing, verification, JWT signing/verification,
 * and request payload validation.
 */

const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const BCRYPT_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const LEGACY_SCRYPT_PATTERN = /^[a-f0-9]{32}:[a-f0-9]{128}$/i;
const NEPAL_PHONE_PATTERN = /^(?:\+?977)?(?:9[6-8]\d{8}|0\d{7,8})$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSaltRounds() {
  const parsed = Number.parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10);
  if (Number.isNaN(parsed) || parsed < 10) return 10;
  if (parsed > 14) return 14;
  return parsed;
}

function isBcryptHash(value) {
  return typeof value === 'string' && BCRYPT_PATTERN.test(value);
}

function isLegacyScryptHash(value) {
  return typeof value === 'string' && LEGACY_SCRYPT_PATTERN.test(value);
}

function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production (at least 16 characters).');
  }
  if (!global.__fpDevJwtSecret) {
    global.__fpDevJwtSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[Auth] JWT_SECRET not set in .env — using ephemeral dev secret (tokens reset on restart).');
  }
  return global.__fpDevJwtSecret;
}

function getJwtExpiresIn() {
  const raw = String(process.env.JWT_EXPIRES_IN || '1h').trim();
  return raw || '1h';
}

function getTokenCookieMaxAgeMs() {
  const raw = getJwtExpiresIn();
  if (/^\d+$/.test(raw)) {
    return Number(raw) * 1000;
  }
  const match = /^(\d+)\s*([smhd])$/i.exec(raw);
  if (!match) {
    return 60 * 60 * 1000; // Default 1 hour
  }
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * (multipliers[unit] || 60 * 60 * 1000);
}

/**
 * Hash a plaintext password with bcrypt.
 * Guards against double-hashing if an already-hashed bcrypt string is passed.
 */
async function hashPassword(password) {
  if (!password || typeof password !== 'string') {
    throw new Error('Password must be a non-empty string.');
  }
  if (isBcryptHash(password)) {
    return password;
  }
  return bcrypt.hash(password, getSaltRounds());
}

/**
 * Verify a legacy `${salt}:${derived}` scrypt hash.
 */
function verifyLegacyScrypt(password, storedHash) {
  if (!isLegacyScryptHash(storedHash)) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

/**
 * Verify a plaintext password against a stored bcrypt (or legacy scrypt) hash.
 * Never performs plaintext fallback comparisons.
 */
async function verifyPasswordWithMigration(password, storedHash) {
  if (!password || !storedHash || typeof password !== 'string' || typeof storedHash !== 'string') {
    return { valid: false, needsRehash: false };
  }

  if (isBcryptHash(storedHash)) {
    const valid = await bcrypt.compare(password, storedHash);
    return { valid, needsRehash: false };
  }

  if (isLegacyScryptHash(storedHash)) {
    const valid = verifyLegacyScrypt(password, storedHash);
    return { valid, needsRehash: valid };
  }

  // Reject unhashed/legacy plaintext or unknown hash formats safely without fallback comparison.
  return { valid: false, needsRehash: false };
}

async function verifyPassword(password, storedHash) {
  const result = await verifyPasswordWithMigration(password, storedHash);
  return result.valid;
}

/**
 * Sign a JWT token containing only user ID, role, and unique token ID (jti).
 */
function signAuthToken(user) {
  const userId = user.id || user._id?.toString();
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      sub: userId,
      role: user.role,
      jti,
    },
    getJwtSecret(),
    {
      expiresIn: getJwtExpiresIn(),
    }
  );
}

/**
 * Verify a JWT token and return `{ valid, decoded, reason, message }`.
 */
function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing', message: 'Authentication token is missing.' };
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    return { valid: true, decoded };
  } catch (error) {
    if (error && error.name === 'TokenExpiredError') {
      return {
        valid: false,
        reason: 'expired',
        message: 'Your session has expired. Please log in again.',
      };
    }
    return {
      valid: false,
      reason: 'invalid',
      message: 'Invalid authentication token. Please log in again.',
    };
  }
}

/**
 * Validate password strength for new registrations.
 */
function validatePasswordStrength(password) {
  if (!password || typeof password !== 'string') {
    return 'Password is required.';
  }
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return '';
}

/**
 * Validate registration request payload (preserving existing Nepal + role rules).
 */
function validateRegisterPayload(body) {
  const errors = {};
  const role = body?.role;
  if (role !== 'farmer' && role !== 'restaurant') {
    errors.role = 'Role must be either farmer or restaurant.';
  }

  const fullName = String(body?.fullName || '').trim();
  const businessName = String(body?.businessName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = String(body?.phone || '').trim();
  const password = String(body?.password || '');
  const confirmPassword = body?.confirmPassword !== undefined ? String(body.confirmPassword) : '';
  const address = body?.address || {};

  if (!fullName) errors.fullName = 'Name is required.';
  if (!businessName) errors.businessName = 'Farm or restaurant name is required.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Valid email is required.';
  if (!NEPAL_PHONE_PATTERN.test(phone.replace(/[\s-]/g, ''))) {
    errors.phone = 'Valid Nepalese phone number is required.';
  }

  const passwordError = validatePasswordStrength(password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (body?.confirmPassword !== undefined) {
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirm your password.';
    } else if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
  }

  const province = String(address.province || '').trim();
  const district = String(address.district || '').trim();
  const municipality = String(address.municipality || '').trim();
  const wardNumber = Number(address.wardNumber);
  const locality = String(address.locality || '').trim();

  if (!province) errors.province = 'Province is required.';
  if (!district) errors.district = 'District is required.';
  if (!municipality) errors.municipality = 'Municipality is required.';
  if (!locality) errors.locality = 'Address locality is required.';
  if (!Number.isInteger(wardNumber) || wardNumber < 1 || wardNumber > 35) {
    errors.wardNumber = 'Ward number must be an integer between 1 and 35.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      role,
      fullName,
      businessName,
      email,
      phone,
      password,
      address: { province, district, municipality, wardNumber, locality },
    },
  };
}

/**
 * Validate login request payload.
 */
function validateLoginPayload(body) {
  const errors = {};
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');

  if (!email) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Valid email is required.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: { email, password },
  };
}

module.exports = {
  AUTH_COOKIE_NAME: 'fp_token',
  EMAIL_PATTERN,
  NEPAL_PHONE_PATTERN,
  isBcryptHash,
  isLegacyScryptHash,
  getTokenCookieMaxAgeMs,
  hashPassword,
  verifyPassword,
  verifyPasswordWithMigration,
  signAuthToken,
  verifyAuthToken,
  validatePasswordStrength,
  validateRegisterPayload,
  validateLoginPayload,
};
