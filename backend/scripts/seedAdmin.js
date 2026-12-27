/**
 * scripts/seedAdmin.js — Creates or updates the initial Admin account in MongoDB Atlas
 * using environment variables from backend/.env (never hardcoded credentials).
 *
 * Run with: npm run seed:admin
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const { hashPassword } = require('../utils/authUtils');

async function seedAdmin() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const fullName = String(process.env.ADMIN_NAME || 'System Administrator').trim();
  const businessName = String(process.env.ADMIN_BUSINESS || 'FarmProcure HQ').trim();
  const phone = String(process.env.ADMIN_PHONE || '+9779800000000').trim();

  if (!email || !password || password.includes('replace_with')) {
    console.error('[Seed] Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in backend/.env first.');
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('[Seed] ADMIN_PASSWORD must be at least 8 characters.');
    process.exit(1);
  }

  const connected = await connectDB();
  if (!connected) {
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const existing = await User.findOne({ email });

  if (existing) {
    existing.role = 'admin';
    existing.fullName = fullName;
    existing.businessName = businessName;
    existing.phone = phone;
    existing.passwordHash = passwordHash;
    existing.status = 'active';
    await existing.save();
    console.log(`[Seed] Updated existing admin account: ${email}`);
  } else {
    await User.create({
      role: 'admin',
      fullName,
      businessName,
      email,
      phone,
      passwordHash,
      status: 'active',
      address: {
        province: 'Bagmati Province',
        district: 'Kathmandu',
        municipality: 'Kathmandu Metropolitan City',
        wardNumber: 1,
        locality: 'Head Office',
      },
    });
    console.log(`[Seed] Created admin account: ${email}`);
  }

  await mongoose.disconnect();
}

seedAdmin().catch(async (error) => {
  console.error('[Seed] Failed:', error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
