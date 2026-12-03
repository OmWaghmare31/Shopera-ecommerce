import mongoose from 'mongoose';
import Order, { ORDER_STATUSES } from '../models/Order.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { serializeProduct, serializeCategory } from '../utils/serializers.js';
import { assertValidId, escapeRegex, toInt } from '../utils/helpers.js';
import { refreshProductRating } from './reviewController.js';

// Every route in routes/adminRoutes.js runs protect + authorize('admin') first.

export const LOW_STOCK_LIMIT = 5;
const FINAL_STATUSES = ['Delivered', 'Cancelled'];
const PROGRESS = ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered'];

const searchRegex = (q) => (q && String(q).trim() ? new RegExp(escapeRegex(String(q).trim().slice(0, 100)), 'i') : null);
const pageParams = (query, fallback = 20) => ({
  limit: toInt(query.limit, { fallback, min: 1, max: 100 }),
  page: toInt(query.page, { fallback: 1, min: 1 }),
});

/* ------------------------------------------------------------------ */
/* GET /api/admin/stats                                                */
/* ------------------------------------------------------------------ */
export const getStats = asyncHandler(async (req, res) => {
  const [revenue, byStatus, totalOrders, customers, admins, products, outOfStock, lowStock, recent, categories, catProducts, catSales] =
    await Promise.all([
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 }, units: { $sum: { $sum: '$items.quantity' } } } },
      ]),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } }]),
      Order.countDocuments(),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'admin' }),
      Product.countDocuments(),
      Product.countDocuments({ stock: 0 }),
      Product.find({ stock: { $lte: LOW_STOCK_LIMIT } })
        .select('name slug brand stock images price isActive category')
        .populate('category', 'name slug')
        .sort({ stock: 1, name: 1 })
        .limit(50)
        .lean(),
      Order.find().sort({ createdAt: -1 }).limit(8).populate('user', 'name email').lean(),
      Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([{ $group: { _id: '$category', products: { $sum: 1 }, stock: { $sum: '$stock' } } }]),
      // Units and revenue per category from non-cancelled orders (order lines keep the price paid).
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'p' } },
        { $unwind: { path: '$p', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: '$p.category',
            units: { $sum: '$items.quantity' },
            sales: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          },
        },
      ]),
    ]);

  const statusCounts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  byStatus.forEach((s) => {
    statusCounts[s._id] = s.count;
  });
  const prodMap = new Map(catProducts.map((c) => [String(c._id), c]));
  const salesMap = new Map(catSales.map((c) => [String(c._id), c]));

  res.json({
    success: true,
    data: {
      totalSales: revenue[0]?.total || 0, // excludes cancelled orders
      paidOrders: revenue[0]?.count || 0,
      unitsSold: revenue[0]?.units || 0,
      totalOrders,
      ordersByStatus: statusCounts,
      totalCustomers: customers,
      totalAdmins: admins,
      totalProducts: products,
      outOfStockCount: outOfStock,
      lowStockLimit: LOW_STOCK_LIMIT,
      lowStockProducts: lowStock.map((p) => ({
        id: String(p._id),
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        stock: p.stock,
        image: p.images?.[0] || '',
        price: p.price,
        isActive: p.isActive,
        categoryName: p.category?.name || '',
      })),
      recentOrders: recent.map((o) => ({
        id: String(o._id),
        orderNumber: o.orderNumber,
        customer: o.user ? { name: o.user.name, email: o.user.email } : { name: 'Deleted user', email: '' },
        totalAmount: o.totalAmount,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        itemCount: o.items.reduce((n, i) => n + i.quantity, 0),
        createdAt: o.createdAt,
      })),
      categorySummary: categories.map((c) => ({
        id: String(c._id),
        name: c.name,
        slug: c.slug,
        isActive: c.isActive,
        products: prodMap.get(String(c._id))?.products || 0,
        stock: prodMap.get(String(c._id))?.stock || 0,
        unitsSold: salesMap.get(String(c._id))?.units || 0,
        sales: salesMap.get(String(c._id))?.sales || 0,
      })),
    },
  });
});

