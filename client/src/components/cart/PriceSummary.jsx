import { formatPrice, FREE_DELIVERY_THRESHOLD } from '../../utils/format';

/** Price breakdown shared by the cart and checkout. */
export default function PriceSummary({ totals, title = 'Price details', children }) {
  const remaining = FREE_DELIVERY_THRESHOLD - totals.subtotal;
  return (
    <div className="price-summary">
      <h2>{title}</h2>
      {totals.subtotal > 0 && remaining > 0 && (
        <p className="free-hint">
          Add <strong>{formatPrice(remaining)}</strong> more for FREE delivery
        </p>
      )}
      <dl>
        <div>
          <dt>Subtotal (M.R.P., {totals.itemCount} item{totals.itemCount === 1 ? '' : 's'})</dt>
          <dd>{formatPrice(totals.mrpTotal)}</dd>
        </div>
        <div className="is-saving">
          <dt>Savings</dt>
          <dd>− {formatPrice(totals.discount)}</dd>
        </div>
        <div>
          <dt>Delivery</dt>
          <dd>{totals.delivery === 0 ? <span className="free-text">FREE</span> : formatPrice(totals.delivery)}</dd>
        </div>
        <div className="is-total">
          <dt>Total</dt>
          <dd>{formatPrice(totals.total)}</dd>
        </div>
      </dl>
      {totals.discount > 0 && <p className="saving-note">You save {formatPrice(totals.discount)} on this order</p>}
      <p className="price-note">Free delivery on orders of {formatPrice(FREE_DELIVERY_THRESHOLD)} or more.</p>
      {children}
    </div>
  );
}
