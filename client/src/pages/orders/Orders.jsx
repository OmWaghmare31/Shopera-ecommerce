import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from '../../components/SafeImage';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { BoxIcon, ChevronRight } from '../../components/Icons';
import useFetch from '../../hooks/useFetch';
import { orderService } from '../../services/accountService';
import { formatPrice } from '../../utils/format';
import { formatDate, PAYMENT_LABELS, PAYMENT_STATUS_LABELS, statusClass } from '../../utils/orders';

const PAGE_SIZE = 10;

/** /orders (protected) - the signed-in customer's own orders, newest first. */
export default function Orders() {
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useFetch(() => orderService.list({ page, limit: PAGE_SIZE }), [page]);

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span> <Link to="/profile">Your account</Link> <span>/</span>
        <span className="crumb-current">Your orders</span>
      </nav>
      <h1 className="page-title">Your orders</h1>
      <p className="page-sub">{data ? `${data.total} order${data.total === 1 ? '' : 's'}` : 'Loading…'}</p>

      {loading && (
        <div className="order-list">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 150, borderRadius: 14 }} />)}
        </div>
      )}
      {error && <ErrorState message={error} onRetry={retry} />}
      {data && data.total === 0 && (
        <EmptyState
          icon={<BoxIcon />}
          title="No orders yet"
          message="When you place an order, you'll be able to track it here."
          action={<Link to="/products" className="btn btn-primary">Start shopping</Link>}
        />
      )}

      {data && data.total > 0 && (
        <div className="order-list">
          {data.data.map((o) => (
            <article key={o._id} className="card order-card">
              <header className="order-card-head">
                <div><span>Order placed</span><strong>{formatDate(o.createdAt)}</strong></div>
                <div><span>Total</span><strong>{formatPrice(o.totalAmount)}</strong></div>
                <div><span>Payment</span><strong>{PAYMENT_LABELS[o.paymentMethod]}</strong><small>{PAYMENT_STATUS_LABELS[o.paymentStatus]}</small></div>
                <div className="order-id"><span>Order ID</span><strong className="mono">{o.orderNumber}</strong></div>
              </header>
              <div className="order-card-body">
                <span className={`status-badge ${statusClass(o.status)}`}>{o.status}</span>
                <div className="order-thumbs">
                  {o.items.slice(0, 4).map((i) => (
                    <SafeImage key={String(i.product)} src={i.image} alt={i.name} title={i.name} />
                  ))}
                  {o.items.length > 4 && <span className="more-thumbs">+{o.items.length - 4}</span>}
                </div>
                <p className="order-names">
                  {o.items.map((i) => i.name).slice(0, 2).join(', ')}
                  {o.items.length > 2 ? ` and ${o.items.length - 2} more` : ''}
                </p>
                <Link to={`/orders/${o._id}`} className="btn btn-outline btn-sm">
                  View details <ChevronRight size={16} />
                </Link>
              </div>
            </article>
          ))}
          {data.pages > 1 && (
            <div className="reviews-pager">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Newer</button>
              <span>Page {data.page} of {data.pages}</span>
              <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Older</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
