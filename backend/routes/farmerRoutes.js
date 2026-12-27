/**
 * routes/farmerRoutes.js — Authenticated Farmer Profile Management endpoints.
 */

const express = require('express');
const ActivityLog = require('../models/ActivityLog');
const FarmerProfile = require('../models/FarmerProfile');
const User = require('../models/User');
const { requireDatabase, requireAuth, requireFarmer } = require('../middleware/auth');
const {
  handleOptionalProfilePicture,
  handleSingleProfilePicture,
  removeUploadedProfileFile,
} = require('../middleware/upload');
const { EMAIL_PATTERN, NEPAL_PHONE_PATTERN } = require('../utils/authUtils');

const router = express.Router();

// Enforce database connectivity, JWT auth, and farmer-only role across all farmer routes.
router.use(requireDatabase, requireAuth, requireFarmer);

function buildDefaultProfilePayload(user) {
  const address = user.address || {};
  return {
    userId: user._id,
    fullName: user.fullName || '',
    email: user.email || '',
    phone: user.phone || '',
    profilePicture: '',
    province: address.province || '',
    district: address.district || '',
    municipality: address.municipality || '',
    wardNumber: Number.isInteger(address.wardNumber) ? address.wardNumber : 1,
    toleVillage: address.locality || '',
    citizenshipNumber: '',
    biography: '',
  };
}

function validateFarmerProfilePayload(body) {
  const errors = {};

  const fullName = String(body?.fullName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = String(body?.phone || '').trim();
  const province = String(body?.province || '').trim();
  const district = String(body?.district || '').trim();
  const municipality = String(body?.municipality || '').trim();
  const wardNumber = Number(body?.wardNumber);
  const toleVillage = String(body?.toleVillage || '').trim();
  const citizenshipNumber = String(body?.citizenshipNumber || '').trim();
  const biography = String(body?.biography || '').trim();

  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length > 100) {
    errors.fullName = 'Full name must not exceed 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (!NEPAL_PHONE_PATTERN.test(phone.replace(/[\s-]/g, ''))) {
    errors.phone = 'Valid Nepalese phone number is required.';
  }

  if (!province) errors.province = 'Province is required.';
  if (!district) errors.district = 'District is required.';
  if (!municipality) errors.municipality = 'Municipality is required.';
  if (!Number.isInteger(wardNumber) || wardNumber < 1 || wardNumber > 35) {
    errors.wardNumber = 'Ward number must be an integer between 1 and 35.';
  }
  if (!toleVillage) errors.toleVillage = 'Tole / Village is required.';

  if (citizenshipNumber) {
    if (citizenshipNumber.length > 30 || !/^[A-Za-z0-9/-]{3,30}$/.test(citizenshipNumber)) {
      errors.citizenshipNumber =
        'Citizenship number must be 3–30 characters (letters, numbers, hyphens, or slashes).';
    }
  }

  if (biography.length > 1000) {
    errors.biography = 'Biography must not exceed 1000 characters.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      email,
      phone,
      province,
      district,
      municipality,
      wardNumber,
      toleVillage,
      citizenshipNumber,
      biography,
    },
  };
}

async function getOrCreateProfileForUser(user) {
  let profile = await FarmerProfile.findOne({ userId: user._id });
  if (!profile) {
    const defaults = buildDefaultProfilePayload(user);
    if (defaults.fullName && defaults.email && defaults.phone && defaults.province && defaults.district && defaults.municipality && defaults.toleVillage) {
      profile = await FarmerProfile.create(defaults);
    }
  }
  return profile;
}

async function handleGetOwnProfile(req, res, next) {
  try {
    const profile = await getOrCreateProfileForUser(req.user);
    return res.json({
      profile: profile ? profile.toSafeObject() : buildDefaultProfilePayload(req.user),
      user: req.user.toSafeObject(),
    });
  } catch (error) {
    return next(error);
  }
}

