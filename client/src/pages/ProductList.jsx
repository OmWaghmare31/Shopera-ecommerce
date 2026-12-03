import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import FilterPanel, { PRICE_BRACKETS } from '../components/listing/FilterPanel';
import Pagination from '../components/listing/Pagination';
import { ProductGridSkeleton, ErrorState, EmptyState } from '../components/StatusStates';
import { SearchIcon, FilterIcon, CloseIcon } from '../components/Icons';
import useFetch from '../hooks/useFetch';
import { catalogService } from '../services/catalogService';
import { formatPrice } from '../utils/format';

const PAGE_SIZE = 24;
const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'popular', label: 'Popularity' },
  { value: 'newest', label: 'Newest Arrivals' },
];
// Query params that are filters (everything except sort/page).
const FILTER_KEYS = ['q', 'minPrice', 'maxPrice', 'rating', 'inStock', 'deals', 'bestsellers', 'featured'];

/**
 * Product listing for /products and /category/:slug.
 * Every filter, the sort order and the page number live in the URL, so results
 * can be shared, bookmarked and navigated with the browser's back button.
 */
export default function ProductList() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const legacyCategory = !slug && params.get('category');
  const category = slug || '';
  const queryString = params.toString();
  const sort = params.get('sort') || 'featured';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { data, loading, error, retry } = useFetch(
    () =>
      catalogService.getProducts({
        ...Object.fromEntries(new URLSearchParams(queryString)),
        ...(category && { category }),
        sort,
        page,
        limit: PAGE_SIZE,
      }),
    [queryString, category]
  );
  const { data: categories } = useFetch(() => catalogService.getCategories(), []);

  // Lock page scroll while the mobile filter drawer is open.
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);
  useEffect(() => setDrawerOpen(false), [pathname]);

  // Old "/products?category=x" links -> canonical "/category/x".
  if (legacyCategory) {
    const rest = new URLSearchParams(params);
    rest.delete('category');
    const qs = rest.toString();
    return <Navigate to={`/category/${legacyCategory}${qs ? `?${qs}` : ''}`} replace />;
  }

  /** Applies { key: value | null } to the URL. Any filter change goes back to page 1. */
  const update = (changes) => {
    const next = new URLSearchParams(params);
    let nextCategory = category;
    Object.entries(changes).forEach(([key, value]) => {
      if (key === 'category') nextCategory = value || '';
      else if (value === null || value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    });
    if (!('page' in changes)) next.delete('page');
    const qs = next.toString();
    navigate(`${nextCategory ? `/category/${nextCategory}` : '/products'}${qs ? `?${qs}` : ''}`);
  };

  const current = { ...Object.fromEntries(params), category };
  const categoryInfo = categories?.find((c) => c.slug === category);
  const q = params.get('q');

  // Active filter pills
  const pills = [];
  if (q) pills.push({ key: 'q', label: `"${q}"`, clear: { q: null } });
  if (category) pills.push({ key: 'category', label: categoryInfo?.name || category, clear: { category: null } });
  if (current.minPrice || current.maxPrice) {
    const bracket = PRICE_BRACKETS.find((b) => String(b.min ?? '') === (current.minPrice || '') && String(b.max ?? '') === (current.maxPrice || ''));
    const label = bracket
      ? bracket.label
      : current.minPrice && current.maxPrice
        ? `${formatPrice(current.minPrice)} – ${formatPrice(current.maxPrice)}`
        : current.minPrice
          ? `From ${formatPrice(current.minPrice)}`
          : `Up to ${formatPrice(current.maxPrice)}`;
    pills.push({ key: 'price', label, clear: { minPrice: null, maxPrice: null } });
  }
  if (current.rating) pills.push({ key: 'rating', label: `${current.rating}★ & up`, clear: { rating: null } });
  if (current.inStock === 'true') pills.push({ key: 'inStock', label: 'In stock only', clear: { inStock: null } });
  if (current.deals === 'true') pills.push({ key: 'deals', label: "Today's deals", clear: { deals: null } });
  if (current.bestsellers === 'true') pills.push({ key: 'bestsellers', label: 'Best sellers', clear: { bestsellers: null } });
  if (current.featured === 'true') pills.push({ key: 'featured', label: 'Featured', clear: { featured: null } });

  const hasFilters = Boolean(category) || FILTER_KEYS.some((k) => params.get(k));
  const clearAll = () => navigate('/products');

  let title = 'All products';
  if (params.get('deals')) title = "Today's deals";
  else if (params.get('bestsellers')) title = 'Best sellers';
  else if (params.get('featured')) title = 'Featured products';
  else if (sort === 'newest' && !hasFilters) title = 'New arrivals';
  if (categoryInfo) title = categoryInfo.name;
  if (q) title = `Results for "${q}"`;

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span>
        {categoryInfo ? (
          <>
            <Link to="/products">Products</Link> <span>/</span> <span className="crumb-current">{categoryInfo.name}</span>
          </>
        ) : (
          <span className="crumb-current">Products</span>
        )}
      </nav>

      <div className="listing-head">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-sub" aria-live="polite">
            {loading
              ? 'Loading products…'
              : data
                ? `${data.total} result${data.total === 1 ? '' : 's'}${q && categoryInfo ? ` in ${categoryInfo.name}` : ''}`
                : ''}
            {categoryInfo?.description && !q ? ` · ${categoryInfo.description}` : ''}
          </p>
        </div>
        <div className="listing-tools">
          <button className="btn btn-outline btn-sm filters-toggle" onClick={() => setDrawerOpen(true)}>
            <FilterIcon size={16} /> Filters{pills.length ? ` (${pills.length})` : ''}
          </button>
          <label className="sort-select">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? null : e.target.value })}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {pills.length > 0 && (
        <div className="filter-pills" aria-label="Active filters">
          {pills.map((p) => (
            <button key={p.key} className="filter-pill" onClick={() => update(p.clear)} aria-label={`Remove filter ${p.label}`}>
              {p.label} <CloseIcon size={14} />
            </button>
          ))}
          <button className="link-btn clear-all" onClick={clearAll}>Clear all filters</button>
        </div>
      )}

      <div className="listing-layout">
        <div className={`filters-backdrop ${drawerOpen ? 'is-open' : ''}`} onClick={() => setDrawerOpen(false)} aria-hidden="true" />
        <FilterPanel
          categories={categories || []}
          current={current}
          onChange={update}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          total={data?.total}
        />

        <div className="listing-results">
          {loading && <ProductGridSkeleton count={8} />}
          {error && <ErrorState message={error} onRetry={retry} />}
          {data && data.total === 0 && (
            <EmptyState
              icon={<SearchIcon />}
              title="No products match these filters"
              message="Try removing a filter, widening the price range or searching for something else."
              action={
                hasFilters ? (
                  <button className="btn btn-primary" onClick={clearAll}>Clear all filters</button>
                ) : (
                  <Link to="/" className="btn btn-primary">Back to home</Link>
                )
              }
            />
          )}
          {data && data.total > 0 && (
            <>
              <div className="product-grid">
                {data.data.map((p) => (
                  <ProductCard key={p.slug} product={p} />
                ))}
              </div>
              <Pagination page={data.page} pages={data.pages} onPage={(n) => update({ page: n > 1 ? n : null })} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
