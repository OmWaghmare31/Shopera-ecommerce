// Loads environment variables from server/.env and exposes them in one place,
// so the rest of the code never reads process.env directly.
// Values are never logged anywhere in the app.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Always load server/.env, no matter which folder a command is started from.
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(serverDir, '.env'), quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI?.trim() || '', // required - no default, so a missing value fails loudly
  jwtSecret: process.env.JWT_SECRET?.trim() || '', // required - signs login tokens
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Optional Razorpay TEST keys. When absent, checkout offers clearly labelled demo payments only.
  razorpayKeyId: process.env.RAZORPAY_KEY_ID?.trim() || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || '',
};
env.razorpayConfigured = Boolean(env.razorpayKeyId && env.razorpayKeySecret);

// Browser origins allowed by CORS. CLIENT_URL may hold several comma-separated origins,
// e.g. "https://shopera.vercel.app,https://www.example.com". The local Vite dev server
// (http://localhost:5173) is always allowed. Trailing slashes are ignored.
const LOCAL_CLIENT = 'http://localhost:5173';
const normaliseOrigin = (o) => o.trim().replace(/\/+$/, '');
env.clientUrls = [
  ...new Set([...(process.env.CLIENT_URL || '').split(',').map(normaliseOrigin).filter(Boolean), LOCAL_CLIENT]),
];
env.clientUrl = env.clientUrls[0]; // primary storefront origin

env.isProduction = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';

/** Returns a list of configuration problems (names only, never values). */
export function checkRequiredEnv() {
  const problems = [];
  if (!env.mongoUri) problems.push('MONGODB_URI is not set');
  if (env.jwtSecret.length < 32) problems.push('JWT_SECRET is missing or shorter than 32 characters');
  return problems;
}

export default env;
