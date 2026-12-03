import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import SafeImage from '../../components/SafeImage';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { PageHead, SearchInput, Pager, TableSkeleton, StockBadge, ConfirmModal } from '../../components/admin/AdminUI';
import ProductFormModal from '../../components/admin/ProductFormModal';
import { PlusIcon, EditIcon, TrashIcon, BoxIcon } from '../../components/Icons';

export default function AdminProducts() {
  const toast = useToast();
  const [filters, setFilters] = useState({ q: '', category: '', stock: '', status: '', sort: 'newest', page: 1 });
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [deleting, setDeleting] = useState(null);

  const { data, loading, error, retry } = useFetch(
    () => adminService.products({ ...filters, limit: 15 }),
    [filters.q, filters.category, filters.stock, filters.status, filters.sort, filters.page]
  );
  const { data: categories } = useFetch(() => adminService.categories(), []);

  const update = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));
  const onSearch = useCallback((q) => setFilters((f) => ({ ...f, q, page: 1 })), []);

  const onSaved = (product, isEdit) => {
    setEditing(null);
    toast.show(isEdit ? `Saved "${product.name}"` : `Created "${product.name}"`);
    retry();
  };

  const confirmDelete = async () => {
    try {
      await adminService.deleteProduct(deleting.id);
      toast.show(`Deleted "${deleting.name}"`);
      setDeleting(null);
      retry();
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
    }
  };

  const products = data?.data || [];

  return (
    <>
      <PageHead title="Products" subtitle="Add, edit and remove catalogue items. Prices and stock are validated by the server.">
        <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={!categories}>
          <PlusIcon size={18} /> Add new product
        </button>
      </PageHead>

      <div className="admin-toolbar card">
        <SearchInput value={filters.q} onChange={onSearch} placeholder="Search name, brand or tag…" />
        <select value={filters.category} onChange={(e) => update({ category: e.target.value })} aria-label="Filter by category">
          <option value="">All categories</option>
          {(categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filters.stock} onChange={(e) => update({ stock: e.target.value })} aria-label="Filter by stock">
          <option value="">Any stock</option>
          <option value="out">Out of stock</option>
          <option value="low">Low stock (1–5)</option>
          <option value="in">In stock (&gt; 5)</option>
        </select>
        <select value={filters.status} onChange={(e) => update({ status: e.target.value })} aria-label="Filter by visibility">
          <option value="">Visible &amp; hidden</option>
          <option value="active">Visible in store</option>
          <option value="inactive">Hidden</option>
        </select>
        <select value={filters.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort products">
          <option value="newest">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="stock">Stock: lowest first</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data && loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : products.length === 0 ? (
        <EmptyState icon={<BoxIcon />} title="No products match" message="Try a different search or filter." />
      ) : (
        <div className={`card admin-panel ${loading ? 'is-refreshing' : ''}`}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Flags</th><th className="actions">Actions</th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className={p.isActive ? '' : 'row-muted'}>
                    <td>
                      <div className="prod-cell">
                        <SafeImage src={p.images?.[0]} alt="" className="thumb" />
                        <div>
                          {p.isActive ? <Link to={`/product/${p.slug}`} className="strong-link">{p.name}</Link> : <strong>{p.name}</strong>}
                          <small className="cell-sub">{p.brand} · {p.images?.length || 0} image(s)</small>
                        </div>
                      </div>
                    </td>
                    <td>{p.categoryName}</td>
                    <td className="num">
                      <strong>{formatPrice(p.price)}</strong>
                      {p.discountPercent > 0 && <small className="cell-sub"><s>{formatPrice(p.mrp)}</s> · {p.discountPercent}% off</small>}
                    </td>
                    <td><StockBadge stock={p.stock} /></td>
                    <td>
                      <div className="pill-row">
                        {p.isFeatured && <span className="pill brand-pill">Featured</span>}
                        {p.isBestSeller && <span className="pill coral-pill">Trending</span>}
                        {p.isDeal && <span className="pill deal-pill">Deal</span>}
                        {!p.isActive && <span className="pill muted-pill">Hidden</span>}
                      </div>
                    </td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} title="Edit"><EditIcon size={17} /></button>
                      <button className="icon-btn danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`} title="Delete"><TrashIcon size={17} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} label="products" onPage={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      )}

      {editing && (
        <ProductFormModal
          product={editing === 'new' ? null : editing}
          categories={categories || []}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
      {deleting && (
        <ConfirmModal
          title="Delete product?"
          message={`"${deleting.name}" will be removed from the store, along with its reviews and any carts or wishlists it is in. Past orders keep their own copy. This cannot be undone.`}
          confirmLabel="Delete product"
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
