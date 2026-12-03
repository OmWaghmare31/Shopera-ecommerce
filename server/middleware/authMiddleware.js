import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import env from '../config/env.js';
import User from '../models/User.js';
import { ApiError, asyncHandler } from './errorMiddleware.js';

/**
 * protect: requires a valid JWT in the "Authorization: Bearer <token>" header.
 * Loads the user from the database (so deleted/disabled users and role
 * changes take effect immediately) and attaches it as req.user.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'Please sign in to continue');

  const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  if (!mongoose.isValidObjectId(payload?.sub)) throw new ApiError(401, 'Invalid login token. Please sign in again.');
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new ApiError(401, 'Account not found or disabled. Please sign in again.');

  req.user = user;
  next();
});

/** authorize('admin'): only users with one of the given roles may continue. */
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Please sign in to continue'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to do this'));
  next();
};
