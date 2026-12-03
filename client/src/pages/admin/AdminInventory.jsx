import { useCallback, useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import SafeImage from '../../components/SafeImage';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { PageHead, SearchInput, Pager, TableSkeleton, StockBadge } from '../../components/admin/AdminUI';
import { CheckIcon, InventoryIcon, MinusIcon, PlusIcon } from '../../components/Icons';

const TABS = [
  { id: 'attention', label: 'Needs attention (0–5)' },
  { id: 'out', label: 'Out of stock' },
  { id: 'low', label: 'Low stock (1–5)' },
  { id: '', label: 'All products' },
];

/** One row with an inline stock editor. */
function StockRow({ product, onSaved }) {
  const toast = useToast();
  const [value, setValue] = useState(String(product.stock));
  const [busy, setBusy] = useState(false);
  const dirty = value !== String(product.stock);
  const valid = /^\d+$/.test(value) && Number(value) <= 100000;

  const save = async (e) => {
    e.preventDefault();
    if (!valid || !dirty) return;
    setBusy(true);
    try {
      const updated = await adminService.updateStock(product.id, Number(value));
      toast.show(`Stock for "${updated.name}" set to ${updated.stock}`);
      onSaved(updated);
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
    } finally {
      setBusy(false);
    }
  };
  const bump = (n) => setValue((v) => String(Math.max(0, (Number(v) || 0) + n)));

  return (
    <tr className={product.stock === 0 ? 'row-danger' : product.stock <= 5 ? 'row-warn' : ''}>
      <td>
        <div className="prod-cell">
          <SafeImage src={product.images?.[0]} alt="" className="thumb" />
          <div><strong>{product.name}</strong><small className="cell-sub">{product.brand} · {product.categoryName}</small></div>
        </div>
      </td>
      <td><StockBadge stock={product.stock} /></td>
      <td>
        <form className="stock-editor" onSubmit={save}>
          <button type="button" className="icon-btn" onClick={() => bump(-1)} aria-label="Decrease" disabled={busy}><MinusIcon size={15} /></button>
          <input
            type="number"
            min="0"
            max="100000"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={`Stock for ${product.name}`}
            className={valid ? '' : 'is-invalid'}
          />
          <button type="button" className="icon-btn" onClick={() => bump(1)} aria-label="Increase" disabled={busy}><PlusIcon size={15} /></button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setValue(String((Number(value) || 0) + 25))} disabled={busy}>+25</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!dirty || !valid || busy}>
            {busy ? 'Saving…' : <><CheckIcon size={15} /> Update</>}
          </button>
        </form>
      </td>
    </tr>
  );
}

export default function AdminInventory() {
  const [tab, setTab] = useState('attention');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useFetch(
    () => adminService.products({ stock: tab, q, page, limit: 20, sort: 'stock' }),
    [tab, q, page]
  );
  const onSearch = useCallback((v) => { setQ(v); setPage(1); }, []);
  const products = data?.data || [];

  return (
    <>
      <PageHead title="Inventory" subtitle="Out-of-stock (0) and low-stock (1–5) items first. Update quantities inline." />
      <div className="admin-toolbar card">
        <div className="tab-pills" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab-pill ${tab === t.id ? 'is-active' : ''}`} onClick={() => { setTab(t.id); setPage(1); }}>
              {t.label}
            </button>
          ))}
        </div>
        <SearchInput value={q} onChange={onSearch} placeholder="Search products…" />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data && loading ? (
        <TableSkeleton rows={8} cols={3} />
      ) : products.length === 0 ? (
        <EmptyState icon={<InventoryIcon />} title="Nothing here" message={tab ? 'No products in this stock range. Nice work!' : 'No products match your search.'} />
      ) : (
        <div className={`card admin-panel ${loading ? 'is-refreshing' : ''}`}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Product</th><th>Status</th><th>Update stock</th></tr></thead>
              <tbody>
                {products.map((p) => <StockRow key={`${p.id}-${p.stock}`} product={p} onSaved={retry} />)}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} label="products" onPage={setPage} />
        </div>
      )}
    </>
  );
}
