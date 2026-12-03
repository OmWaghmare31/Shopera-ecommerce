import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Rating from '../components/Rating';
import ProductRail from '../components/ProductRail';
import ImageGallery from '../components/product/ImageGallery';
import Reviews from '../components/product/Reviews';
import { ErrorState, EmptyState } from '../components/StatusStates';
import { HeartIcon, TruckIcon, ShieldIcon, ReturnIcon, MinusIcon, PlusIcon, CartIcon, BoltIcon, SearchIcon } from '../components/Icons';
import useFetch from '../hooks/useFetch';
import { catalogService } from '../services/catalogService';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatPrice, formatCount, FREE_DELIVERY_THRESHOLD, MAX_QTY_PER_ITEM, stockStatus } from '../utils/format';

function DetailSkeleton() {
  return (
    <div className="container page" aria-busy="true">
      <div className="skeleton" style={{ height: 14, width: 260, marginBottom: 18 }} />
      <div className="pd-layout">
        <div className="skeleton" style={{ aspectRatio: '1 / 1' }} />
        <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
          <div className="skeleton" style={{ height: 14, width: '30%' }} />
          <div className="skeleton" style={{ height: 30 }} />
          <div className="skeleton" style={{ height: 18, width: '50%' }} />
          <div className="skeleton" style={{ height: 40, width: '40%' }} />
          <div className="skeleton" style={{ height: 80 }} />
        </div>
        <div className="skeleton" style={{ height: 320 }} />
      </div>
    </div>
  );
}

