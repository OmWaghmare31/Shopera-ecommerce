import mongoose from 'mongoose';

/**
 * Product.
 * Discount design: we store the selling `price` and the original `mrp`
 * (maximum retail price). The discount percentage is calculated from them
 * (virtual `discountPercent`), so it can never get out of sync.
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [150, 'Product name cannot exceed 150 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Product slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers and hyphens'],
    },
    brand: { type: String, required: [true, 'Brand is required'], trim: true, maxlength: 60 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required'] },

    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    mrp: {
      type: Number,
      required: [true, 'MRP is required'],
      validate: {
        // `this` is the document on save; on findOneAndUpdate it is the query, so skip there.
        validator(value) {
          return typeof this.get !== 'function' || this.get('price') == null || value >= this.get('price');
        },
        message: 'MRP must be greater than or equal to the selling price',
      },
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Stock cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Stock must be a whole number' },
    },

    images: {
      type: [{ type: String, trim: true }],
      validate: { validator: (arr) => arr.length > 0, message: 'At least one product image is required' },
    },
    shortDescription: { type: String, trim: true, maxlength: 300, default: '' },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 5000 },
    highlights: [{ type: String, trim: true, maxlength: 200 }],
    specifications: { type: Map, of: String, default: {} }, // e.g. { RAM: '8 GB', Battery: '5000 mAh' }
    tags: [{ type: String, trim: true, lowercase: true }],

    // Ratings summary. Sample products start with demo values (ratingsAreDemo = true).
    // As soon as a real customer review is posted, the summary is recalculated
    // from real reviews only and ratingsAreDemo becomes false.
    rating: { type: Number, default: 0, min: 0, max: 5 },
    numRatings: { type: Number, default: 0, min: 0 },
    ratingsAreDemo: { type: Boolean, default: false },

    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    isDeal: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }, // hidden from the storefront when false
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.virtual('discountPercent').get(function discountPercent() {
  return this.mrp > this.price ? Math.round(((this.mrp - this.price) / this.mrp) * 100) : 0;
});
productSchema.virtual('inStock').get(function inStock() {
  return this.stock > 0;
});

// Indexes for the storefront's common queries.
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ isActive: 1, price: 1 });
productSchema.index({ isActive: 1, numRatings: -1 });
productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isDeal: 1, isBestSeller: 1, isFeatured: 1 });

export default mongoose.model('Product', productSchema);