/* ------------------------------------------------------------------ */
/* Products & categories (admin views include inactive items)          */
/* ------------------------------------------------------------------ */

/** GET /api/admin/products?q=&category=&stock=out|low|in&status=active|inactive&sort=&page=&limit= */
export const listProducts = asyncHandler(async (req, res) => {
  const filter = {};
  const term = searchRegex(req.query.q);
  if (term) filter.$or = [{ name: term }, { brand: term }, { slug: term }, { tags: term }];
  if (req.query.category) {
    const cat = await Category.findOne(mongoose.isValidObjectId(req.query.category) ? { _id: req.query.category } : { slug: String(req.query.category) }).select('_id').lean();
    filter.category = cat ? cat._id : null;
  }
  if (req.query.stock === 'out') filter.stock = 0;
  else if (req.query.stock === 'low') filter.stock = { $gte: 1, $lte: LOW_STOCK_LIMIT };
  else if (req.query.stock === 'attention') filter.stock = { $lte: LOW_STOCK_LIMIT };
  else if (req.query.stock === 'in') filter.stock = { $gt: LOW_STOCK_LIMIT };
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;

  const SORTS = { newest: { createdAt: -1 }, name: { name: 1 }, stock: { stock: 1, name: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 } };
  const sort = { ...(SORTS[req.query.sort] || SORTS.newest), _id: 1 };
  const { limit, page } = pageParams(req.query, 25);

  const [total, products] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter).populate('category', 'name slug').sort(sort).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit), data: products.map(serializeProduct) });
});

/** PATCH /api/admin/products/:id/stock  Body: { stock } - quick inventory update */
export const updateStock = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'product id');
  const stock = Number(req.body?.stock);
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) throw new ApiError(400, 'Stock must be a whole number between 0 and 100000');
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: { stock } }, { new: true, runValidators: true })
    .populate('category', 'name slug')
    .lean();
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, data: serializeProduct(product) });
});

/** GET /api/admin/categories - every category (active or not) with product counts */
export const listCategories = asyncHandler(async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({ success: true, data: categories.map((c) => serializeCategory(c, countMap.get(String(c._id)) || 0)) });
});

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

/** GET /api/admin/orders?status=&q=&page=&limit= - q matches order number, customer name or email */
export const listOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (!ORDER_STATUSES.includes(req.query.status)) throw new ApiError(400, 'Unknown order status');
    filter.status = req.query.status;
  }
  const term = searchRegex(req.query.q);
  if (term) {
    const users = await User.find({ $or: [{ name: term }, { email: term }] }).select('_id').limit(200).lean();
    filter.$or = [{ orderNumber: term }, { user: { $in: users.map((u) => u._id) } }, { 'shippingAddress.fullName': term }];
  }
  const { limit, page } = pageParams(req.query, 20);
  const [total, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email').lean(),
  ]);
  res.json({ success: true, total, page, pages: Math.ceil(total / limit), data: orders });
});

/**
 * PUT /api/admin/orders/:id/status  Body: { status, note? }
 * - Moves forward through Placed -> Confirmed -> Shipped -> Out for Delivery -> Delivered.
 * - Cancelled is allowed from any non-final status and restores stock (once).
 * - Delivered + Cash on Delivery marks the payment as paid.
 * Delivered and Cancelled orders cannot be changed.
 */
