import mongoose from 'mongoose';
import crypto from 'crypto';
import Order, { CANCELLABLE_STATUSES } from '../models/Order.js';
import User from '../models/User.js';
import env from '../config/env.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import { assertValidId, isValidId, pick, toInt } from '../utils/helpers.js';
import { calculateTotals, MAX_QTY_PER_ITEM } from '../utils/pricing.js';

/**
 * Payment methods. This is a portfolio store: demo_upi and demo_card SIMULATE a successful
 * payment (no money moves, no card/UPI details are collected or stored). Razorpay test mode
 * would only be offered if RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured, and it
 * is not implemented yet, so it is never accepted here.
 */
const DEMO_METHODS = ['demo_upi', 'demo_card', 'demo']; // 'demo' = older generic demo option
const ENABLED_PAYMENT_METHODS = ['cod', ...DEMO_METHODS];
const PAYMENT_OPTIONS = [
  { id: 'demo_upi', label: 'Demo UPI', description: 'Simulated UPI payment - no real money is charged' },
  { id: 'demo_card', label: 'Demo Card', description: 'Simulated card payment - no card details are collected' },
  { id: 'cod', label: 'Cash on Delivery', description: 'Pay when your order arrives (demo - nothing is delivered)' },
];
const ADDRESS_FIELDS = ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'];
const DELIVERY_DAYS = { from: 3, to: 6 };

const addDays = (date, days) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

/** GET /api/orders/payment-options - what checkout may offer (never exposes key values). */
export const getPaymentOptions = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      demoMode: true,
      razorpayConfigured: env.razorpayConfigured,
      methods: PAYMENT_OPTIONS,
      notice: 'Demo store: payments are simulated and no real financial transaction takes place.',
    },
  });
});

/**
 * Resolves the delivery address: either { addressId } of one of the customer's own saved
 * addresses, or a full shippingAddress object (validated by the Order schema).
 */
async function resolveShippingAddress(req) {
  const { addressId } = req.body || {};
  if (addressId) {
    assertValidId(addressId, 'address id');
    const user = await User.findById(req.user._id).select('addresses').lean();
    const saved = user?.addresses?.find((a) => String(a._id) === String(addressId));
    if (!saved) throw new ApiError(404, 'Address not found');
    return pick(saved, ADDRESS_FIELDS);
  }
  return pick(req.body?.shippingAddress || {}, ADDRESS_FIELDS);
}

/**
 * Works out which products the customer is buying.
 * - If the body has `items: [{ productId, quantity }]`, those are used (e.g. "Buy now").
 * - Otherwise the customer's saved cart is used.
 * Duplicate products are merged. Only ids and quantities come from the client.
 */
async function getRequestedItems(req) {
  let raw;
  let fromCart = false;

  if (Array.isArray(req.body?.items) && req.body.items.length > 0) {
    raw = req.body.items.map((i) => ({ productId: i?.productId, quantity: Number(i?.quantity) }));
  } else {
    const cart = await Cart.findOne({ user: req.user._id }).lean();
    raw = (cart?.items || []).map((i) => ({ productId: String(i.product), quantity: i.quantity }));
    fromCart = true;
  }
  if (raw.length === 0) throw new ApiError(400, 'Your cart is empty');
  if (raw.length > 50) throw new ApiError(400, 'Too many items in one order');

  const merged = new Map();
  for (const { productId, quantity } of raw) {
    if (!isValidId(productId)) throw new ApiError(400, 'Invalid product id in order');
    if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError(400, 'Each quantity must be a whole number of at least 1');
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  for (const qty of merged.values()) {
    if (qty > MAX_QTY_PER_ITEM) throw new ApiError(400, `You can order at most ${MAX_QTY_PER_ITEM} of one item`);
  }
  return { items: [...merged].map(([productId, quantity]) => ({ productId, quantity })), fromCart };
}

/**
 * POST /api/orders
 * Body: { addressId | shippingAddress, paymentMethod: 'demo_upi' | 'demo_card' | 'cod', items?: [{ productId, quantity }] }
 * Any price, discount or total fields sent by the browser are ignored.
 *
 * Everything runs inside a MongoDB transaction: stock is reduced, the order is
 * saved and the cart is emptied together - or nothing happens at all.
 * Prices always come from the database, never from the browser.
 */
export const createOrder = asyncHandler(async (req, res) => {
  const { paymentMethod } = req.body || {};
  if (!ENABLED_PAYMENT_METHODS.includes(paymentMethod)) {
    throw new ApiError(400, `paymentMethod must be one of: ${ENABLED_PAYMENT_METHODS.join(', ')}`);
  }
  const shippingAddress = await resolveShippingAddress(req);
  const isDemoPayment = DEMO_METHODS.includes(paymentMethod);
  const now = new Date();
  const { items: requested, fromCart } = await getRequestedItems(req);

  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const lines = [];
      for (const { productId, quantity } of requested) {
        // Atomically reduce stock only if enough is left (prevents overselling).
        const product = await Product.findOneAndUpdate(
          { _id: productId, isActive: true, stock: { $gte: quantity } },
          { $inc: { stock: -quantity } },
          { session, new: true }
        ).lean();

        if (!product) {
          const current = await Product.findById(productId).select('name stock isActive').session(session).lean();
          if (!current || !current.isActive) throw new ApiError(404, 'A product in your order is no longer available');
          throw new ApiError(409, `Only ${current.stock} left of ${current.name}`);
        }
        lines.push({ product: product._id, name: product.name, image: product.images?.[0] || '', price: product.price, mrp: product.mrp, quantity });
      }

      const totals = calculateTotals(lines);
      [order] = await Order.create(
        [
          {
            user: req.user._id,
            items: lines,
            shippingAddress,
            itemsTotal: totals.itemsTotal,
            discount: totals.discount,
            shippingFee: totals.shippingFee,
            totalAmount: totals.total,
            paymentMethod,
            // Demo payments are marked paid immediately (simulated); COD is paid on delivery.
            isDemoPayment,
            paymentStatus: isDemoPayment ? 'paid' : 'pending',
            paidAt: isDemoPayment ? now : undefined,
            paymentRef: isDemoPayment
              ? { demoTransactionId: `DEMO-${paymentMethod === 'demo_card' ? 'CARD' : 'UPI'}-${crypto.randomBytes(4).toString('hex').toUpperCase()}` }
              : undefined,
            estimatedDelivery: { from: addDays(now, DELIVERY_DAYS.from), to: addDays(now, DELIVERY_DAYS.to) },
            statusHistory: [{ status: 'Placed', note: isDemoPayment ? 'Order placed - demo payment simulated' : 'Order placed - cash on delivery' }],
          },
        ],
        { session }
      );

      if (fromCart) await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } }, { session });
    });
  } finally {
    await session.endSession();
  }

  res.status(201).json({ success: true, data: order });
});

