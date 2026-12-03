// Shared money rules. Keep in sync with client/src/utils/format.js.
export const FREE_DELIVERY_THRESHOLD = 499; // rupees
export const DELIVERY_CHARGE = 40; // rupees
export const MAX_QTY_PER_ITEM = 10;

/**
 * Calculates totals for a list of { price, mrp, quantity } lines.
 * All amounts are whole rupees.
 */
export function calculateTotals(lines) {
  const itemCount = lines.reduce((sum, l) => sum + l.quantity, 0);
  const itemsTotal = lines.reduce((sum, l) => sum + l.mrp * l.quantity, 0); // MRP total
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0); // selling-price total
  const discount = itemsTotal - subtotal;
  const shippingFee = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_CHARGE;
  return { itemCount, itemsTotal, subtotal, discount, shippingFee, total: subtotal + shippingFee };
}
