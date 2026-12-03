import { useState } from 'react';
import { Modal } from './AdminUI';
import SafeImage from '../SafeImage';
import { PlusIcon, TrashIcon } from '../Icons';
import { adminService } from '../../services/adminService';
import { getErrorMessage, getFieldErrors } from '../../services/api';
import { formatPrice } from '../../utils/format';

const MAX_IMAGES = 8;
const isUrl = (v) => /^https?:\/\/\S+$/i.test(v.trim());
const discountOf = (price, mrp) => (mrp > 0 && price > 0 && mrp >= price ? Math.round(((mrp - price) / mrp) * 100) : 0);

function toForm(p) {
  if (!p) {
    return {
      name: '', brand: '', categoryId: '', shortDescription: '', description: '',
      mrp: '', discount: '0', price: '', stock: '10',
      images: [''], specs: [{ key: '', value: '' }], highlights: '', tags: '',
      isFeatured: false, isBestSeller: false, isDeal: false, isActive: true,
    };
  }
  return {
    name: p.name, brand: p.brand, categoryId: p.categoryId, shortDescription: p.shortDescription || '', description: p.description || '',
    mrp: String(p.mrp), discount: String(discountOf(p.price, p.mrp)), price: String(p.price), stock: String(p.stock),
    images: p.images?.length ? [...p.images] : [''],
    specs: Object.entries(p.specifications || {}).map(([key, value]) => ({ key, value })).concat({ key: '', value: '' }),
    highlights: (p.highlights || []).join('\n'), tags: (p.tags || []).join(', '),
    isFeatured: !!p.isFeatured, isBestSeller: !!p.isBestSeller, isDeal: !!p.isDeal, isActive: p.isActive !== false,
  };
}

function validate(f) {
  const e = {};
  if (f.name.trim().length < 3) e.name = 'Enter a product name (at least 3 characters)';
  if (!f.brand.trim()) e.brand = 'Enter a brand';
  if (!f.categoryId) e.category = 'Choose a category';
  if (f.description.trim().length < 10) e.description = 'Write a description (at least 10 characters)';
  const mrp = Number(f.mrp);
  const price = Number(f.price);
  if (!(mrp >= 1)) e.mrp = 'MRP must be at least ₹1';
  if (!(price >= 1)) e.price = 'Price must be at least ₹1';
  else if (mrp >= 1 && price > mrp) e.price = 'Price cannot be higher than the MRP';
  const d = Number(f.discount);
  if (!(d >= 0 && d <= 95)) e.discount = 'Discount must be 0–95%';
  if (!/^\d+$/.test(String(f.stock)) || Number(f.stock) > 100000) e.stock = 'Stock must be a whole number (0–100000)';
  const imgs = f.images.map((i) => i.trim()).filter(Boolean);
  if (!imgs.length) e.images = 'Add at least one image URL';
  else if (!imgs.every(isUrl)) e.images = 'Every image must be a full http(s) URL';
  return e;
}

