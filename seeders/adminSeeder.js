import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../model/user/User.js';

dotenv.config();

const ADMIN = {
  name: process.env.ADMIN_NAME || 'Admin',
  email: (process.env.ADMIN_EMAIL || 'admin@gmail.com').toLowerCase(),
  password: process.env.ADMIN_PASSWORD || 'Admin@123',
  mobile: process.env.ADMIN_MOBILE || '9999999999',
  address: process.env.ADMIN_ADDRESS || 'Dento-care Head Office',
  role: 'admin'
};

const seedAdmin = async () => {
  await connectDB();

  const existing = await User.findOne({ email: ADMIN.email });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
      console.log(`Existing user ${ADMIN.email} promoted to admin`);
    } else {
      console.log(`Admin ${ADMIN.email} already exists, skipping`);
    }
    return;
  }

  const mobileTaken = await User.exists({ mobile: ADMIN.mobile });
  if (mobileTaken) {
    throw new Error(`Mobile ${ADMIN.mobile} is already used by another user. Set ADMIN_MOBILE in .env`);
  }

  await User.create(ADMIN);
  console.log(`Admin created: ${ADMIN.email}`);
};

seedAdmin()
  .catch((error) => {
    console.error('Admin seeding failed:', error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
