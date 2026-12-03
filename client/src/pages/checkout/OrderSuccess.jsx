import { Link, useLocation, useParams } from 'react-router-dom';
import { ErrorState } from '../../components/StatusStates';
import { CheckIcon, TruckIcon, BoxIcon, ShieldIcon } from '../../components/Icons';
import useFetch from '../../hooks/useFetch';
import { orderService } from '../../services/accountService';
import { formatPrice } from '../../utils/format';
import { formatDeliveryWindow, PAYMENT_LABELS, PAYMENT_STATUS_LABELS } from '../../utils/orders';

/** /order-success/:id - confirmation shown right after checkout. */
export default function OrderSuccess() {
  const { id } = useParams();
  const { state } = useLocation();
  const fromState = state?.order?._id === id ? state.order : null;
  const { data, loading, error, retry } = useFetch(() => (fromState ? Promise.resolve(fromState) : orderService.get(id)), [id]);

  if (loading) return <div className="container page"><div className="spinner" aria-label="Loading order" /></div>;
  if (error) return <div className="container page"><ErrorState message={error} onRetry={retry} /></div>;

  const order = data;
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="container page">
      <section className="card success-card">
        <span className="success-icon"><CheckIcon size={34} strokeWidth={2.5} /></span>
        <h1>Order placed successfully!</h1>
        <p className="success-sub">Thank you, {order.shippingAddress.fullName.split(' ')[0]}. Your order has been confirmed.</p>

        <dl className="success-facts">
          <div>
            <dt>Order ID</dt>
            <dd className="mono">{order.orderNumber}</dd>
          </div>
          <div>
            <dt>Estimated delivery</dt>
            <dd><TruckIcon size={16} /> {formatDeliveryWindow(order.estimatedDelivery)}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd>{formatPrice(order.totalAmount)} · {itemCount} item{itemCount === 1 ? '' : 's'}</dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>{PAYMENT_LABELS[order.paymentMethod]} · {PAYMENT_STATUS_LABELS[order.paymentStatus]}</dd>
          </div>
        </dl>

        {order.isDemoPayment && (
          <p className="demo-note">
            <ShieldIcon size={16} /> Demo payment reference <span className="mono">{order.paymentRef?.demoTransactionId}</span> - simulated, no real money was charged.
          </p>
        )}

        <div className="state-actions">
          <Link to={`/orders/${order._id}`} className="btn btn-primary"><BoxIcon size={18} /> View &amp; track order</Link>
          <Link to="/products" className="btn btn-outline">Continue shopping</Link>
        </div>
      </section>
    </div>
  );
}
