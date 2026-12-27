/**
 * models/FarmerProfile.js — Dedicated Mongoose schema for Farmer Profile details,
 * kept separate from authentication credentials in models/User.js.
 */

const mongoose = require('mongoose');

const farmerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    profilePicture: {
      type: String,
      trim: true,
      default: '',
    },
    province: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    municipality: {
      type: String,
      required: true,
      trim: true,
    },
    wardNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 35,
    },
    toleVillage: {
      type: String,
      required: true,
      trim: true,
    },
    citizenshipNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    biography: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

farmerProfileSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    fullName: this.fullName,
    email: this.email,
    phone: this.phone,
    profilePicture: this.profilePicture || '',
    province: this.province,
    district: this.district,
    municipality: this.municipality,
    wardNumber: this.wardNumber,
    toleVillage: this.toleVillage,
    citizenshipNumber: this.citizenshipNumber || '',
    biography: this.biography || '',
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('FarmerProfile', farmerProfileSchema);