/** Product details: /product/:id (accepts a MongoDB id or the product slug). */
export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, qtyInCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [liveRating, setLiveRating] = useState(null); // updated when a review is posted

  const { data, loading, error, retry } = useFetch(() => catalogService.getProduct(id), [id]);

  useEffect(() => {
    setQty(1);
    setLiveRating(null);
  }, [id]);

  if (loading) return <DetailSkeleton />;
  if (error) {
    const notFound = /not found/i.test(error);
    return (
      <div className="container page">
        {notFound ? (
          <EmptyState
            icon={<SearchIcon />}
            title="We couldn't find that product"
            message="It may have been removed or the link is incorrect."
            action={<Link to="/products" className="btn btn-primary">Browse all products</Link>}
          />
        ) : (
          <ErrorState message={error} onRetry={retry} />
        )}
      </div>
    );
  }

  const product = data.data;
  const rating = liveRating || { rating: product.rating, numRatings: product.numRatings };
  const status = stockStatus(product.stock);
  const inCartQty = qtyInCart(product.slug);
  const maxQty = Math.max(0, Math.min(product.stock, MAX_QTY_PER_ITEM) - inCartQty); // what can still be added
  const wished = isWishlisted(product.slug);
  const specs = Object.entries(product.specifications || {});
  const safeQty = Math.min(qty, Math.max(1, maxQty));

  const handleAdd = async () => {
    setBusy(true);
    const ok = await addToCart(product, safeQty);
    setBusy(false);
    if (ok) setQty(1);
  };
  // Adds the chosen quantity, then goes straight to checkout (sign-in is requested there if needed).
  const handleBuyNow = async () => {
    setBusy(true);
    const ok = maxQty > 0 ? await addToCart(product, safeQty) : true;
    setBusy(false);
    if (ok) navigate('/checkout');
  };

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/products">Products</Link> <span>/</span>
        <Link to={`/category/${product.category}`}>{product.categoryName}</Link>
        <span>/</span> <span className="crumb-current">{product.name}</span>
      </nav>

      <div className="pd-layout">
        <ImageGallery
          images={product.images}
          alt={product.name}
          badge={product.discountPercent > 0 && <span className="pc-badge">{product.discountPercent}% off</span>}
        />

        <div className="pd-info">
          <span className="pc-brand">{product.brand}</span>
          <h1 className="pd-title">{product.name}</h1>
          <a href="#reviews" className="pd-rating-link">
            <Rating value={rating.rating} size={17} />
            <span>{formatCount(rating.numRatings)} rating{rating.numRatings === 1 ? '' : 's'}</span>
          </a>

          <div className="pd-price">
            {product.discountPercent > 0 && <span className="pd-off">-{product.discountPercent}%</span>}
            <strong>{formatPrice(product.price)}</strong>
          </div>
          {product.mrp > product.price && (
            <p className="pd-mrp">
              M.R.P.: <s>{formatPrice(product.mrp)}</s> · You save {formatPrice(product.mrp - product.price)} · Inclusive of all taxes
            </p>
          )}

          <p className={`stock-pill stock-${status.key} lg`}>
            <span className="stock-dot" aria-hidden="true" />
            {status.label}
            {status.detail && <span className="stock-detail"> · {status.detail}</span>}
          </p>

          {product.shortDescription && <p className="pd-short">{product.shortDescription}</p>}

          {product.highlights?.length > 0 && (
            <>
              <h2 className="pd-subhead">Highlights</h2>
              <ul className="pd-highlights">
                {product.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </>
          )}
        </div>

        <aside className="pd-buy card">
          <strong className="pd-buy-price">{formatPrice(product.price)}</strong>
          <p className="pd-delivery">
            <TruckIcon size={18} />
            {product.price >= FREE_DELIVERY_THRESHOLD ? 'FREE delivery' : `FREE delivery on orders over ${formatPrice(FREE_DELIVERY_THRESHOLD)}`}
          </p>
          <p className={`stock-pill stock-${status.key}`}>
            <span className="stock-dot" aria-hidden="true" />
            {status.label}
          </p>

          {product.stock > 0 && (
            <>
              <span className="qty-label" id="qty-label">Quantity</span>
              <div className="qty-stepper" role="group" aria-labelledby="qty-label">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={safeQty <= 1} aria-label="Decrease quantity">
                  <MinusIcon size={16} />
                </button>
                <span aria-live="polite">{safeQty}</span>
                <button onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={safeQty >= maxQty} aria-label="Increase quantity">
                  <PlusIcon size={16} />
                </button>
              </div>
              <p className="pd-note">
                {inCartQty > 0 ? `${inCartQty} already in your cart · ` : ''}
                Max {Math.min(product.stock, MAX_QTY_PER_ITEM)} per order
              </p>

              <button className="btn btn-primary btn-block" onClick={handleAdd} disabled={maxQty === 0 || busy}>
                <CartIcon size={18} /> {maxQty === 0 ? 'Max quantity in cart' : 'Add to Cart'}
              </button>
              <button className="btn btn-coral btn-block" onClick={handleBuyNow} disabled={busy}>
                <BoltIcon size={18} /> Buy Now
              </button>
            </>
          )}

          <button className={`btn btn-outline btn-block ${wished ? 'is-wished' : ''}`} onClick={() => toggleWishlist(product)} aria-pressed={wished}>
            <HeartIcon size={18} filled={wished} /> {wished ? 'In your wishlist' : 'Add to Wishlist'}
          </button>
          <ul className="pd-assurances">
            <li><ShieldIcon size={16} /> Secure transaction</li>
            <li><ReturnIcon size={16} /> Cancel before shipping</li>
          </ul>
        </aside>
      </div>

      <section className="section card pd-about">
        <h2>Product description</h2>
        <p className="pd-desc">{product.description}</p>
        {product.tags?.length > 0 && (
          <div className="pd-tags">
            {product.tags.map((t) => (
              <Link key={t} to={`/products?q=${encodeURIComponent(t)}`} className="tag-chip">#{t}</Link>
            ))}
          </div>
        )}
      </section>

      {specs.length > 0 && (
        <section className="section card pd-specs">
          <h2>Specifications</h2>
          <dl className="spec-grid">
            <div><dt>Brand</dt><dd>{product.brand}</dd></div>
            <div><dt>Category</dt><dd>{product.categoryName}</dd></div>
            {specs.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>
      )}

      <Reviews product={product} onSummary={setLiveRating} />

      {data.related?.length > 0 ? (
        <ProductRail title="Related products" subtitle={`More from ${product.categoryName}`} products={data.related} viewAllTo={`/category/${product.category}`} />
      ) : null}
    </div>
  );
}
