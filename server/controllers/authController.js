import User from '../models/User.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { generateToken } from '../utils/helpers.js';
import { serializeUser } from '../utils/serializers.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Password rule: 8-64 characters with at least one letter and one number. */
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters';
  if (password.length > 64) return 'Password cannot exceed 64 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Password must contain at least one letter and one number';
  return null;
}

/**
 * POST /api/auth/register
 * Body: { name, email, password, confirmPassword, phone? }
 * Every new account is a customer - the role cannot be chosen by the client.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, confirmPassword, phone } = req.body || {};

  const errors = [];
  if (!name || String(name).trim().length < 2) errors.push({ field: 'name', message: 'Name must be at least 2 characters' });
  if (!email || !EMAIL_RE.test(String(email).trim())) errors.push({ field: 'email', message: 'Enter a valid email address' });
  const pwError = validatePassword(password);
  if (pwError) errors.push({ field: 'password', message: pwError });
  if (confirmPassword !== undefined && confirmPassword !== password) {
    errors.push({ field: 'confirmPassword', message: 'Passwords do not match' });
  }
  if (errors.length) throw new ApiError(400, errors[0].message, errors);

  const normalisedEmail = String(email).trim().toLowerCase();
  if (await User.exists({ email: normalisedEmail })) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalisedEmail,
    password, // hashed by the User model's pre-save hook
    ...(phone && { phone: String(phone).trim() }),
  });

  res.status(201).json({ success: true, token: generateToken(user._id), user: serializeUser(user) });
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Uses one generic message for both wrong email and wrong password, so the
 * response does not reveal which accounts exist.
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new ApiError(400, 'Email and password are required');

  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
  const valid = user && user.isActive && (await user.comparePassword(String(password)));
  if (!valid) throw new ApiError(401, 'Invalid email or password');

  res.json({ success: true, token: generateToken(user._id), user: serializeUser(user) });
});

/** GET /api/auth/me - the signed-in user's profile */
export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: serializeUser(req.user) });
});
