import { useCallback, useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import { formatDate } from '../../utils/orders';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { PageHead, SearchInput, Pager, TableSkeleton, ConfirmModal } from '../../components/admin/AdminUI';
import { UsersIcon } from '../../components/Icons';

export default function AdminCustomers() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [changing, setChanging] = useState(null);
  const { data, loading, error, retry } = useFetch(() => adminService.users({ q, role, page, limit: 20 }), [q, role, page]);
  const onSearch = useCallback((v) => { setQ(v); setPage(1); }, []);
  const users = data?.data || [];

  const confirmRole = async () => {
    const next = changing.role === 'admin' ? 'customer' : 'admin';
    try {
      await adminService.updateRole(changing.id, next);
      toast.show(next === 'admin' ? `${changing.name} is now an admin` : `${changing.name} is now a customer`);
      setChanging(null);
      retry();
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
      setChanging(null);
    }
  };

  return (
    <>
      <PageHead title="Customers" subtitle="Registered accounts with their order history. Password hashes are never sent to the browser." />
      <div className="admin-toolbar card">
        <SearchInput value={q} onChange={onSearch} placeholder="Search by name or email…" />
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter by role">
          <option value="">All roles</option>
          <option value="customer">Customers</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data && loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : users.length === 0 ? (
        <EmptyState icon={<UsersIcon />} title="No users found" message="Try a different name or email." />
      ) : (
        <div className={`card admin-panel ${loading ? 'is-refreshing' : ''}`}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>User</th><th>Joined</th><th className="num">Orders</th><th className="num">Spent</th><th>Role</th><th className="actions">Access</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="prod-cell">
                        <span className="avatar" aria-hidden="true">{u.name[0]?.toUpperCase()}</span>
                        <div><strong>{u.name}{u.isSelf && <span className="pill brand-pill">You</span>}</strong><small className="cell-sub">{u.email}{u.phone && ` · ${u.phone}`}</small></div>
                      </div>
                    </td>
                    <td>{formatDate(u.joinedAt)}</td>
                    <td className="num">{u.orderCount}</td>
                    <td className="num">{formatPrice(u.totalSpent)}</td>
                    <td>{u.role === 'admin' ? <span className="pill coral-pill">Admin</span> : <span className="pill muted-pill">Customer</span>}</td>
                    <td className="actions">
                      {u.isSelf ? (
                        <span className="muted small" title="You cannot remove your own admin role">—</span>
                      ) : (
                        <button className={`btn btn-sm ${u.role === 'admin' ? 'btn-outline' : 'btn-primary'}`} onClick={() => setChanging(u)}>
                          {u.role === 'admin' ? 'Make customer' : 'Make admin'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} label="users" onPage={setPage} />
        </div>
      )}

      {changing && (
        <ConfirmModal
          title={changing.role === 'admin' ? 'Remove admin access?' : 'Grant admin access?'}
          message={
            changing.role === 'admin'
              ? `${changing.name} (${changing.email}) will lose access to the admin dashboard immediately.`
              : `${changing.name} (${changing.email}) will be able to manage products, orders, customers and reviews. Only promote people you trust.`
          }
          confirmLabel={changing.role === 'admin' ? 'Make customer' : 'Make admin'}
          onConfirm={confirmRole}
          onClose={() => setChanging(null)}
        />
      )}
    </>
  );
}
