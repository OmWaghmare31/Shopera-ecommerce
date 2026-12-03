const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat('en-IN');

/** 7499 -> "₹7,499" */
export const formatPrice = (amount) => inr.format(amount || 0);

/** 12840 -> "12,840" */
export const formatCount = (n) => compact.format(n || 0);

/** Free delivery above this cart value (used by cart now, checkout in Phase 5). */
export const FREE_DELIVERY_THRESHOLD = 499;
export const DELIVERY_CHARGE = 40;

/** Same per-item cap the server enforces (server/utils/pricing.js). */
export const MAX_QTY_PER_ITEM = 10;

/** Stock label used on cards and the product page. */
export const LOW_STOCK_THRESHOLD = 10;
export function stockStatus(stock) {
  if (!stock || stock <= 0) return { key: 'out', label: 'Out of Stock' };
  if (stock <= LOW_STOCK_THRESHOLD) return { key: 'low', label: 'Low Stock', detail: `Only ${stock} left` };
  return { key: 'in', label: 'In Stock' };
}
