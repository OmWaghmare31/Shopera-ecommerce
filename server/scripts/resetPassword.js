/**
 * Sets a new password for an EXISTING account (e.g. a forgotten admin password).
 * The new password is typed at a hidden prompt - it is never passed as a
 * command-line argument, echoed, logged or stored in plain text (the User
 * model hashes it with bcrypt on save).
 *
 *   npm run reset-password -- you@example.com
 */
import readline from 'node:readline';
import { connectDB, disconnectDB, logDbError } from '../config/db.js';
import User from '../models/User.js';

const email = process.argv[2]?.trim().toLowerCase();

if (!email || email.startsWith('--')) {
  console.error('Usage: npm run reset-password -- <email>');
  process.exit(1);
}

if (!process.stdin.isTTY) {
  console.error('[reset] Run this in an interactive terminal so the password can be typed hidden.');
  process.exit(1);
}

/** Prompts for input without echoing the typed characters. */
function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    const write = rl._writeToOutput.bind(rl);
    rl._writeToOutput = (text) => {
      if (!muted) write(text); // show the prompt, hide what is typed
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

/** Same rule the registration endpoint enforces. */
function validatePassword(password) {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (password.length > 64) return 'Password cannot exceed 64 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password must contain at least one letter and one number';
  return null;
}

const password = await askHidden('New password: ');
const problem = validatePassword(password);
if (problem) {
  console.error(`[reset] ${problem}`);
  process.exit(1);
}
const confirm = await askHidden('Confirm new password: ');
if (confirm !== password) {
  console.error('[reset] Passwords do not match. Nothing was changed.');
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
    console.error(`[reset] No account found for ${email}.`);
    process.exitCode = 1;
  } else {
    user.password = password; // hashed by the model's pre-save hook
    await user.save();
    console.log(`[reset] Password updated for ${email} (role: ${user.role}).`);
  }
} finally {
  await disconnectDB();
}
