/**
 * routes/adminRoutes.js — Real MongoDB-backed endpoints for the Admin Dashboard.
 */

const express = require('express');
const mongoose = require('mongoose');
const { getDbStatus } = require('../config/db');
const { requireAdmin, requireAuth, requireDatabase } = require('../middleware/auth');
const ActivityLog = require('../models/ActivityLog');
const User = require('../models/User');

const router = express.Router();

router.use(requireDatabase, requireAuth, requireAdmin);

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalFarmers,
      totalRestaurants,
      totalAdmins,
      activeUsers,
      suspendedUsers,
      users,
      recentActivity,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ role: 'farmer' }),
      User.countDocuments({ role: 'restaurant' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: 'suspended' }),
      User.find({})
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ActivityLog.find({})
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const safeUsers = users.map((user) => ({
      id: user._id.toString(),
      role: user.role,
      fullName: user.fullName,
      businessName: user.businessName,
      email: user.email,
      phone: user.phone,
      address: user.address,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    }));

    const formattedActivity = recentActivity.map((entry) => ({
      id: entry._id.toString(),
      action: entry.action,
      actorName: entry.actorName,
      actorEmail: entry.actorEmail,
      actorRole: entry.actorRole,
      description: entry.description,
      createdAt: entry.createdAt,
    }));

    return res.json({
      database: getDbStatus(),
      stats: {
        totalUsers,
        totalFarmers,
        totalRestaurants,
        totalAdmins,
        activeUsers,
        suspendedUsers,
      },
      recentActivity: formattedActivity,
      users: safeUsers,
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/admin/users/:id/status
router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    if (status !== 'active' && status !== 'suspended') {
      return res.status(400).json({ message: 'Status must be either active or suspended.' });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (targetUser._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot suspend your own administrator account.' });
    }

    targetUser.status = status;
    await targetUser.save();

    await ActivityLog.create({
      action: 'USER_STATUS_UPDATED',
      actorId: req.user._id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      description: `Changed ${targetUser.email} status to ${status}.`,
    });

    return res.json({
      message: `Updated ${targetUser.email} status to ${status}.`,
      user: targetUser.toSafeObject(),
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