async function handleUpsertOwnProfile(req, res, next) {
  const uploadedFileUrl = req.file ? `/uploads/profiles/${req.file.filename}` : '';

  try {
    const { isValid, errors, sanitized } = validateFarmerProfilePayload(req.body);
    if (!isValid) {
      if (uploadedFileUrl) removeUploadedProfileFile(uploadedFileUrl);
      return res.status(400).json({
        message: 'Please correct the highlighted profile fields.',
        errors,
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      if (uploadedFileUrl) removeUploadedProfileFile(uploadedFileUrl);
      return res.status(401).json({ message: 'Authenticated account not found.' });
    }

    if (sanitized.email !== user.email) {
      const duplicate = await User.findOne({
        email: sanitized.email,
        _id: { $ne: user._id },
      }).lean();
      if (duplicate) {
        if (uploadedFileUrl) removeUploadedProfileFile(uploadedFileUrl);
        return res.status(409).json({
          message: 'This email address is already registered to another account.',
          errors: { email: 'Email address is already in use.' },
        });
      }
      user.email = sanitized.email;
    }

    // Update non-privileged account fields to stay consistent while never modifying role or status.
    user.fullName = sanitized.fullName;
    user.phone = sanitized.phone;
    user.address = {
      province: sanitized.province,
      district: sanitized.district,
      municipality: sanitized.municipality,
      wardNumber: sanitized.wardNumber,
      locality: sanitized.toleVillage,
    };
    await user.save();

    const existingProfile = await FarmerProfile.findOne({ userId: user._id });
    const previousPicture = existingProfile?.profilePicture || '';

    const updateFields = {
      fullName: sanitized.fullName,
      email: sanitized.email,
      phone: sanitized.phone,
      province: sanitized.province,
      district: sanitized.district,
      municipality: sanitized.municipality,
      wardNumber: sanitized.wardNumber,
      toleVillage: sanitized.toleVillage,
      citizenshipNumber: sanitized.citizenshipNumber,
      biography: sanitized.biography,
    };

    if (uploadedFileUrl) {
      updateFields.profilePicture = uploadedFileUrl;
    }

    const profile = await FarmerProfile.findOneAndUpdate(
      { userId: user._id },
      { $set: updateFields, $setOnInsert: { userId: user._id } },
      { new: true, upsert: true, runValidators: true }
    );

    if (uploadedFileUrl && previousPicture && previousPicture !== uploadedFileUrl) {
      removeUploadedProfileFile(previousPicture);
    }

    await ActivityLog.create({
      action: 'FARMER_PROFILE_UPDATED',
      actorId: user._id,
      actorName: user.fullName,
      actorEmail: user.email,
      actorRole: user.role,
      description: `${user.fullName} updated their farmer profile.`,
    });

    return res.json({
      message: 'Farmer profile saved successfully.',
      profile: profile.toSafeObject(),
      user: user.toSafeObject(),
    });
  } catch (error) {
    if (uploadedFileUrl) removeUploadedProfileFile(uploadedFileUrl);
    if (error && error.code === 11000) {
      return res.status(409).json({
        message: 'Email address is already in use.',
        errors: { email: 'Email address is already in use.' },
      });
    }
    return next(error);
  }
}

// GET /api/farmer/profile
router.get('/profile', handleGetOwnProfile);

// POST & PUT /api/farmer/profile
router.post('/profile', handleOptionalProfilePicture, handleUpsertOwnProfile);
router.put('/profile', handleOptionalProfilePicture, handleUpsertOwnProfile);

// Explicit authorization guard if someone requests /api/farmer/profile/:id
router.get('/profile/:id', (req, res, next) => {
  if (req.params.id !== req.user._id.toString()) {
    return res.status(403).json({
      message: 'You are not authorized to access another farmer profile.',
    });
  }
  return handleGetOwnProfile(req, res, next);
});

router.put('/profile/:id', handleOptionalProfilePicture, (req, res, next) => {
  if (req.params.id !== req.user._id.toString()) {
    if (req.file) removeUploadedProfileFile(`/uploads/profiles/${req.file.filename}`);
    return res.status(403).json({
      message: 'You are not authorized to modify another farmer profile.',
    });
  }
  return handleUpsertOwnProfile(req, res, next);
});

// POST /api/farmer/profile/picture
router.post('/profile/picture', handleSingleProfilePicture, async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please select an image file to upload.' });
  }

  const uploadedFileUrl = `/uploads/profiles/${req.file.filename}`;

  try {
    let profile = await FarmerProfile.findOne({ userId: req.user._id });
    const previousPicture = profile?.profilePicture || '';

    if (!profile) {
      const defaults = buildDefaultProfilePayload(req.user);
      defaults.profilePicture = uploadedFileUrl;
      profile = await FarmerProfile.create(defaults);
    } else {
      profile.profilePicture = uploadedFileUrl;
      await profile.save();
    }

    if (previousPicture && previousPicture !== uploadedFileUrl) {
      removeUploadedProfileFile(previousPicture);
    }

    await ActivityLog.create({
      action: 'FARMER_PROFILE_UPDATED',
      actorId: req.user._id,
      actorName: req.user.fullName,
      actorEmail: req.user.email,
      actorRole: req.user.role,
      description: `${req.user.fullName} updated their farmer profile picture.`,
    });

    return res.json({
      message: 'Profile picture uploaded successfully.',
      profilePicture: profile.profilePicture,
      profile: profile.toSafeObject(),
    });
  } catch (error) {
    removeUploadedProfileFile(uploadedFileUrl);
    return next(error);
  }
});

module.exports = router;
