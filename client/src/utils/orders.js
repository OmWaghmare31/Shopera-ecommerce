/** Shared order helpers: tracking steps, labels and dates. */
export const ORDER_STEPS = ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered'];
export const CANCELLABLE = ['Placed', 'Confirmed'];

export const PAYMENT_LABELS = {
  demo_upi: 'Demo UPI (simulated)',
  demo_card: 'Demo Card (simulated)',
  demo: 'Demo payment (simulated)',
  cod: 'Cash on Delivery',
  razorpay: 'Razorpay',
};

export const PAYMENT_STATUS_LABELS = {
  paid: 'Paid (demo - no real money)',
  pending: 'Pay on delivery',
  refunded: 'Refunded (demo)',
  failed: 'Failed',
};

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const formatDate = (d) => (d ? dateFmt.format(new Date(d)) : '');
export const formatDateTime = (d) => (d ? timeFmt.format(new Date(d)) : '');
export const formatDeliveryWindow = (est) =>
  est?.from && est?.to ? `${dayFmt.format(new Date(est.from))} – ${dayFmt.format(new Date(est.to))}` : '';

export const statusClass = (status) => `status-${String(status).toLowerCase().replace(/\s+/g, '-')}`;
