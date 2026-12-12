/**
 * routes/authRoutes.js — Authentication endpoints backed by MongoDB Atlas.
 */

const express = require('express');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');
const { requireAuth, requireDatabase } = require('../middleware/auth');
const {
  signAuthToken,
  validateLoginPayload,
  validateRegisterPayload,
  verifyPassword,
} = require('../utils/authUtils');

const router = express.Router();

// POST /api/auth/register
router.post('/register', requireDatabase, async (req, res, next) => {
  try {
    const { isValid, errors, sanitized } = validateRegisterPayload(req.body);
    if (!isValid) {
      return res.status(400).json({
        message: 'Please correct the highlighted registration fields.',
        errors,
      });
    }

    const existingUser = await User.findOne({ email: sanitized.email }).lean();
    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
        errors: { email: 'This email address is already registered.' },
      });
    }

    const createdUser = await User.create({
      role: sanitized.role,
      fullName: sanitized.fullName,
      businessName: sanitized.businessName,
      email: sanitized.email,
      phone: sanitized.phone,
      passwordHash: sanitized.passwordHash,
      address: sanitized.address,
      status: 'active',
    });

    const roleTitle = sanitized.role === 'farmer' ? 'Farmer' : 'Restaurant';
    await ActivityLog.create({
      action: 'USER_REGISTERED',
      actorId: createdUser._id,
      actorName: createdUser.fullName,
      actorEmail: createdUser.email,
      actorRole: createdUser.role,
      description: `${roleTitle} account registered for ${createdUser.businessName}.`,
    });

    return res.status(201).json({
      message: `${roleTitle} account created for ${createdUser.businessName} (${createdUser.email}).`,
      account: createdUser.toSafeObject(),
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
        errors: { email: 'This email address is already registered.' },
      });
    }
    return next(error);
  }
});

// POST /api/auth/login
router.post('/login', requireDatabase, async (req, res, next) => {
  try {
    const { isValid, errors, sanitized } = validateLoginPayload(req.body);
    if (!isValid) {
      return res.status(400).json({
        message: 'Please provide both a valid email and password.',
        errors,
      });
    }

    const user = await User.findOne({ email: sanitized.email });
    if (!user || !verifyPassword(sanitized.password, user.passwordHash)) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        message: 'This account is suspended. Please contact an administrator.',
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    await ActivityLog.create({
      action: 'USER_LOGGED_IN',
      actorId: user._id,
      actorName: user.fullName,
      actorEmail: user.email,
      actorRole: user.role,
      description: `${user.fullName} (${user.role}) signed in.`,
    });

    const token = signAuthToken(user);

    return res.json({
      message: `Welcome back, ${user.fullName}.`,
      token,
      user: user.toSafeObject(),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/auth/me
router.get('/me', requireDatabase, requireAuth, (req, res) => {
  return res.json({
    user: req.user.toSafeObject(),
  });
});

module.exports = router;
