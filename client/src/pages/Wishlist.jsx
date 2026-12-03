import { useState } from 'react';
import { Link } from 'react-router-dom';
import SafeImage from '../components/SafeImage';
import Rating from '../components/Rating';
import { EmptyState } from '../components/StatusStates';
import { HeartIcon, CartIcon, TrashIcon } from '../components/Icons';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPrice, stockStatus } from '../utils/format';

export default function Wishlist() {
  const { items, removeFromWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const moveToCart = async (p) => {
    setBusy(p.slug);
    const ok = await addToCart(p, 1);
    if (ok) {
      await removeFromWishlist(p.slug, { silent: true });
      toast.show(`Moved ${p.name} to your cart`, { action: { to: '/cart', label: 'View cart' } });
    }
    setBusy(null);
  };

  return (
    <div className="container page">
      <h1 className="page-title">Your wishlist</h1>
      <p className="page-sub">{items.length} saved item{items.length === 1 ? '' : 's'}</p>
      {!isAuthenticated && items.length > 0 && (
        <div className="info-banner">
          These items are saved in this browser. <Link to="/login" state={{ from: '/wishlist' }}>Sign in</Link> to keep them in your account.
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<HeartIcon />}
          title="Your wishlist is waiting"
          message="Tap the heart on any product to save it here - then move it to your cart when you're ready."
          action={
            <div className="state-actions">
              <Link to="/products" className="btn btn-primary">Discover products</Link>
              <Link to="/products?deals=true" className="btn btn-outline">See today's deals</Link>
            </div>
          }
        />
      ) : (
        <div className="product-grid">
          {items.map((p) => {
            const status = stockStatus(p.stock);
            const image = p.images?.[0] || p.image;
            return (
              <article key={p.slug} className={`product-card card wish-card ${busy === p.slug ? 'is-busy' : ''}`}>
                <div className="pc-media">
                  <Link to={`/product/${p.slug}`} tabIndex={-1} aria-hidden="true">
                    <SafeImage src={image} alt={p.name} className="pc-img" />
                  </Link>
                  {p.discountPercent > 0 && <span className="pc-badge">{p.discountPercent}% off</span>}
                  {status.key === 'out' && <span className="pc-oos">Out of Stock</span>}
                </div>
                <div className="pc-body">
                  <span className="pc-brand">{p.brand}</span>
                  <Link to={`/product/${p.slug}`} className="pc-name" title={p.name}>{p.name}</Link>
                  {p.rating !== undefined && <Rating value={p.rating} count={p.numRatings} />}
                  <div className="pc-price">
                    <strong>{formatPrice(p.price)}</strong>
                    {p.mrp > p.price && <s>{formatPrice(p.mrp)}</s>}
                  </div>
                  <p className={`stock-pill stock-${status.key}`}>
                    <span className="stock-dot" aria-hidden="true" />
                    {status.label}
                  </p>
                  <button className="btn btn-primary btn-sm btn-block" onClick={() => moveToCart(p)} disabled={status.key === 'out' || busy === p.slug}>
                    <CartIcon size={16} /> Move to Cart
                  </button>
                  <button className="btn btn-outline btn-sm btn-block" onClick={() => removeFromWishlist(p.slug)} disabled={busy === p.slug}>
                    <TrashIcon size={16} /> Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
