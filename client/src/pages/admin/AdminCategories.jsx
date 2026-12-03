import { useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import SafeImage from '../../components/SafeImage';
import { ErrorState } from '../../components/StatusStates';
import { PageHead, TableSkeleton, Modal, ConfirmModal } from '../../components/admin/AdminUI';
import { PlusIcon, EditIcon, TrashIcon } from '../../components/Icons';

/** Same rules as the server's slugify: lowercase letters, numbers and single hyphens. */
export const toSlug = (text = '') =>
  text.toString().normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function CategoryForm({ category, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: category?.name || '',
    slug: category?.slug || '',
    description: category?.description || '',
    image: category?.image || '',
    sortOrder: String(category?.sortOrder ?? 0),
    isActive: category?.isActive ?? true,
  });
  const [slugTouched, setSlugTouched] = useState(!!category);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setName = (name) => setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : toSlug(name) }));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return setError('Enter a category name (at least 2 characters).');
    if (form.image && !/^https?:\/\/\S+$/i.test(form.image.trim())) return setError('The image must be a full http(s) URL.');
    setBusy(true);
    setError('');
    try {
      const payload = { ...form, name: form.name.trim(), slug: toSlug(form.slug || form.name), image: form.image.trim(), sortOrder: Number(form.sortOrder) || 0 };
      const saved = category ? await adminService.updateCategory(category.id, payload) : await adminService.createCategory(payload);
      onSaved(saved, !!category);
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={category ? `Edit category: ${category.name}` : 'Add new category'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="category-form" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : category ? 'Save changes' : 'Create category'}</button>
        </>
      }
    >
      <form id="category-form" className="admin-form" onSubmit={submit} noValidate>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="cf-name">Name</label>
            <input id="cf-name" value={form.name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="cf-slug">URL slug <small>(auto-generated)</small></label>
            <input id="cf-slug" value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug', toSlug(e.target.value)); }} />
            <span className="field-hint">/category/{form.slug || '…'}</span>
          </div>
          <div className="field span-2">
            <label htmlFor="cf-desc">Description</label>
            <textarea id="cf-desc" rows={2} maxLength={300} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="field span-2">
            <label htmlFor="cf-img">Image URL</label>
            <div className="image-row">
              <SafeImage src={/^https?:\/\//i.test(form.image) ? form.image : ''} alt="" className="thumb" />
              <input id="cf-img" value={form.image} placeholder="https://…" onChange={(e) => set('image', e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="cf-sort">Display order</label>
            <input id="cf-sort" type="number" min="0" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
          </div>
          <label className={`flag-check align-end ${form.isActive ? 'is-on' : ''}`}>
            <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Visible in store
          </label>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminCategories() {
  const toast = useToast();
  const { data: categories, loading, error, retry } = useFetch(() => adminService.categories(), []);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const onSaved = (c, isEdit) => {
    setEditing(null);
    toast.show(isEdit ? `Saved "${c.name}"` : `Created "${c.name}"`);
    retry();
  };
  const confirmDelete = async () => {
    try {
      await adminService.deleteCategory(deleting.id);
      toast.show(`Deleted "${deleting.name}"`);
      setDeleting(null);
      retry();
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error', duration: 6000 });
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHead title="Categories" subtitle="Categories with products cannot be deleted - move the products or hide the category instead.">
        <button className="btn btn-primary" onClick={() => setEditing('new')}><PlusIcon size={18} /> Add category</button>
      </PageHead>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !categories && loading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : (
        <div className="card admin-panel">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Category</th><th>Slug</th><th>Description</th><th className="num">Products</th><th>Status</th><th className="actions">Actions</th></tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id} className={c.isActive ? '' : 'row-muted'}>
                    <td><div className="prod-cell"><SafeImage src={c.image} alt="" className="thumb" /><strong>{c.name}</strong></div></td>
                    <td className="mono">{c.slug}</td>
                    <td className="desc-cell">{c.description || <span className="muted">—</span>}</td>
                    <td className="num">{c.productCount}</td>
                    <td>{c.isActive ? <span className="pill green-pill">Visible</span> : <span className="pill muted-pill">Hidden</span>}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} title="Edit"><EditIcon size={17} /></button>
                      <button
                        className="icon-btn danger"
                        onClick={() => setDeleting(c)}
                        disabled={c.productCount > 0}
                        aria-label={`Delete ${c.name}`}
                        title={c.productCount > 0 ? `Has ${c.productCount} product(s) - cannot delete` : 'Delete'}
                      >
                        <TrashIcon size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing && <CategoryForm category={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={onSaved} />}
      {deleting && (
        <ConfirmModal
          title="Delete category?"
          message={`"${deleting.name}" has no products and will be permanently removed. This cannot be undone.`}
          confirmLabel="Delete category"
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
