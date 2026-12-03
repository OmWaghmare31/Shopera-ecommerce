import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [60, 'Category name cannot exceed 60 characters'],
    },
    // URL-friendly identifier used in links, e.g. /products?category=home-kitchen
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens'],
    },
    description: { type: String, trim: true, maxlength: [300, 'Description cannot exceed 300 characters'], default: '' },
    image: { type: String, trim: true, default: '' },
    sortOrder: { type: Number, default: 0 }, // display order on the homepage
    isActive: { type: Boolean, default: true }, // hide a category without deleting it
  },
  { timestamps: true }
);

categorySchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model('Category', categorySchema);
