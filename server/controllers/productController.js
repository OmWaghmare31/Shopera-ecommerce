import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Cart from '../models/Cart.js';
import Wishlist from '../models/Wishlist.js';
import Review from '../models/Review.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeProduct } from '../utils/serializers.js';
import { escapeRegex, isValidId, pick, slugify, toInt, toNumber, sanitizeProductInput } from '../utils/helpers.js';

// Fields shown on product cards (listing pages skip the long description).
const CARD_FIELDS = '-description -specifications -highlights -__v';
const CATEGORY_FIELDS = 'name slug';

const SORTS = {
  featured: { isFeatured: -1, isBestSeller: -1, numRatings: -1 },
  newest: { createdAt: -1 },
  popular: { numRatings: -1 },
  rating: { rating: -1, numRatings: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name: { name: 1 },
};

// Fields an admin may set when creating/updating a product.
const EDITABLE_FIELDS = [
  'name', 'slug', 'brand', 'category', 'price', 'mrp', 'stock', 'images', 'shortDescription',
  'description', 'highlights', 'specifications', 'tags', 'isFeatured', 'isBestSeller', 'isDeal', 'isActive',
];

/** Accepts a category id or slug and returns the category _id (or throws 400). */
async function resolveCategoryId(value) {
  const query = isValidId(value) ? { _id: value } : { slug: String(value).toLowerCase() };
  const category = await Category.findOne(query).select('_id').lean();
  if (!category) throw new ApiError(400, 'Category not found');
  return category._id;
}

/** Finds a product by MongoDB id or by slug. */
const findByIdOrSlug = (idOrSlug, extra = {}) =>
  Product.findOne({ ...(isValidId(idOrSlug) ? { _id: idOrSlug } : { slug: String(idOrSlug).toLowerCase() }), ...extra });

/**
 * GET /api/products
 * Query: q, category (slug or id), minPrice, maxPrice, rating (min stars),
 *        deals, bestsellers, featured, inStock (true), sort, page, limit
 */
export const getProducts = asyncHandler(async (req, res) => {
  const { q, category, deals, bestsellers, featured, inStock } = req.query;
  const filter = { isActive: true };

  if (q && String(q).trim()) {
    const term = new RegExp(escapeRegex(String(q).trim().slice(0, 100)), 'i');
    // Also match products whose category name matches (e.g. "furniture").
    const matchingCats = await Category.find({ name: term }).select('_id').lean();
    filter.$or = [{ name: term }, { brand: term }, { tags: term }, { shortDescription: term }];
    if (matchingCats.length) filter.$or.push({ category: { $in: matchingCats.map((c) => c._id) } });
  }
  if (category) {
    const cat = await Category.findOne(isValidId(category) ? { _id: category } : { slug: String(category).toLowerCase() })
      .select('_id')
      .lean();
    if (!cat) return res.json({ success: true, count: 0, total: 0, page: 1, pages: 0, data: [] });
    filter.category = cat._id;
  }

  const minPrice = toNumber(req.query.minPrice);
  const maxPrice = toNumber(req.query.maxPrice);
  if (minPrice !== undefined || maxPrice !== undefined) {
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new ApiError(400, 'minPrice cannot be greater than maxPrice');
    }
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  const minRating = toNumber(req.query.rating);
  if (minRating !== undefined) filter.rating = { $gte: Math.min(minRating, 5) };
  if (deals === 'true') filter.isDeal = true;
  if (bestsellers === 'true') filter.isBestSeller = true;
  if (featured === 'true') filter.isFeatured = true;
  if (inStock === 'true') filter.stock = { $gt: 0 };

  const sort = { ...(SORTS[req.query.sort] || SORTS.newest), _id: 1 }; // _id makes paging stable
  const limit = toInt(req.query.limit, { fallback: 24, min: 1, max: 100 });
  const page = toInt(req.query.page, { fallback: 1, min: 1 });

  const [total, products] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter).select(CARD_FIELDS).populate('category', CATEGORY_FIELDS).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
  ]);

  res.json({
    success: true,
    count: products.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: products.map(serializeProduct),
  });
});

