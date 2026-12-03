import { useEffect, useState } from 'react';
import { StarIcon, CloseIcon } from '../Icons';
import { formatPrice } from '../../utils/format';

export const PRICE_BRACKETS = [
  { label: `Under ${formatPrice(500)}`, max: 499 },
  { label: `${formatPrice(500)} – ${formatPrice(1000)}`, min: 500, max: 1000 },
  { label: `${formatPrice(1000)} – ${formatPrice(5000)}`, min: 1000, max: 5000 },
  { label: `${formatPrice(5000)} – ${formatPrice(20000)}`, min: 5000, max: 20000 },
  { label: `Over ${formatPrice(20000)}`, min: 20000 },
];
export const RATING_OPTIONS = [4, 3, 2];

/**
 * Sidebar filters. All state lives in the URL; `onChange({ key: value|null })`
 * updates it. On small screens the same panel slides in as a drawer.
 */
export default function FilterPanel({ categories = [], current, onChange, onClose, open, total }) {
  const [minPrice, setMinPrice] = useState(current.minPrice || '');
  const [maxPrice, setMaxPrice] = useState(current.maxPrice || '');
  const [priceError, setPriceError] = useState('');

  useEffect(() => {
    setMinPrice(current.minPrice || '');
    setMaxPrice(current.maxPrice || '');
    setPriceError('');
  }, [current.minPrice, current.maxPrice]);

  const applyPrice = (e) => {
    e.preventDefault();
    const min = minPrice === '' ? null : Number(minPrice);
    const max = maxPrice === '' ? null : Number(maxPrice);
    if ((min !== null && (Number.isNaN(min) || min < 0)) || (max !== null && (Number.isNaN(max) || max < 0))) {
      setPriceError('Enter valid amounts');
      return;
    }
    if (min !== null && max !== null && min > max) {
      setPriceError('Minimum must be less than maximum');
      return;
    }
    setPriceError('');
    onChange({ minPrice: min, maxPrice: max });
  };

  const bracketActive = (b) => String(b.min ?? '') === (current.minPrice || '') && String(b.max ?? '') === (current.maxPrice || '');

  return (
    <aside className={`filters card ${open ? 'is-open' : ''}`} aria-label="Product filters">
      <div className="filters-head">
        <h2>Filters</h2>
        <button className="icon-btn filters-close" onClick={onClose} aria-label="Close filters">
          <CloseIcon />
        </button>
      </div>

      <div className="filter-group">
        <h3>Category</h3>
        <ul className="filter-list">
          <li>
            <label className="filter-option">
              <input type="radio" name="category" checked={!current.category} onChange={() => onChange({ category: null })} />
              All categories
            </label>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <label className="filter-option">
                <input type="radio" name="category" checked={current.category === c.slug} onChange={() => onChange({ category: c.slug })} />
                <span>{c.name}</span>
                <span className="filter-count">{c.productCount}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="filter-group">
        <h3>Price</h3>
        <ul className="filter-list">
          {PRICE_BRACKETS.map((b) => (
            <li key={b.label}>
              <button
                type="button"
                className={`filter-link ${bracketActive(b) ? 'is-active' : ''}`}
                onClick={() => onChange({ minPrice: b.min ?? null, maxPrice: b.max ?? null })}
              >
                {b.label}
              </button>
            </li>
          ))}
        </ul>
        <form className="price-form" onSubmit={applyPrice}>
          <label className="sr-only" htmlFor="minPrice">Minimum price</label>
          <input id="minPrice" type="number" min="0" inputMode="numeric" placeholder="₹ Min" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
          <span aria-hidden="true">–</span>
          <label className="sr-only" htmlFor="maxPrice">Maximum price</label>
          <input id="maxPrice" type="number" min="0" inputMode="numeric" placeholder="₹ Max" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          <button className="btn btn-outline btn-sm" type="submit">Go</button>
        </form>
        {priceError && <p className="field-error">{priceError}</p>}
      </div>

      <div className="filter-group">
        <h3>Customer rating</h3>
        <ul className="filter-list">
          {RATING_OPTIONS.map((r) => (
            <li key={r}>
              <button
                type="button"
                className={`filter-link rating-link ${current.rating === String(r) ? 'is-active' : ''}`}
                onClick={() => onChange({ rating: current.rating === String(r) ? null : r })}
                aria-pressed={current.rating === String(r)}
              >
                <span className="rating-stars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <StarIcon key={i} size={15} filled={i <= r} />
                  ))}
                </span>
                {r}★ &amp; up
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="filter-group">
        <h3>Availability &amp; offers</h3>
        <label className="filter-option">
          <input type="checkbox" checked={current.inStock === 'true'} onChange={(e) => onChange({ inStock: e.target.checked ? 'true' : null })} />
          In stock only
        </label>
        <label className="filter-option">
          <input type="checkbox" checked={current.deals === 'true'} onChange={(e) => onChange({ deals: e.target.checked ? 'true' : null })} />
          Today's deals
        </label>
        <label className="filter-option">
          <input type="checkbox" checked={current.bestsellers === 'true'} onChange={(e) => onChange({ bestsellers: e.target.checked ? 'true' : null })} />
          Best sellers
        </label>
      </div>

      <div className="filters-foot">
        <button className="btn btn-primary btn-block" onClick={onClose}>
          Show {total ?? ''} result{total === 1 ? '' : 's'}
        </button>
      </div>
    </aside>
  );
}
