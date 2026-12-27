/**
 * models/User.js — Mongoose schema for FarmProcure accounts
 * Supports farmers, restaurants, and administrators.
 */

const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    province: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    municipality: { type: String, trim: true, default: '' },
    wardNumber: { type: Number, min: 1, max: 35 },
    locality: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['farmer', 'restaurant', 'admin'],
      required: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    address: {
      type: addressSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    role: this.role,
    fullName: this.fullName,
    businessName: this.businessName,
    email: this.email,
    phone: this.phone,
    address: this.address,
    status: this.status,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