export const updateOrderStatus = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'order id');
  const next = req.body?.status;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';
  if (!ORDER_STATUSES.includes(next)) throw new ApiError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}`);

  const current = await Order.findById(req.params.id).select('status').lean();
  if (!current) throw new ApiError(404, 'Order not found');
  if (FINAL_STATUSES.includes(current.status)) throw new ApiError(400, `This order is already ${current.status.toLowerCase()} and cannot be changed`);
  if (next === current.status) throw new ApiError(400, `The order is already ${next}`);
  if (next !== 'Cancelled' && PROGRESS.indexOf(next) < PROGRESS.indexOf(current.status)) {
    throw new ApiError(400, `An order cannot move back from ${current.status} to ${next}`);
  }

  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      // Conditional update: only succeeds if nobody changed the status meanwhile.
      order = await Order.findOneAndUpdate({ _id: req.params.id, status: current.status }, { $set: { status: next } }, { session, new: true });
      if (!order) throw new ApiError(409, 'The order was updated by someone else. Please refresh and try again.');

      order.statusHistory.push({ status: next, at: now, note: note || `Updated by admin (${req.user.name})` });
      if (next === 'Cancelled') {
        order.cancelledAt = now;
        order.cancelReason = note || 'Cancelled by Shopera';
        if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
        for (const item of order.items) {
          await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
        }
      }
      if (next === 'Delivered' && order.paymentMethod === 'cod' && order.paymentStatus === 'pending') {
        order.paymentStatus = 'paid';
        order.paidAt = now;
      }
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }

  await order.populate('user', 'name email');
  res.json({ success: true, data: order });
});

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

/** GET /api/admin/users?q=&role=&page=&limit= - no password hashes, with order counts */
export const listUsers = asyncHandler(async (req, res) => {
  const filter = {};
  const term = searchRegex(req.query.q);
  if (term) filter.$or = [{ name: term }, { email: term }];
  if (['customer', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  const { limit, page } = pageParams(req.query, 25);

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter).select('name email phone role isActive createdAt addresses').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  const stats = await Order.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, '$totalAmount', 0] } } } },
  ]);
  const statMap = new Map(stats.map((s) => [String(s._id), s]));

  res.json({
    success: true,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      isActive: u.isActive,
      joinedAt: u.createdAt,
      addressCount: u.addresses?.length || 0,
      orderCount: statMap.get(String(u._id))?.orders || 0,
      totalSpent: statMap.get(String(u._id))?.spent || 0,
      isSelf: String(u._id) === String(req.user._id),
    })),
  });
});

/** PUT /api/admin/users/:id/role  Body: { role: 'customer' | 'admin' } - admins cannot demote themselves */
export const updateUserRole = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'user id');
  const { role } = req.body || {};
  if (!['customer', 'admin'].includes(role)) throw new ApiError(400, "role must be 'customer' or 'admin'");
  if (String(req.params.id) === String(req.user._id) && role !== 'admin') {
    throw new ApiError(400, 'You cannot remove your own admin role');
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { role } }, { new: true }).select('name email role').lean();
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, data: { id: String(user._id), name: user.name, email: user.email, role: user.role } });
});

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

/** GET /api/admin/reviews?q=&rating=&page=&limit= */
export const listReviews = asyncHandler(async (req, res) => {
  const filter = {};
  const rating = toInt(req.query.rating, { fallback: 0, min: 0, max: 5 });
  if (rating) filter.rating = rating;
  const term = searchRegex(req.query.q);
  if (term) {
    const [products, users] = await Promise.all([
      Product.find({ name: term }).select('_id').limit(200).lean(),
      User.find({ $or: [{ name: term }, { email: term }] }).select('_id').limit(200).lean(),
    ]);
    filter.$or = [{ comment: term }, { product: { $in: products.map((p) => p._id) } }, { user: { $in: users.map((u) => u._id) } }];
  }
  const { limit, page } = pageParams(req.query, 20);
  const [total, reviews] = await Promise.all([
    Review.countDocuments(filter),
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('product', 'name slug images')
      .populate('user', 'name email')
      .lean(),
  ]);
  res.json({
    success: true,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: reviews.map((r) => ({
      id: String(r._id),
      rating: r.rating,
      comment: r.comment,
      isVerifiedPurchase: r.isVerifiedPurchase,
      createdAt: r.createdAt,
      product: r.product ? { id: String(r.product._id), name: r.product.name, slug: r.product.slug, image: r.product.images?.[0] || '' } : null,
      user: r.user ? { name: r.user.name, email: r.user.email } : { name: 'Deleted user', email: '' },
    })),
  });
});

/** DELETE /api/admin/reviews/:id - removes a review and recalculates the product rating */
export const deleteReview = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'review id');
  const review = await Review.findByIdAndDelete(req.params.id).lean();
  if (!review) throw new ApiError(404, 'Review not found');
  const product = await refreshProductRating(review.product);
  res.json({ success: true, message: 'Review deleted', product });
});
