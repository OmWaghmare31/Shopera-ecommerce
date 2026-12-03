import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { assertValidId, toInt } from '../utils/helpers.js';

/**
 * Recalculates a product's rating summary from REAL reviews only.
 * Once a product has at least one real review, its demo rating is replaced.
 */
/**
 * Recalculates a product's rating from real customer reviews.
 * When the last review is removed the rating resets to 0 (no demo rating is restored).
 * Returns the updated { rating, numRatings, ratingsAreDemo }.
 */
export async function refreshProductRating(productId) {
  const id = new mongoose.Types.ObjectId(String(productId));
  const [stats] = await Review.aggregate([
    { $match: { product: id } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const update = stats
    ? { rating: Math.round(stats.avg * 10) / 10, numRatings: stats.count, ratingsAreDemo: false }
    : { rating: 0, numRatings: 0, ratingsAreDemo: false };
  await Product.updateOne({ _id: id }, { $set: update });
  return { id: String(id), ...update };
}

const serializeReview = (r) => ({
  id: String(r._id),
  rating: r.rating,
  comment: r.comment,
  isVerifiedPurchase: r.isVerifiedPurchase,
  user: { name: r.user?.name || 'Shopera customer' }, // only the name is public
  createdAt: r.createdAt,
});

/** GET /api/reviews/:productId?page=1&limit=10 (public) */
export const getProductReviews = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  assertValidId(productId, 'product id');
  const product = await Product.findById(productId).select('rating numRatings ratingsAreDemo').lean();
  if (!product) throw new ApiError(404, 'Product not found');

  const limit = toInt(req.query.limit, { fallback: 10, min: 1, max: 50 });
  const page = toInt(req.query.page, { fallback: 1, min: 1 });
  const [total, reviews] = await Promise.all([
    Review.countDocuments({ product: productId }),
    Review.find({ product: productId }).populate('user', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);

  res.json({
    success: true,
    summary: { rating: product.rating, numRatings: product.numRatings, ratingsAreDemo: product.ratingsAreDemo },
    total,
    page,
    pages: Math.ceil(total / limit),
    data: reviews.map(serializeReview),
  });
});

/** POST /api/reviews  Body: { productId, rating (1-5), comment } (signed-in customers) */
export const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, comment } = req.body || {};
  assertValidId(productId, 'product id');
  const product = await Product.findOne({ _id: productId, isActive: true }).select('_id').lean();
  if (!product) throw new ApiError(404, 'Product not found');

  if (await Review.exists({ product: productId, user: req.user._id })) {
    throw new ApiError(409, 'You have already reviewed this product');
  }

  // "Verified purchase" only if this customer has a delivered order with the product.
  const isVerifiedPurchase = Boolean(
    await Order.exists({ user: req.user._id, 'items.product': productId, status: 'Delivered' })
  );

  const review = await Review.create({
    product: productId,
    user: req.user._id,
    rating: Number(rating),
    comment: typeof comment === 'string' ? comment : '',
    isVerifiedPurchase,
  });
  await refreshProductRating(product._id);

  await review.populate('user', 'name');
  res.status(201).json({ success: true, data: serializeReview(review.toObject()) });
});
