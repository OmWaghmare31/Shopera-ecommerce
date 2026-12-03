/**
 * Promotes an EXISTING registered user to administrator (or reverts them).
 * Nobody becomes an admin automatically - this has to be run on purpose.
 *
 *   npm run make-admin -- you@example.com
 *   npm run make-admin -- you@example.com --revoke
 */
import { connectDB, disconnectDB, logDbError } from '../config/db.js';
import User from '../models/User.js';

const email = process.argv[2]?.trim().toLowerCase();
const revoke = process.argv.includes('--revoke');

if (!email || email.startsWith('--')) {
  console.error('Usage: npm run make-admin -- <email> [--revoke]');
  process.exit(1);
}

try {
  await connectDB();
} catch (error) {
  logDbError(error);
  process.exit(1);
}

try {
  const user = await User.findOne({ email });
  if (!user) {
    console.error(`[admin] No account found for ${email}. Register on the website first.`);
    process.exitCode = 1;
  } else {
    user.role = revoke ? 'customer' : 'admin';
    await user.save();
    console.log(`[admin] ${email} is now: ${user.role}`);
  }
} finally {
  await disconnectDB();
}
