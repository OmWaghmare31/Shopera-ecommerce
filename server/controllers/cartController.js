import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeProduct } from '../utils/serializers.js';
import { assertValidId, toInt } from '../utils/helpers.js';
import { calculateTotals, MAX_QTY_PER_ITEM } from '../utils/pricing.js';

const CARD_FIELDS = '-description -specifications -highlights -__v';

/**
 * Builds the cart response with CURRENT prices and stock.
 * Items whose product was deleted or hidden are dropped automatically.
 */
async function buildCartResponse(userId) {
  const cart = await Cart.findOne({ user: userId })
    .populate({ path: 'items.product', select: CARD_FIELDS, populate: { path: 'category', select: 'name slug' } })
    .lean();

  const items = (cart?.items || [])
    .filter((i) => i.product && i.product.isActive)
    .map((i) => ({
      product: serializeProduct(i.product),
      quantity: i.quantity,
      lineTotal: i.product.price * i.quantity,
      // false when stock dropped below the quantity in the cart
      available: i.product.stock >= i.quantity,
    }));

  const totals = calculateTotals(items.map((i) => ({ price: i.product.price, mrp: i.product.mrp, quantity: i.quantity })));
  return { items, ...totals };
}

/** Loads an active product or throws 404. */
async function getActiveProduct(productId) {
  assertValidId(productId, 'product id');
  const product = await Product.findOne({ _id: productId, isActive: true }).select('name stock').lean();
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
}

/** Highest quantity allowed for one product. */
const maxAllowed = (product) => Math.min(product.stock, MAX_QTY_PER_ITEM);

/** GET /api/cart */
export const getCart = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildCartResponse(req.user._id) });
});

/** POST /api/cart  Body: { productId, quantity = 1 } - adds to any quantity already in the cart */
export const addToCart = asyncHandler(async (req, res) => {
  const { productId } = req.body || {};
  const quantity = toInt(req.body?.quantity, { fallback: 1, min: 1, max: MAX_QTY_PER_ITEM });
  const product = await getActiveProduct(productId);
  if (product.stock === 0) throw new ApiError(400, `${product.name} is out of stock`);

  const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
  const existing = cart.items.find((i) => String(i.product) === String(productId));
  const newQty = (existing?.quantity || 0) + quantity;

  if (newQty > maxAllowed(product)) {
    throw new ApiError(400, `You can add at most ${maxAllowed(product)} of ${product.name}`);
  }
  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: productId, quantity });

  await cart.save();
  res.status(201).json({ success: true, data: await buildCartResponse(req.user._id) });
});

/** PUT /api/cart/:productId  Body: { quantity } - sets the quantity */
export const updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError(400, 'Quantity must be a whole number of at least 1');

  const product = await getActiveProduct(productId);
  if (quantity > maxAllowed(product)) {
    throw new ApiError(400, `You can add at most ${maxAllowed(product)} of ${product.name}`);
  }

  const result = await Cart.updateOne(
    { user: req.user._id, 'items.product': productId },
    { $set: { 'items.$.quantity': quantity } }
  );
  if (result.matchedCount === 0) throw new ApiError(404, 'This product is not in your cart');

  res.json({ success: true, data: await buildCartResponse(req.user._id) });
});

/** DELETE /api/cart/:productId */
export const removeCartItem = asyncHandler(async (req, res) => {
  assertValidId(req.params.productId, 'product id');
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: req.params.productId } } });
  res.json({ success: true, data: await buildCartResponse(req.user._id) });
});

/** DELETE /api/cart - empties the signed-in user's own cart */
export const clearCart = asyncHandler(async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json({ success: true, data: await buildCartResponse(req.user._id) });
});
