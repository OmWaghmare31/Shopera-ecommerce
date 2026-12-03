import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SafeImage from '../../components/SafeImage';
import AddressCard from '../../components/account/AddressCard';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { CheckIcon, CloseIcon, ShieldIcon, TruckIcon, BoxIcon, AlertIcon } from '../../components/Icons';
import useFetch from '../../hooks/useFetch';
import { orderService } from '../../services/accountService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import {
  ORDER_STEPS, CANCELLABLE, PAYMENT_LABELS, PAYMENT_STATUS_LABELS,
  formatDate, formatDateTime, formatDeliveryWindow, statusClass,
} from '../../utils/orders';

const REASONS = ['Changed my mind', 'Ordered by mistake', 'Found a better price', 'Delivery is too slow', 'Other'];

function Tracker({ order }) {
  const cancelled = order.status === 'Cancelled';
  const reachedAt = Object.fromEntries((order.statusHistory || []).map((h) => [h.status, h.at]));
  // For a cancelled order, show the progress made before cancellation.
  const lastBefore = cancelled
    ? Math.max(0, ...(order.statusHistory || []).map((h) => ORDER_STEPS.indexOf(h.status)).filter((i) => i >= 0))
    : ORDER_STEPS.indexOf(order.status);

  return (
    <ol className={`tracker ${cancelled ? 'is-cancelled' : ''}`} aria-label="Order progress">
      {ORDER_STEPS.map((step, i) => {
        const done = i <= lastBefore;
        const current = !cancelled && i === lastBefore;
        return (
          <li key={step} className={`${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`} aria-current={current ? 'step' : undefined}>
            <span className="tracker-dot">{done ? <CheckIcon size={14} strokeWidth={3} /> : i + 1}</span>
            <span className="tracker-label">{step}</span>
            {reachedAt[step] && <time>{formatDateTime(reachedAt[step])}</time>}
          </li>
        );
      })}
      {cancelled && (
        <li className="is-cancel-step">
          <span className="tracker-dot"><CloseIcon size={14} strokeWidth={3} /></span>
          <span className="tracker-label">Cancelled</span>
          <time>{formatDateTime(order.cancelledAt)}</time>
        </li>
      )}
    </ol>
  );
}

/** /orders/:id (protected) - details, tracking and cancellation for one of the user's orders. */
export default function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, retry } = useFetch(() => orderService.get(id), [id]);
  const [order, setOrder] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  if (loading) {
    return (
      <div className="container page">
        <div className="skeleton" style={{ height: 30, width: 280, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 120, marginBottom: 16, borderRadius: 14 }} />
        <div className="skeleton" style={{ height: 260, borderRadius: 14 }} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="container page">
        {/not found/i.test(error) ? (
          <EmptyState icon={<BoxIcon />} title="Order not found" message="This order doesn't exist or doesn't belong to your account."
            action={<Link to="/orders" className="btn btn-primary">Back to your orders</Link>} />
        ) : (
          <ErrorState message={error} onRetry={retry} />
        )}
      </div>
    );
  }

  const o = order || data;
  const canCancel = CANCELLABLE.includes(o.status);

  const cancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      setOrder(await orderService.cancel(o._id, reason));
      setCancelOpen(false);
      toast.show('Your order has been cancelled', { type: 'info' });
    } catch (err) {
      setCancelError(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span> <Link to="/orders">Your orders</Link> <span>/</span>
        <span className="crumb-current">{o.orderNumber}</span>
      </nav>

      <div className="listing-head">
        <div>
          <h1 className="page-title">Order <span className="mono">{o.orderNumber}</span></h1>
          <p className="page-sub">Placed on {formatDate(o.createdAt)}</p>
        </div>
        <span className={`status-badge lg ${statusClass(o.status)}`}>{o.status}</span>
      </div>

      <section className="card order-section">
        <div className="section-row">
          <h2>Tracking</h2>
          {o.status !== 'Cancelled' && o.status !== 'Delivered' && (
            <span className="eta"><TruckIcon size={16} /> Estimated delivery: <strong>{formatDeliveryWindow(o.estimatedDelivery)}</strong></span>
          )}
        </div>
        <Tracker order={o} />
        {o.status === 'Cancelled' && (
          <p className="cancel-note">
            Cancelled on {formatDate(o.cancelledAt)}{o.cancelReason ? ` · Reason: ${o.cancelReason}` : ''}.
            {o.paymentStatus === 'refunded' ? ' The demo payment was marked as refunded (no real money was involved).' : ''}
          </p>
        )}

        {canCancel && !cancelOpen && (
          <button className="btn btn-outline cancel-btn" onClick={() => setCancelOpen(true)}>Cancel order</button>
        )}
        {canCancel && cancelOpen && (
          <div className="cancel-panel">
            <h3>Cancel this order?</h3>
            <p>Items go back into stock{o.paymentStatus === 'paid' ? ' and the demo payment is marked refunded' : ''}. This cannot be undone.</p>
            <label className="sort-select">
              <span>Reason</span>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            {cancelError && <p className="field-error"><AlertIcon size={14} /> {cancelError}</p>}
            <div className="form-actions">
              <button className="btn btn-coral" onClick={cancel} disabled={cancelling}>{cancelling ? 'Cancelling…' : 'Yes, cancel order'}</button>
              <button className="btn btn-outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>Keep order</button>
            </div>
          </div>
        )}
      </section>

      <div className="order-detail-grid">
        <section className="card order-section">
          <h2>Items</h2>
          <ul className="checkout-items">
            {o.items.map((i) => (
              <li key={String(i.product)}>
                <SafeImage src={i.image} alt="" />
                <div>
                  <Link to={`/product/${i.product}`} className="cart-name">{i.name}</Link>
                  <span className="unit-note">Qty {i.quantity} × {formatPrice(i.price)}{i.mrp > i.price ? ` (M.R.P. ${formatPrice(i.mrp)})` : ''}</span>
                </div>
                <strong>{formatPrice(i.price * i.quantity)}</strong>
              </li>
            ))}
          </ul>
        </section>

        <div className="order-side">
          <section className="card order-section">
            <h2>Delivery address</h2>
            <AddressCard address={o.shippingAddress} compact />
          </section>

          <section className="card order-section">
            <h2>Payment</h2>
            <dl className="receipt">
              <div><dt>Method</dt><dd>{PAYMENT_LABELS[o.paymentMethod]}</dd></div>
              <div><dt>Status</dt><dd><span className={`pay-status pay-${o.paymentStatus}`}>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</span></dd></div>
              {o.paymentRef?.demoTransactionId && <div><dt>Demo reference</dt><dd className="mono">{o.paymentRef.demoTransactionId}</dd></div>}
            </dl>
            {o.isDemoPayment && <p className="demo-note"><ShieldIcon size={15} /> Simulated payment - no real money was charged.</p>}
          </section>

          <section className="card order-section">
            <h2>Receipt</h2>
            <dl className="receipt">
              <div><dt>Items (M.R.P.)</dt><dd>{formatPrice(o.itemsTotal)}</dd></div>
              <div className="is-saving"><dt>Savings</dt><dd>− {formatPrice(o.discount)}</dd></div>
              <div><dt>Delivery</dt><dd>{o.shippingFee === 0 ? 'FREE' : formatPrice(o.shippingFee)}</dd></div>
              <div className="is-total"><dt>Order total</dt><dd>{formatPrice(o.totalAmount)}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