/**
 * GET /api/orders?page=1&limit=10
 * Customers see their own orders. Admins can add ?scope=all to see every order.
 */
export const getOrders = asyncHandler(async (req, res) => {
  const all = req.user.role === 'admin' && req.query.scope === 'all';
  const filter = all ? {} : { user: req.user._id };
  const limit = toInt(req.query.limit, { fallback: 10, min: 1, max: 50 });
  const page = toInt(req.query.page, { fallback: 1, min: 1 });

  let query = Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit);
  if (all) query = query.populate('user', 'name email'); // admins see who placed each order

  const [total, orders] = await Promise.all([Order.countDocuments(filter), query.lean()]);

  res.json({ success: true, count: orders.length, total, page, pages: Math.ceil(total / limit), data: orders });
});

/** GET /api/orders/:id - the owner or an admin. Others get 404 (so ids cannot be probed). */
export const getOrder = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'order id');
  const order = await Order.findById(req.params.id).populate('user', 'name email').lean();

  const isOwner = order && order.user && String(order.user._id) === String(req.user._id);
  if (!order || (!isOwner && req.user.role !== 'admin')) throw new ApiError(404, 'Order not found');

  res.json({ success: true, data: order });
});

/**
 * PUT /api/orders/:id/cancel  Body: { reason? }
 * Only the customer who placed the order, and only while it is Placed or Confirmed.
 * In one transaction: the status changes to Cancelled and every item's stock is restored.
 */
export const cancelOrder = asyncHandler(async (req, res) => {
  assertValidId(req.params.id, 'order id');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : '';

  const existing = await Order.findById(req.params.id).select('user status').lean();
  if (!existing || String(existing.user) !== String(req.user._id)) throw new ApiError(404, 'Order not found');
  if (!CANCELLABLE_STATUSES.includes(existing.status)) {
    throw new ApiError(400, `This order is ${existing.status.toLowerCase()} and can no longer be cancelled`);
  }

  const session = await mongoose.startSession();
  let order;
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      // The status condition makes this safe against double-cancel races.
      order = await Order.findOneAndUpdate(
        { _id: req.params.id, user: req.user._id, status: { $in: CANCELLABLE_STATUSES } },
        { $set: { status: 'Cancelled', cancelledAt: now, cancelReason: reason || 'Cancelled by customer' } },
        { session, new: true }
      );
      if (!order) throw new ApiError(400, 'This order can no longer be cancelled');

      if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded'; // demo refund (nothing was charged)
      order.statusHistory.push({ status: 'Cancelled', at: now, note: reason || 'Cancelled by customer' });
      await order.save({ session });

      for (const item of order.items) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
      }
    });
  } finally {
    await session.endSession();
  }

  res.json({ success: true, data: order });
});
