/**
 * utils/authUtils.js — Password hashing, verification, token signing,
 * and request payload validation using Node's built-in crypto module.
 */

const crypto = require('crypto');

const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function getAuthSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.trim().length >= 16) {
    return process.env.AUTH_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET must be configured in production (at least 16 characters).');
  }
  // Development-only ephemeral fallback so dev starts cleanly if AUTH_SECRET is not yet set.
  if (!global.__fpDevAuthSecret) {
    global.__fpDevAuthSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[Auth] AUTH_SECRET not set in .env — using ephemeral dev secret (tokens reset on restart).');
  }
  return global.__fpDevAuthSecret;
}

/**
 * Hash a plaintext password with a random 16-byte salt using scrypt.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Verify a plaintext password against a stored `${salt}:${derived}` hash.
 */
function verifyPassword(password, storedHash) {
  if (!password || !storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;

  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;

  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

/**
 * Create a signed HMAC-SHA256 bearer token.
 */
function signAuthToken(user) {
  const secret = getAuthSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id || user._id?.toString(),
      email: user.email,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  ).toString('base64url');

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return `${header}.${payload}.${signature}`;
}

/**
 * Verify a signed HMAC-SHA256 bearer token and return its decoded payload, or null.
 */
function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const secret = getAuthSecret();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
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
  const address = body?.address || {};

  if (!fullName) errors.fullName = 'Name is required.';
  if (!businessName) errors.businessName = 'Farm or restaurant name is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Valid email is required.';
  if (!/^(?:\+?977)?(?:9[6-8]\d{8}|0\d{7,8})$/.test(phone.replace(/[\s-]/g, ''))) {
    errors.phone = 'Valid Nepalese phone number is required.';
  }
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';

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
      passwordHash: password ? hashPassword(password) : '',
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
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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
  hashPassword,
  verifyPassword,
  signAuthToken,
  verifyAuthToken,
  validateRegisterPayload,
  validateLoginPayload,
};
