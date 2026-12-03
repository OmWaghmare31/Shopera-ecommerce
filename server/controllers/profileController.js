import User, { ADDRESS_LABELS, MAX_ADDRESSES } from '../models/User.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeUser } from '../utils/serializers.js';
import { assertValidId } from '../utils/helpers.js';

const PHONE_RE = /^[6-9]\d{9}$/;
const PINCODE_RE = /^[1-9]\d{5}$/;
const ADDRESS_FIELDS = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'];

const str = (v) => (typeof v === 'string' ? v.trim() : v === undefined || v === null ? '' : String(v).trim());

/** Validates and normalises an address body. Returns { value, errors }. */
function readAddress(body = {}) {
  const value = {};
  for (const f of ADDRESS_FIELDS) value[f] = str(body[f]);
  if (!value.label) value.label = 'Home';

  const errors = [];
  if (!ADDRESS_LABELS.includes(value.label)) errors.push({ field: 'label', message: 'Label must be Home, Work or Other' });
  if (value.fullName.length < 2 || value.fullName.length > 80) errors.push({ field: 'fullName', message: 'Full name must be 2-80 characters' });
  if (!PHONE_RE.test(value.phone)) errors.push({ field: 'phone', message: 'Enter a valid 10-digit Indian mobile number' });
  if (value.line1.length < 3 || value.line1.length > 150) errors.push({ field: 'line1', message: 'Street address must be 3-150 characters' });
  if (value.line2.length > 150) errors.push({ field: 'line2', message: 'Address line 2 cannot exceed 150 characters' });
  if (value.city.length < 2 || value.city.length > 60) errors.push({ field: 'city', message: 'Enter a valid city' });
  if (value.state.length < 2 || value.state.length > 60) errors.push({ field: 'state', message: 'Enter a valid state' });
  if (!PINCODE_RE.test(value.pincode)) errors.push({ field: 'pincode', message: 'Enter a valid 6-digit PIN code' });
  return { value, errors };
}

const throwIfErrors = (errors) => {
  if (errors.length) throw new ApiError(400, errors[0].message, errors);
};

/** Loads the signed-in user (fresh, as a document) - every change is scoped to req.user. */
async function loadMe(req) {
  const user = await User.findById(req.user._id);
  if (!user) throw new ApiError(404, 'Account not found');
  return user;
}

const findAddress = (user, addressId) => {
  assertValidId(addressId, 'address id');
  const address = user.addresses.id(addressId);
  if (!address) throw new ApiError(404, 'Address not found'); // also covers other users' address ids
  return address;
};

/** Keeps exactly one default address whenever the user has any. */
function ensureOneDefault(user, preferredId) {
  if (!user.addresses.length) return;
  const target = preferredId
    ? user.addresses.id(preferredId)
    : user.addresses.find((a) => a.isDefault) || user.addresses[0];
  user.addresses.forEach((a) => {
    a.isDefault = String(a._id) === String(target._id);
  });
}

const respond = (res, user, status = 200) => res.status(status).json({ success: true, user: serializeUser(user) });

/**
 * PUT /api/auth/profile  Body: { name, phone }
 * Email, role and password cannot be changed here (any such fields are ignored).
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const errors = [];
  const updates = {};

  if (body.name !== undefined) {
    const name = str(body.name);
    if (name.length < 2 || name.length > 60) errors.push({ field: 'name', message: 'Name must be 2-60 characters' });
    else updates.name = name;
  }
  if (body.phone !== undefined) {
    const phone = str(body.phone);
    if (phone && !PHONE_RE.test(phone)) errors.push({ field: 'phone', message: 'Enter a valid 10-digit Indian mobile number' });
    else updates.phone = phone || undefined;
  }
  throwIfErrors(errors);
  if (!Object.keys(updates).length) throw new ApiError(400, 'Nothing to update');

  const user = await loadMe(req);
  if ('name' in updates) user.name = updates.name;
  if ('phone' in updates) user.phone = updates.phone;
  await user.save();
  respond(res, user);
});

/** POST /api/auth/addresses  Body: address fields (+ isDefault) */
export const addAddress = asyncHandler(async (req, res) => {
  const { value, errors } = readAddress(req.body);
  throwIfErrors(errors);

  const user = await loadMe(req);
  if (user.addresses.length >= MAX_ADDRESSES) throw new ApiError(400, `You can save up to ${MAX_ADDRESSES} addresses`);
  user.addresses.push(value);
  const added = user.addresses[user.addresses.length - 1];
  ensureOneDefault(user, req.body?.isDefault === true || user.addresses.length === 1 ? added._id : undefined);
  await user.save();
  res.status(201).json({ success: true, addressId: String(added._id), user: serializeUser(user) });
});

/** PUT /api/auth/addresses/:addressId */
export const updateAddress = asyncHandler(async (req, res) => {
  const { value, errors } = readAddress(req.body);
  throwIfErrors(errors);

  const user = await loadMe(req);
  const address = findAddress(user, req.params.addressId);
  address.set(value);
  if (req.body?.isDefault === true) ensureOneDefault(user, address._id);
  await user.save();
  respond(res, user);
});

/** DELETE /api/auth/addresses/:addressId */
export const deleteAddress = asyncHandler(async (req, res) => {
  const user = await loadMe(req);
  const address = findAddress(user, req.params.addressId);
  address.deleteOne();
  ensureOneDefault(user); // promote another address if the default was removed
  await user.save();
  respond(res, user);
});

/** PUT /api/auth/addresses/:addressId/default */
export const setDefaultAddress = asyncHandler(async (req, res) => {
  const user = await loadMe(req);
  const address = findAddress(user, req.params.addressId);
  ensureOneDefault(user, address._id);
  await user.save();
  respond(res, user);
});
