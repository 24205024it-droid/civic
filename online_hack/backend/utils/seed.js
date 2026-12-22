import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import connectDB from '../config/db.js';
import Department from '../models/Department.js';
import User from '../models/User.js';
import {
  DEFAULT_DEPARTMENTS,
  DEMO_ACCOUNTS,
  isDemoAuthEnabled,
} from '../config/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const ensureDefaultData = async ({ includeDemoUsers = isDemoAuthEnabled() } = {}) => {
  const departmentMap = new Map();

  for (const dept of DEFAULT_DEPARTMENTS) {
    const doc = await Department.findOneAndUpdate(
      { name: dept.name },
      { $setOnInsert: dept },
      { upsert: true, new: true }
    );
    departmentMap.set(dept.name, doc);
  }

  // Ensure strictly ONE fixed-credential Admin account configured via environment variables
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@civicportal.gov.in').trim().toLowerCase();
  const adminPassword = (process.env.ADMIN_PASSWORD || 'Admin@2026').trim();
  const adminName = (process.env.ADMIN_NAME || 'CivicEye Administrator').trim();

  // Remove any legacy/extra admin accounts so strictly ONE Admin exists
  await User.deleteMany({ role: 'admin', email: { $ne: adminEmail } });

  const existingAdmin = await User.findOne({ email: adminEmail }).select('+password');
  if (!existingAdmin) {
    await User.create({
      fullName: adminName,
      email: adminEmail,
      phone: '',
      password: adminPassword,
      role: 'admin',
      isActive: true,
      isDemo: false,
    });
    console.log(`[Auth] Single fixed Admin account ready: ${adminEmail}`);
  } else if (existingAdmin.role !== 'admin') {
    existingAdmin.role = 'admin';
    existingAdmin.isActive = true;
    await existingAdmin.save();
  }

  if (includeDemoUsers) {
    // Development demo accounts are disabled when ENABLE_DEMO_AUTH=false
    for (const demo of DEMO_ACCOUNTS) {
      const existing = await User.findOne({ email: demo.email });
      if (!existing) {
        const dept = demo.departmentName ? departmentMap.get(demo.departmentName) : null;
        await User.create({
          fullName: demo.fullName,
          email: demo.email,
          phone: demo.phone,
          password: demo.password,
          role: demo.role,
          department: dept ? dept._id : null,
          departmentName: dept ? dept.name : null,
          isDemo: true,
        });
      }
    }
  }
};

// Allow standalone invocation via `npm run seed`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  (async () => {
    try {
      await connectDB();
      await ensureDefaultData({ includeDemoUsers: process.env.NODE_ENV !== 'production' });
      console.log('[Seed] Departments and development demo accounts ensured.');
      process.exit(0);
    } catch (error) {
      console.error('[Seed] Failed:', error.message);
      process.exit(1);
    }
  })();
}
