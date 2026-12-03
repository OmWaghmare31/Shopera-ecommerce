/**
 * Removes MongoDB operator keys ("$gt", "$where", ...) and prototype-pollution keys
 * ("__proto__", "constructor", "prototype") from JSON request bodies, at any depth.
 *
 * Controllers already convert inputs to strings/numbers/ObjectIds before querying,
 * so this is defence in depth: a body such as { "email": { "$ne": null } } can never
 * reach a query as an operator. Express 5's default "simple" query parser does not
 * build nested objects from the URL, so req.query only ever holds strings (or arrays of strings).
 */
const BLOCKED = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_DEPTH = 20;

function clean(value, depth = 0) {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    if (key.startsWith('$') || BLOCKED.has(key)) continue;
    out[key] = clean(v, depth + 1);
  }
  return out;
}

export function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  next();
}

export default sanitizeBody;
