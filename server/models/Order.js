import mongoose from 'mongoose';
import crypto from 'crypto';

export const ORDER_STATUSES = ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];
/** Statuses in which the customer may still cancel. */
export const CANCELLABLE_STATUSES = ['Placed', 'Confirmed'];
// demo_upi / demo_card are SIMULATED payments (no money moves). 'demo' is kept for older orders.
export const PAYMENT_METHODS = ['cod', 'demo_upi', 'demo_card', 'demo', 'razorpay'];
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

/**
 * Order items are a SNAPSHOT of the product at purchase time (name, image,
 * price). If the product's price changes or it is deleted later, past orders
 * still show what the customer actually paid.
 */
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: [true, 'Full name is required'], trim: true, maxlength: 80 },
    phone: { type: String, required: [true, 'Phone is required'], match: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'] },
    line1: { type: String, required: [true, 'Address is required'], trim: true, maxlength: 150 },
    line2: { type: String, trim: true, maxlength: 150, default: '' },
    city: { type: String, required: [true, 'City is required'], trim: true, maxlength: 60 },
    state: { type: String, required: [true, 'State is required'], trim: true, maxlength: 60 },
    pincode: { type: String, required: [true, 'PIN code is required'], match: [/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'] },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true }, // human-friendly, e.g. SHP-261203-4F9A2C
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (arr) => arr.length > 0, message: 'An order needs at least one item' },
    },
    shippingAddress: { type: shippingAddressSchema, required: true },

    // Amounts in rupees, calculated on the server (never trusted from the browser).
    itemsTotal: { type: Number, required: true, min: 0 }, // sum of MRP x qty
    discount: { type: Number, required: true, min: 0 }, // MRP total - selling total
    shippingFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },

    // Payment details. Card numbers / CVVs are NEVER stored.
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    paymentRef: {
      razorpayOrderId: String,
      razorpayPaymentId: String,
      demoTransactionId: String, // e.g. DEMO-UPI-8F2A91C4 - a simulated reference, not a real transaction
    },
    isDemoPayment: { type: Boolean, default: false },
    paidAt: Date,
    estimatedDelivery: { from: Date, to: Date },

    status: { type: String, enum: ORDER_STATUSES, default: 'Placed' },
    statusHistory: [
      {
        status: { type: String, enum: ORDER_STATUSES },
        at: { type: Date, default: Date.now },
        note: String,
        _id: false,
      },
    ],
    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true } // createdAt = order date
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

// Give every new order a unique, readable number and its first status entry.
orderSchema.pre('validate', function setDefaults() {
  if (this.isNew && !this.orderNumber) {
    const d = new Date();
    const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    this.orderNumber = `SHP-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }
  if (this.isNew && this.statusHistory.length === 0) {
    this.statusHistory.push({ status: this.status, note: 'Order placed' });
  }
});

export default mongoose.model('Order', orderSchema);