/** Add / edit product form. Prices are re-validated on the server; this only helps the admin. */
export default function ProductFormModal({ product, categories, onClose, onSaved }) {
  const [form, setForm] = useState(() => toForm(product));
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState('');
  const [busy, setBusy] = useState(false);
  const isEdit = !!product;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // MRP, discount % and selling price stay in sync.
  const setMrp = (v) => setForm((f) => {
    const mrp = Number(v);
    const price = mrp > 0 ? Math.round(mrp * (1 - Number(f.discount || 0) / 100)) : f.price;
    return { ...f, mrp: v, price: mrp > 0 ? String(price) : f.price };
  });
  const setDiscount = (v) => setForm((f) => {
    const mrp = Number(f.mrp);
    return { ...f, discount: v, price: mrp > 0 && v !== '' ? String(Math.round(mrp * (1 - Number(v) / 100))) : f.price };
  });
  const setPrice = (v) => setForm((f) => ({ ...f, price: v, discount: String(discountOf(Number(v), Number(f.mrp))) }));

  const setImage = (i, v) => setForm((f) => ({ ...f, images: f.images.map((x, j) => (j === i ? v : x)) }));
  const addImage = () => setForm((f) => (f.images.length < MAX_IMAGES ? { ...f, images: [...f.images, ''] } : f));
  const removeImage = (i) => setForm((f) => ({ ...f, images: f.images.length > 1 ? f.images.filter((_, j) => j !== i) : [''] }));

  const setSpec = (i, field, v) => setForm((f) => ({ ...f, specs: f.specs.map((s, j) => (j === i ? { ...s, [field]: v } : s)) }));
  const addSpec = () => setForm((f) => ({ ...f, specs: [...f.specs, { key: '', value: '' }] }));
  const removeSpec = (i) => setForm((f) => ({ ...f, specs: f.specs.length > 1 ? f.specs.filter((_, j) => j !== i) : [{ key: '', value: '' }] }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    setAlert('');
    if (Object.keys(found).length) return;

    const specifications = {};
    form.specs.forEach(({ key, value }) => {
      if (key.trim() && value.trim()) specifications[key.trim()] = value.trim();
    });
    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.categoryId,
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      mrp: Number(form.mrp),
      price: Number(form.price),
      stock: Number(form.stock),
      images: form.images.map((i) => i.trim()).filter(Boolean),
      specifications,
      highlights: form.highlights.split('\n').map((h) => h.trim()).filter(Boolean),
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      isFeatured: form.isFeatured,
      isBestSeller: form.isBestSeller,
      isDeal: form.isDeal,
      isActive: form.isActive,
    };

    setBusy(true);
    try {
      const saved = isEdit ? await adminService.updateProduct(product.id, payload) : await adminService.createProduct(payload);
      onSaved(saved, isEdit);
    } catch (err) {
      const fields = getFieldErrors(err);
      if (Object.keys(fields).length) setErrors(fields);
      setAlert(getErrorMessage(err));
      setBusy(false);
    }
  };

  const Err = ({ name }) => (errors[name] ? <span className="field-error">{errors[name]}</span> : null);
  const savings = Number(form.mrp) - Number(form.price);

  return (
    <Modal
      wide
      busy={busy}
      title={isEdit ? `Edit product: ${product.name}` : 'Add new product'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="product-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
          </button>
        </>
      }
    >
      <form id="product-form" className="admin-form" onSubmit={submit} noValidate>
        {alert && <div className="form-alert" role="alert">{alert}</div>}

        <fieldset>
          <legend>Basics</legend>
          <div className="form-grid">
            <div className={`field span-2 ${errors.name ? 'has-error' : ''}`}>
              <label htmlFor="pf-name">Product name</label>
              <input id="pf-name" value={form.name} maxLength={150} onChange={(e) => set('name', e.target.value)} />
              <Err name="name" />
            </div>
            <div className={`field ${errors.brand ? 'has-error' : ''}`}>
              <label htmlFor="pf-brand">Brand</label>
              <input id="pf-brand" value={form.brand} maxLength={60} onChange={(e) => set('brand', e.target.value)} />
              <Err name="brand" />
            </div>
            <div className={`field ${errors.category ? 'has-error' : ''}`}>
              <label htmlFor="pf-cat">Category</label>
              <select id="pf-cat" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                <option value="">Choose a category…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.isActive ? '' : ' (hidden)'}</option>)}
              </select>
              <Err name="category" />
            </div>
            <div className="field span-2">
              <label htmlFor="pf-short">Short description <small>(shown on product cards)</small></label>
              <input id="pf-short" value={form.shortDescription} maxLength={300} onChange={(e) => set('shortDescription', e.target.value)} />
            </div>
            <div className={`field span-2 ${errors.description ? 'has-error' : ''}`}>
              <label htmlFor="pf-desc">Description</label>
              <textarea id="pf-desc" rows={4} value={form.description} maxLength={5000} onChange={(e) => set('description', e.target.value)} />
              <Err name="description" />
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Pricing &amp; stock</legend>
          <div className="form-grid cols-4">
            <div className={`field ${errors.mrp ? 'has-error' : ''}`}>
              <label htmlFor="pf-mrp">MRP (₹)</label>
              <input id="pf-mrp" type="number" min="1" step="1" inputMode="numeric" value={form.mrp} onChange={(e) => setMrp(e.target.value)} />
              <Err name="mrp" />
            </div>
            <div className={`field ${errors.discount ? 'has-error' : ''}`}>
              <label htmlFor="pf-disc">Discount %</label>
              <input id="pf-disc" type="number" min="0" max="95" step="1" value={form.discount} onChange={(e) => setDiscount(e.target.value)} />
              <Err name="discount" />
            </div>
            <div className={`field ${errors.price ? 'has-error' : ''}`}>
              <label htmlFor="pf-price">Selling price (₹)</label>
              <input id="pf-price" type="number" min="1" step="1" value={form.price} onChange={(e) => setPrice(e.target.value)} />
              <Err name="price" />
            </div>
            <div className={`field ${errors.stock ? 'has-error' : ''}`}>
              <label htmlFor="pf-stock">Stock</label>
              <input id="pf-stock" type="number" min="0" step="1" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
              <Err name="stock" />
            </div>
          </div>
          {Number(form.price) > 0 && (
            <p className="price-preview">
              Customers pay <strong>{formatPrice(Number(form.price))}</strong>
              {savings > 0 && <> · MRP <s>{formatPrice(Number(form.mrp))}</s> · save {formatPrice(savings)} ({form.discount}% off)</>}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>Images <small>({form.images.filter((i) => i.trim()).length}/{MAX_IMAGES}) – the first is the main photo</small></legend>
          {errors.images && <span className="field-error">{errors.images}</span>}
          <div className="image-rows">
            {form.images.map((url, i) => (
              <div key={i} className="image-row">
                <SafeImage src={isUrl(url) ? url : ''} alt="" className="thumb" />
                <input value={url} placeholder="https://…" aria-label={`Image URL ${i + 1}`} onChange={(e) => setImage(i, e.target.value)} />
                <button type="button" className="icon-btn danger" onClick={() => removeImage(i)} aria-label={`Remove image ${i + 1}`}><TrashIcon size={16} /></button>
              </div>
            ))}
          </div>
          {form.images.length < MAX_IMAGES && (
            <button type="button" className="btn btn-outline btn-sm" onClick={addImage}><PlusIcon size={16} /> Add image URL</button>
          )}
        </fieldset>

        <fieldset>
          <legend>Specifications</legend>
          <div className="spec-rows">
            {form.specs.map((s, i) => (
              <div key={i} className="spec-row">
                <input value={s.key} placeholder="Name (e.g. Colour)" maxLength={60} aria-label={`Specification ${i + 1} name`} onChange={(e) => setSpec(i, 'key', e.target.value)} />
                <input value={s.value} placeholder="Value (e.g. Midnight Black)" maxLength={300} aria-label={`Specification ${i + 1} value`} onChange={(e) => setSpec(i, 'value', e.target.value)} />
                <button type="button" className="icon-btn danger" onClick={() => removeSpec(i)} aria-label={`Remove specification ${i + 1}`}><TrashIcon size={16} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={addSpec}><PlusIcon size={16} /> Add specification</button>
        </fieldset>

        <fieldset>
          <legend>Extras</legend>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pf-hl">Highlights <small>(one per line)</small></label>
              <textarea id="pf-hl" rows={3} value={form.highlights} onChange={(e) => set('highlights', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pf-tags">Search tags <small>(comma separated)</small></label>
              <textarea id="pf-tags" rows={3} value={form.tags} onChange={(e) => set('tags', e.target.value)} />
            </div>
          </div>
          <div className="flag-row">
            {[
              ['isFeatured', 'Featured on homepage'],
              ['isBestSeller', 'Trending / best seller'],
              ['isDeal', "Today's deal"],
              ['isActive', 'Visible in store'],
            ].map(([key, label]) => (
              <label key={key} className={`flag-check ${form[key] ? 'is-on' : ''}`}>
                <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} /> {label}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
