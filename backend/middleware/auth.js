/**
 * middleware/auth.js — Database guard and authentication/authorization guards.
 */

const { getDbStatus } = require('../config/db');
const User = require('../models/User');
const { verifyAuthToken } = require('../utils/authUtils');

function requireDatabase(req, res, next) {
  const { connected } = getDbStatus();
  if (!connected) {
    return res.status(503).json({
      message: 'Database is not connected. Check MONGODB_URI in backend/.env and restart the server.',
    });
  }
  return next();
}

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Please log in.' });
  }

  const decoded = verifyAuthToken(token);
  if (!decoded || !decoded.sub) {
    return res.status(401).json({ message: 'Your session has expired or is invalid. Please log in again.' });
  }

  try {
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists. Please log in again.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Your account has been suspended. Contact an administrator.' });
    }
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access is required.' });
  }
  return next();
}

module.exports = {
  requireDatabase,
  requireAuth,
  requireAdmin,
};
