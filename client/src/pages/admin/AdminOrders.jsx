import { useCallback, useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import { ORDER_STEPS, PAYMENT_LABELS, formatDateTime, formatDeliveryWindow, statusClass } from '../../utils/orders';
import SafeImage from '../../components/SafeImage';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { PageHead, SearchInput, Pager, TableSkeleton, Modal } from '../../components/admin/AdminUI';
import { EyeIcon, OrdersIcon } from '../../components/Icons';

const FILTERS = ['', ...ORDER_STEPS, 'Cancelled'];
const FINAL = ['Delivered', 'Cancelled'];

/** Statuses an admin may move an order to (forward only; cancel until delivered). */
export function nextStatuses(status) {
  if (FINAL.includes(status)) return [];
  return [...ORDER_STEPS.slice(ORDER_STEPS.indexOf(status) + 1), 'Cancelled'];
}

const PAYMENT_STATUS = { paid: 'Paid', pending: 'Pending', refunded: 'Refunded', failed: 'Failed' };

function OrderModal({ order, onClose, onUpdated }) {
  const toast = useToast();
  const options = nextStatuses(order.status);
  const [status, setStatus] = useState(options[0] || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const a = order.shippingAddress || {};

  const apply = async (target) => {
    if (!target) return;
    if (target === 'Cancelled' && !window.confirm(`Cancel order ${order.orderNumber}? Stock will be restored and this cannot be undone.`)) return;
    setBusy(true);
    try {
      const updated = await adminService.updateOrderStatus(order._id, target, note.trim() || undefined);
      toast.show(`Order ${updated.orderNumber} is now ${updated.status}`);
      setNote('');
      const remaining = nextStatuses(updated.status);
      setStatus(remaining[0] || '');
      onUpdated(updated);
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal wide title={`Order ${order.orderNumber}`} onClose={onClose} busy={busy}>
      <div className="order-modal">
        <div className="order-meta">
          <span className={`status-badge lg ${statusClass(order.status)}`}>{order.status}</span>
          <span>Placed {formatDateTime(order.createdAt)}</span>
          {order.estimatedDelivery && order.status !== 'Cancelled' && <span>Est. delivery {formatDeliveryWindow(order.estimatedDelivery)}</span>}
        </div>

        <section className="status-control card">
          <h3>Update status</h3>
          {options.length === 0 ? (
            <p className="muted">This order is {order.status.toLowerCase()} – its status can no longer change.</p>
          ) : (
            <>
              <div className="quick-steps">
                {options.filter((s) => s !== 'Cancelled').map((s) => (
                  <button key={s} className="btn btn-outline btn-sm" disabled={busy} onClick={() => apply(s)}>Mark {s}</button>
                ))}
                <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => apply('Cancelled')}>Cancel order</button>
              </div>
              <div className="status-form">
                <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="New status" disabled={busy}>
                  {options.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Optional note (e.g. courier, reason)" aria-label="Status note" disabled={busy} />
                <button className="btn btn-primary btn-sm" disabled={busy || !status} onClick={() => apply(status)}>{busy ? 'Updating…' : 'Apply'}</button>
              </div>
              <small className="muted">Cancelling restores stock automatically. Marking a Cash on Delivery order as Delivered records the payment as collected.</small>
            </>
          )}
        </section>

        <div className="order-modal-grid">
          <section>
            <h3>Items</h3>
            <ul className="order-items">
              {order.items.map((it) => (
                <li key={`${it.product}-${it.name}`}>
                  <SafeImage src={it.image} alt="" className="thumb" />
                  <div><strong>{it.name}</strong><small className="cell-sub">{it.quantity} × {formatPrice(it.price)}</small></div>
                  <span className="num">{formatPrice(it.price * it.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="totals">
              <div><dt>Items (MRP)</dt><dd>{formatPrice(order.itemsTotal)}</dd></div>
              <div><dt>Discount</dt><dd>−{formatPrice(order.discount)}</dd></div>
              <div><dt>Delivery</dt><dd>{order.shippingFee ? formatPrice(order.shippingFee) : 'Free'}</dd></div>
              <div className="grand"><dt>Total</dt><dd>{formatPrice(order.totalAmount)}</dd></div>
            </dl>
          </section>
          <section>
            <h3>Customer</h3>
            <p><strong>{order.user?.name || 'Deleted user'}</strong><br /><span className="muted">{order.user?.email}</span></p>
            <h3>Delivery address</h3>
            <address>
              <strong>{a.fullName}</strong> · {a.phone}<br />
              {a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />
              {a.city}, {a.state} – {a.pincode}
            </address>
            <h3>Payment</h3>
            <p>
              {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod} · <strong>{PAYMENT_STATUS[order.paymentStatus] || order.paymentStatus}</strong>
              {order.isDemoPayment && <><br /><small className="muted">Demo payment – no real money was charged.</small></>}
            </p>
            <h3>History</h3>
            <ol className="history">
              {order.statusHistory.map((h, i) => (
                <li key={i}><span className={`dot ${statusClass(h.status)}`} /><strong>{h.status}</strong> <small>{formatDateTime(h.at)}</small>{h.note && <small className="cell-sub">{h.note}</small>}</li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </Modal>
  );
}

export default function AdminOrders() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, loading, error, retry } = useFetch(() => adminService.orders({ status, q, page, limit: 15 }), [status, q, page]);
  const onSearch = useCallback((v) => { setQ(v); setPage(1); }, []);
  const orders = data?.data || [];

  const onUpdated = (updated) => {
    setOpen(updated);
    retry();
  };

  return (
    <>
      <PageHead title="Orders" subtitle="Every customer order. Open an order to see its items and address, or to move it along." />
      <div className="admin-toolbar card">
        <div className="tab-pills" role="tablist">
          {FILTERS.map((s) => (
            <button key={s || 'all'} role="tab" aria-selected={status === s} className={`tab-pill ${status === s ? 'is-active' : ''}`} onClick={() => { setStatus(s); setPage(1); }}>
              {s || 'All'}
            </button>
          ))}
        </div>
        <SearchInput value={q} onChange={onSearch} placeholder="Order number, customer name or email…" />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data && loading ? (
        <TableSkeleton rows={8} cols={7} />
      ) : orders.length === 0 ? (
        <EmptyState icon={<OrdersIcon />} title="No orders found" message="Try another status or search." />
      ) : (
        <div className={`card admin-panel ${loading ? 'is-refreshing' : ''}`}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Payment</th><th>Total</th><th>Status</th><th className="actions">Details</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td className="mono">{o.orderNumber}</td>
                    <td><strong>{o.user?.name || 'Deleted user'}</strong><small className="cell-sub">{o.user?.email}</small></td>
                    <td>{formatDateTime(o.createdAt)}</td>
                    <td className="num">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td>{PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod}<small className="cell-sub">{PAYMENT_STATUS[o.paymentStatus]}</small></td>
                    <td className="num">{formatPrice(o.totalAmount)}</td>
                    <td><span className={`status-badge ${statusClass(o.status)}`}>{o.status}</span></td>
                    <td className="actions">
                      <button className="btn btn-outline btn-sm" onClick={() => setOpen(o)}><EyeIcon size={15} /> Manage</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} label="orders" onPage={setPage} />
        </div>
      )}

      {open && <OrderModal key={`${open._id}-${open.status}`} order={open} onClose={() => setOpen(null)} onUpdated={onUpdated} />}
    </>
  );
}
