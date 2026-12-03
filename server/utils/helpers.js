import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';

/** Signs a JWT whose subject is the user id. */
export const generateToken = (userId) =>
  jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn, algorithm: 'HS256' });

/** "Home & Kitchen!" -> "home-kitchen" */
export const slugify = (text = '') =>
  String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Escapes user text so it can be used safely inside a RegExp (prevents regex injection). */
export const escapeRegex = (text = '') => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const isValidId = (id) => mongoose.isValidObjectId(id) && String(new mongoose.Types.ObjectId(id)) === String(id);

/** Throws a 400 if `id` is not a valid MongoDB ObjectId. */
export function assertValidId(id, label = 'id') {
  if (!isValidId(id)) throw new ApiError(400, `Invalid ${label}`);
}

/** Copies only the allowed keys from req.body (prevents mass assignment, e.g. setting role). */
export const pick = (obj = {}, keys = []) =>
  keys.reduce((out, key) => {
    if (obj[key] !== undefined) out[key] = obj[key];
    return out;
  }, {});

/** Parses a positive integer query parameter with bounds. */
export function toInt(value, { fallback, min = 1, max = Infinity } = {}) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}

/** Parses an optional non-negative number query parameter. */
export function toNumber(value) {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/* ---------- Admin input sanitising (products & categories) ---------- */
const URL_RE = /^https?:\/\/[^\s<>"']+$/i;
export const isHttpUrl = (v) => typeof v === 'string' && URL_RE.test(v.trim()) && v.trim().length <= 1000;

const cleanStringList = (value, { max, maxLen, label }) => {
  if (!Array.isArray(value)) throw new ApiError(400, `${label} must be a list`);
  const list = value.map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean);
  if (list.length > max) throw new ApiError(400, `${label} can have at most ${max} entries`);
  if (list.some((v) => v.length > maxLen)) throw new ApiError(400, `Each ${label.toLowerCase()} entry must be at most ${maxLen} characters`);
  return list;
};

const numberField = (value, label, { min = 0, max = 10_000_000, integer = false } = {}) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new ApiError(400, `${label} must be a number`);
  if (integer && !Number.isInteger(n)) throw new ApiError(400, `${label} must be a whole number`);
  if (n < min || n > max) throw new ApiError(400, `${label} must be between ${min} and ${max}`);
  return n;
};

/**
 * Validates and normalises admin product input (already pick()-ed).
 * Throws ApiError(400) with a clear message; Mongoose validators still run afterwards.
 */
export function sanitizeProductInput(data, { isCreate = false } = {}) {
  const out = { ...data };
  for (const key of ['name', 'brand', 'shortDescription', 'description']) {
    if (out[key] !== undefined) out[key] = typeof out[key] === 'string' ? out[key].trim() : '';
  }
  if (isCreate) {
    for (const [key, label] of [['name', 'Product name'], ['brand', 'Brand'], ['description', 'Description']]) {
      if (!out[key]) throw new ApiError(400, `${label} is required`);
    }
    for (const [key, label] of [['price', 'Price'], ['mrp', 'MRP'], ['stock', 'Stock']]) {
      if (out[key] === undefined || out[key] === '') throw new ApiError(400, `${label} is required`);
    }
  }
  if (out.price !== undefined) out.price = numberField(out.price, 'Price', { min: 1 });
  if (out.mrp !== undefined) out.mrp = numberField(out.mrp, 'MRP', { min: 1 });
  if (out.stock !== undefined) out.stock = numberField(out.stock, 'Stock', { max: 100000, integer: true });
  if (out.price !== undefined && out.mrp !== undefined && out.mrp < out.price) {
    throw new ApiError(400, 'MRP must be greater than or equal to the selling price');
  }
  if (out.images !== undefined || isCreate) {
    const images = cleanStringList(out.images ?? [], { max: 8, maxLen: 1000, label: 'Images' });
    if (!images.length) throw new ApiError(400, 'At least one image URL is required');
    if (!images.every(isHttpUrl)) throw new ApiError(400, 'Every image must be a valid http(s) URL');
    out.images = images;
  }
  if (out.highlights !== undefined) out.highlights = cleanStringList(out.highlights, { max: 10, maxLen: 200, label: 'Highlights' });
  if (out.tags !== undefined) out.tags = cleanStringList(out.tags, { max: 20, maxLen: 40, label: 'Tags' }).map((t) => t.toLowerCase());
  if (out.specifications !== undefined) {
    const specs = out.specifications;
    if (!specs || typeof specs !== 'object' || Array.isArray(specs)) throw new ApiError(400, 'Specifications must be key-value pairs');
    const clean = {};
    for (const [rawKey, rawValue] of Object.entries(specs)) {
      const key = String(rawKey).trim().replace(/[.$]/g, '');
      const value = rawValue === null || rawValue === undefined ? '' : String(rawValue).trim();
      if (!key || !value) continue;
      if (key.length > 60 || value.length > 300) throw new ApiError(400, 'Specification names must be ≤ 60 and values ≤ 300 characters');
      clean[key] = value;
    }
    if (Object.keys(clean).length > 30) throw new ApiError(400, 'At most 30 specifications are allowed');
    out.specifications = clean;
  }
  for (const flag of ['isFeatured', 'isBestSeller', 'isDeal', 'isActive']) {
    if (out[flag] !== undefined) out[flag] = out[flag] === true || out[flag] === 'true';
  }
  return out;
}

/** Validates admin category input. */
export function sanitizeCategoryInput(data, { isCreate = false } = {}) {
  const out = { ...data };
  if (out.name !== undefined) out.name = typeof out.name === 'string' ? out.name.trim() : '';
  if (isCreate && !out.name) throw new ApiError(400, 'Category name is required');
  if (out.name !== undefined && !out.name) throw new ApiError(400, 'Category name cannot be empty');
  if (out.description !== undefined) out.description = typeof out.description === 'string' ? out.description.trim() : '';
  if (out.image !== undefined) {
    out.image = typeof out.image === 'string' ? out.image.trim() : '';
    if (out.image && !isHttpUrl(out.image)) throw new ApiError(400, 'Image must be a valid http(s) URL');
  }
  if (out.sortOrder !== undefined) out.sortOrder = numberField(out.sortOrder, 'Sort order', { min: 0, max: 10000, integer: true });
  if (out.isActive !== undefined) out.isActive = out.isActive === true || out.isActive === 'true';
  return out;
}
