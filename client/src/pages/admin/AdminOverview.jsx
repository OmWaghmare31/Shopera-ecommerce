import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { formatPrice } from '../../utils/format';
import { formatDateTime, statusClass, PAYMENT_LABELS } from '../../utils/orders';
import { ErrorState } from '../../components/StatusStates';
import SafeImage from '../../components/SafeImage';
import { PageHead, StockBadge, TableSkeleton } from '../../components/admin/AdminUI';
import { RupeeIcon, OrdersIcon, UsersIcon, BoxIcon, WarningIcon, RefreshIcon } from '../../components/Icons';

const STATUS_ORDER = ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'];

function Kpi({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`kpi card tone-${tone}`}>
      <span className="kpi-icon"><Icon size={22} /></span>
      <div>
        <span className="kpi-label">{label}</span>
        <strong className="kpi-value">{value}</strong>
        {hint && <small className="kpi-hint">{hint}</small>}
      </div>
    </div>
  );
}

export default function AdminOverview() {
  const { data: s, loading, error, retry } = useFetch(() => adminService.stats(), []);

  const refresh = (
    <button className="btn btn-outline btn-sm" onClick={retry} disabled={loading}>
      <RefreshIcon size={16} /> Refresh
    </button>
  );

  if (error) return (<><PageHead title="Dashboard overview">{refresh}</PageHead><ErrorState message={error} onRetry={retry} /></>);
  if (!s) {
    return (
      <>
        <PageHead title="Dashboard overview" subtitle="Loading store statistics…" />
        <div className="kpi-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="kpi card skeleton" style={{ height: 96 }} />)}</div>
        <TableSkeleton rows={5} />
      </>
    );
  }

  const maxStatus = Math.max(1, ...STATUS_ORDER.map((k) => s.ordersByStatus[k] || 0));
  const maxCatSales = Math.max(1, ...s.categorySummary.map((c) => c.sales));

  return (
    <>
      <PageHead title="Dashboard overview" subtitle="Live figures from the Shopera database. Sales exclude cancelled orders.">{refresh}</PageHead>

      <div className="kpi-grid">
        <Kpi icon={RupeeIcon} tone="brand" label="Total sales" value={formatPrice(s.totalSales)} hint={`${s.unitsSold} units across ${s.paidOrders} orders`} />
        <Kpi icon={OrdersIcon} tone="coral" label="Total orders" value={s.totalOrders} hint={`${s.ordersByStatus.Cancelled} cancelled`} />
        <Kpi icon={UsersIcon} tone="green" label="Total customers" value={s.totalCustomers} hint={`${s.totalAdmins} admin account(s)`} />
        <Kpi icon={BoxIcon} tone="amber" label="Total products" value={s.totalProducts} hint={`${s.outOfStockCount} out of stock`} />
      </div>

      <div className="admin-grid-2">
        <div className="card admin-panel">
          <div className="panel-head"><h2>Orders by status</h2><Link to="/admin/orders" className="link-btn">Manage orders</Link></div>
          <ul className="status-bars">
            {STATUS_ORDER.map((st) => (
              <li key={st}>
                <span className={`status-badge ${statusClass(st)}`}>{st}</span>
                <span className="bar"><span className={`bar-fill ${statusClass(st)}`} style={{ width: `${((s.ordersByStatus[st] || 0) / maxStatus) * 100}%` }} /></span>
                <strong>{s.ordersByStatus[st] || 0}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div className="card admin-panel">
          <div className="panel-head">
            <h2><WarningIcon size={18} className="warn-ico" /> Low-stock alerts</h2>
            <Link to="/admin/inventory" className="link-btn">Open inventory</Link>
          </div>
          {s.lowStockProducts.length === 0 ? (
            <p className="muted">Every product has more than {s.lowStockLimit} units in stock.</p>
          ) : (
            <ul className="low-stock-list">
              {s.lowStockProducts.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <SafeImage src={p.image} alt="" className="thumb" />
                  <div className="ls-info">
                    <strong>{p.name}</strong>
                    <small>{p.brand} · {p.categoryName}</small>
                  </div>
                  <StockBadge stock={p.stock} low={s.lowStockLimit} />
                </li>
              ))}
              {s.lowStockProducts.length > 8 && <li className="muted">+{s.lowStockProducts.length - 8} more in Inventory</li>}
            </ul>
          )}
        </div>
      </div>

      <div className="card admin-panel">
        <div className="panel-head"><h2>Recent orders</h2><Link to="/admin/orders" className="link-btn">View all</Link></div>
        {s.recentOrders.length === 0 ? (
          <p className="muted">No orders yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Items</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {s.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="mono">{o.orderNumber}</td>
                    <td><strong>{o.customer.name}</strong><small className="cell-sub">{o.customer.email}</small></td>
                    <td>{formatDateTime(o.createdAt)}</td>
                    <td>{o.itemCount}</td>
                    <td>{PAYMENT_LABELS[o.paymentMethod] || o.paymentMethod}<small className="cell-sub">{o.paymentStatus}</small></td>
                    <td className="num">{formatPrice(o.totalAmount)}</td>
                    <td><span className={`status-badge ${statusClass(o.status)}`}>{o.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card admin-panel">
        <div className="panel-head"><h2>Category summary</h2><Link to="/admin/categories" className="link-btn">Manage categories</Link></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Category</th><th className="num">Products</th><th className="num">Units in stock</th><th className="num">Units sold</th><th>Sales</th></tr></thead>
            <tbody>
              {s.categorySummary.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong>{!c.isActive && <span className="pill muted-pill">Hidden</span>}</td>
                  <td className="num">{c.products}</td>
                  <td className="num">{c.stock}</td>
                  <td className="num">{c.unitsSold}</td>
                  <td>
                    <div className="sales-cell">
                      <span className="bar"><span className="bar-fill brand" style={{ width: `${(c.sales / maxCatSales) * 100}%` }} /></span>
                      <span className="num">{formatPrice(c.sales)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
