import Wishlist from '../models/Wishlist.js';
import Product from '../models/Product.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeProduct } from '../utils/serializers.js';
import { assertValidId } from '../utils/helpers.js';

const CARD_FIELDS = '-description -specifications -highlights -__v';

async function buildWishlistResponse(userId) {
  const wishlist = await Wishlist.findOne({ user: userId })
    .populate({ path: 'products', select: CARD_FIELDS, populate: { path: 'category', select: 'name slug' } })
    .lean();
  const products = (wishlist?.products || []).filter((p) => p && p.isActive).map(serializeProduct);
  return { count: products.length, products };
}

/** GET /api/wishlist */
export const getWishlist = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildWishlistResponse(req.user._id) });
});

/** POST /api/wishlist  Body: { productId } - adding twice has no effect ($addToSet) */
export const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body || {};
  assertValidId(productId, 'product id');
  if (!(await Product.exists({ _id: productId, isActive: true }))) throw new ApiError(404, 'Product not found');

  await Wishlist.updateOne({ user: req.user._id }, { $addToSet: { products: productId } }, { upsert: true });
  res.status(201).json({ success: true, data: await buildWishlistResponse(req.user._id) });
});

/** DELETE /api/wishlist/:productId */
export const removeFromWishlist = asyncHandler(async (req, res) => {
  assertValidId(req.params.productId, 'product id');
  await Wishlist.updateOne({ user: req.user._id }, { $pull: { products: req.params.productId } });
  res.json({ success: true, data: await buildWishlistResponse(req.user._id) });
});
