/**
 * routes/adminRoutes.js — Real MongoDB-backed endpoints for the Admin Dashboard.
 */

const express = require('express');
const mongoose = require('mongoose');
const { getDbStatus } = require('../config/db');
const { requireAdmin, requireAuth, requireDatabase } = require('../middleware/auth');
const ActivityLog = require('../models/ActivityLog');
const FarmerProfile = require('../models/FarmerProfile');
const User = require('../models/User');

const router = express.Router();

router.use(requireDatabase, requireAuth, requireAdmin);

function formatFarmerProfileSummary(user, profileDoc) {
  const address = user.address || {};
  return {
    id: profileDoc ? profileDoc._id.toString() : null,
    userId: user._id.toString(),
    businessName: user.businessName,
    status: user.status,
    fullName: profileDoc?.fullName || user.fullName,
    email: profileDoc?.email || user.email,
    phone: profileDoc?.phone || user.phone,
    profilePicture: profileDoc?.profilePicture || '',
    province: profileDoc?.province || address.province || '',
    district: profileDoc?.district || address.district || '',
    municipality: profileDoc?.municipality || address.municipality || '',
    wardNumber: profileDoc?.wardNumber ?? address.wardNumber ?? null,
    toleVillage: profileDoc?.toleVillage || address.locality || '',
    citizenshipNumber: profileDoc?.citizenshipNumber || '',
    biography: profileDoc?.biography || '',
    hasCompletedProfile: Boolean(profileDoc),
    updatedAt: profileDoc?.updatedAt || user.updatedAt,
    createdAt: user.createdAt,
  };
}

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
      farmerProfiles,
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
      FarmerProfile.find({}).lean(),
      ActivityLog.find({})
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const profileByUserId = new Map(
      farmerProfiles.map((profile) => [profile.userId.toString(), profile])
    );

    const safeUsers = users.map((user) => {
      const uid = user._id.toString();
      const profile = user.role === 'farmer' ? profileByUserId.get(uid) || null : null;
      return {
        id: uid,
        role: user.role,
        fullName: user.fullName,
        businessName: user.businessName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        status: user.status,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt,
        farmerProfile:
          user.role === 'farmer' ? formatFarmerProfileSummary(user, profile) : null,
      };
    });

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

// GET /api/admin/farmers — View all registered farmer profiles
router.get('/farmers', async (req, res, next) => {
  try {
    const [farmers, profiles] = await Promise.all([
      User.find({ role: 'farmer' }).select('-passwordHash').sort({ createdAt: -1 }).lean(),
      FarmerProfile.find({}).lean(),
    ]);

    const profileByUserId = new Map(
      profiles.map((profile) => [profile.userId.toString(), profile])
    );

    const items = farmers.map((farmer) =>
      formatFarmerProfileSummary(farmer, profileByUserId.get(farmer._id.toString()) || null)
    );

    return res.json({
      farmers: items,
      total: items.length,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/admin/farmers/:id — View a specific registered farmer profile
router.get('/farmers/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid farmer user ID.' });
    }

    const farmer = await User.findOne({ _id: id, role: 'farmer' }).select('-passwordHash').lean();
    if (!farmer) {
      return res.status(404).json({ message: 'Farmer account not found.' });
    }

    const profileDoc = await FarmerProfile.findOne({ userId: farmer._id }).lean();

    return res.json({
      farmer: formatFarmerProfileSummary(farmer, profileDoc),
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
