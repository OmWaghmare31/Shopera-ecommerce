import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

// Saved delivery address (embedded inside the user document).
export const ADDRESS_LABELS = ['Home', 'Work', 'Other'];
export const MAX_ADDRESSES = 10;

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, enum: { values: ADDRESS_LABELS, message: 'Label must be Home, Work or Other' }, default: 'Home' },
    fullName: { type: String, required: [true, 'Full name is required'], trim: true, maxlength: 80 },
    phone: { type: String, required: [true, 'Phone is required'], trim: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'] },
    line1: { type: String, required: [true, 'Address line 1 is required'], trim: true, maxlength: 150 },
    line2: { type: String, trim: true, maxlength: 150, default: '' },
    city: { type: String, required: [true, 'City is required'], trim: true, maxlength: 60 },
    state: { type: String, required: [true, 'State is required'], trim: true, maxlength: 60 },
    pincode: { type: String, required: [true, 'PIN code is required'], match: [/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'] },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Enter a valid email address'],
    },
    // Stores the bcrypt HASH, never the plain password. Excluded from queries by default.
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    phone: { type: String, trim: true, match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'] },
    addresses: [addressSchema],
    // Everyone registers as a customer. Admins are promoted with `npm run make-admin`.
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hash the password whenever it is created or changed.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Never send the password hash (or internal fields) in API responses.
userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
