import env from '../config/env.js';

/** Small helper so controllers can throw errors that carry an HTTP status. */
export class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details; // optional list of field errors
  }
}

/** Wraps async route handlers so rejected promises reach the error handler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

/** 404 for any /api route that does not exist. */
export function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/** Converts known library errors (Mongoose, JWT, JSON parsing) into clear 4xx responses. */
function normalise(err) {
  if (err instanceof ApiError) return err;

  // Mongoose schema validation failed -> list every field message
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new ApiError(400, details[0]?.message || 'Invalid data', details);
  }
  // Invalid ObjectId such as /api/orders/abc
  // (the submitted value is not echoed back)
  if (err.name === 'CastError') return new ApiError(400, `Invalid value for ${err.path}`);
  // Unique index violation (e.g. email or slug already used)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'field';
    return new ApiError(409, `That ${field} is already in use`);
  }
  if (err.name === 'JsonWebTokenError') return new ApiError(401, 'Invalid login token. Please sign in again.');
  if (err.name === 'TokenExpiredError') return new ApiError(401, 'Your session has expired. Please sign in again.');
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') return new ApiError(400, 'Request body is not valid JSON');
  if (err.type === 'entity.too.large') return new ApiError(413, 'Request body is too large');

  return err;
}

/**
 * Central error handler. Known errors return their own message; unexpected
 * errors return a generic message so internal details are never exposed.
 * The full error is still logged on the server.
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(rawErr, req, res, next) {
  const err = normalise(rawErr);
  const statusCode = err.statusCode || 500;
  const isServerError = statusCode >= 500;

  // Full details (including the stack) stay in the server log only - never in the response,
  // in any environment. Stack traces are never sent to the client.
  if (isServerError) console.error('[error]', err);

  res.status(statusCode).json({
    success: false,
    message: isServerError ? 'Something went wrong. Please try again later.' : err.message,
    ...(err.details && { errors: err.details }),
  });
}
