/**
 * middleware/auth.js — Database guard, JWT authentication, token revocation check,
 * and role-based authorization guards.
 */

const { getDbStatus } = require('../config/db');
const RevokedToken = require('../models/RevokedToken');
const User = require('../models/User');
const { AUTH_COOKIE_NAME, verifyAuthToken } = require('../utils/authUtils');

function requireDatabase(req, res, next) {
  const { connected } = getDbStatus();
  if (!connected) {
    return res.status(503).json({
      message: 'Database is not connected. Check MONGODB_URI in backend/.env and restart the server.',
    });
  }
  return next();
}

function extractAuthToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return '';
}

async function requireAuth(req, res, next) {
  const token = extractAuthToken(req);

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }

  const verification = verifyAuthToken(token);
  if (!verification.valid || !verification.decoded?.sub) {
    return res.status(401).json({
      message: verification.message || 'Your session has expired or is invalid. Please log in again.',
      code: verification.reason === 'expired' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
    });
  }

  const { decoded } = verification;

  try {
    if (decoded.jti) {
      const revoked = await RevokedToken.exists({ jti: decoded.jti });
      if (revoked) {
        return res.status(401).json({
          message: 'Your session has been logged out. Please log in again.',
          code: 'TOKEN_REVOKED',
        });
      }
    }

    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists. Please log in again.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Your account has been suspended. Contact an administrator.' });
    }

    req.user = user;
    req.auth = decoded;
    req.authToken = token;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to access this resource.',
      });
    }
    return next();
  };
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access is required.' });
  }
  return next();
}

function requireFarmer(req, res, next) {
  if (!req.user || req.user.role !== 'farmer') {
    return res.status(403).json({ message: 'Farmer access is required.' });
  }
  return next();
}

module.exports = {
  extractAuthToken,
  requireDatabase,
  requireAuth,
  requireRole,
  requireAdmin,
  requireFarmer,
};