/** GET /api/products/:id  (id or slug) - product details + related products */
export const getProduct = asyncHandler(async (req, res) => {
  const product = await findByIdOrSlug(req.params.id, { isActive: true }).populate('category', CATEGORY_FIELDS).lean();
  if (!product) throw new ApiError(404, 'Product not found');

  const related = await Product.find({ category: product.category._id, _id: { $ne: product._id }, isActive: true })
    .select(CARD_FIELDS)
    .populate('category', CATEGORY_FIELDS)
    .sort({ numRatings: -1 })
    .limit(8)
    .lean();

  res.json({ success: true, data: serializeProduct(product), related: related.map(serializeProduct) });
});

/** POST /api/products (admin) */
export const createProduct = asyncHandler(async (req, res) => {
  const data = sanitizeProductInput(pick(req.body, EDITABLE_FIELDS), { isCreate: true });
  if (!data.category) throw new ApiError(400, 'Category is required');
  data.category = await resolveCategoryId(data.category);
  data.slug = slugify(data.slug || data.name);
  if (!data.slug) throw new ApiError(400, 'Product name is required');

  const product = await Product.create(data);
  await product.populate('category', CATEGORY_FIELDS);
  res.status(201).json({ success: true, data: serializeProduct(product.toObject()) });
});

/** PUT /api/products/:id (admin) */
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await findByIdOrSlug(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  const data = sanitizeProductInput(pick(req.body, EDITABLE_FIELDS));
  if (data.category) data.category = await resolveCategoryId(data.category);
  if (data.slug !== undefined) data.slug = slugify(data.slug);

  product.set(data);
  await product.save(); // .save() runs every schema validator (e.g. MRP >= price)
  await product.populate('category', CATEGORY_FIELDS);
  res.json({ success: true, data: serializeProduct(product.toObject()) });
});

/**
 * DELETE /api/products/:id (admin)
 * Removes the product, its reviews, and any cart/wishlist references.
 * Past orders are unaffected because they store a snapshot of each item.
 */
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findByIdOrSlug(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  await Promise.all([
    Review.deleteMany({ product: product._id }),
    Cart.updateMany({}, { $pull: { items: { product: product._id } } }),
    Wishlist.updateMany({}, { $pull: { products: product._id } }),
  ]);
  await product.deleteOne();
  res.json({ success: true, message: 'Product deleted' });
});

/** GET /api/home - all homepage product rails in one request */
export const getHomeSections = asyncHandler(async (req, res) => {
  const rail = (filter, sort, limit = 10) =>
    Product.find({ isActive: true, ...filter })
      .select(CARD_FIELDS)
      .populate('category', CATEGORY_FIELDS)
      .sort({ ...sort, _id: 1 })
      .limit(limit)
      .lean()
      .then((list) => list.map(serializeProduct));

  // Special offers: the biggest discounts (MRP vs price), computed in the database.
  const offers = Product.aggregate([
    { $match: { isActive: true, stock: { $gt: 0 }, $expr: { $gt: ['$mrp', '$price'] } } },
    { $addFields: { _discount: { $divide: [{ $subtract: ['$mrp', '$price'] }, '$mrp'] } } },
    { $sort: { _discount: -1, _id: 1 } },
    { $limit: 10 },
    { $project: { _id: 1 } },
  ]).then(async (rows) => {
    const ids = rows.map((r) => String(r._id));
    const list = await Product.find({ _id: { $in: ids } }).select(CARD_FIELDS).populate('category', CATEGORY_FIELDS).lean();
    return list.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id))).map(serializeProduct);
  });

  const [deals, trending, bestSellers, newArrivals, recommended, featured, specialOffers] = await Promise.all([
    rail({ isDeal: true }, { numRatings: -1 }),
    rail({}, { numRatings: -1 }),
    rail({ isBestSeller: true }, { rating: -1 }),
    rail({}, { createdAt: -1 }),
    rail({}, { rating: -1, numRatings: -1 }),
    rail({ isFeatured: true }, { rating: -1 }),
    offers,
  ]);

  res.json({ success: true, data: { featured, deals, trending, bestSellers, newArrivals, recommended, specialOffers } });
});
