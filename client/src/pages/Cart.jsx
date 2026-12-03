import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SafeImage from '../components/SafeImage';
import PriceSummary from '../components/cart/PriceSummary';
import { EmptyState } from '../components/StatusStates';
import { CartIcon, TrashIcon, MinusIcon, PlusIcon, HeartIcon, ShieldIcon } from '../components/Icons';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatPrice, MAX_QTY_PER_ITEM } from '../utils/format';

const discountOf = (i) => (i.mrp > i.price ? Math.round(((i.mrp - i.price) / i.mrp) * 100) : 0);

export default function Cart() {
  const { items, updateQty, removeFromCart, clearCart, totals, isServerCart, isLoaded } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(null);

  if (!isLoaded) {
    return (
      <div className="container page">
        <div className="spinner" aria-label="Loading your cart" />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="container page">
        <EmptyState
          icon={<CartIcon />}
          title="Your Shopera cart is empty"
          message="Browse today's deals or explore categories to find something you'll love."
          action={
            <div className="state-actions">
              <Link to="/products?deals=true" className="btn btn-primary">Shop today's deals</Link>
              <Link to="/wishlist" className="btn btn-outline">View wishlist</Link>
            </div>
          }
        />
      </div>
    );
  }

  const unavailable = items.some((i) => i.available === false || i.stock <= 0);
  const run = async (slug, fn) => {
    setBusy(slug);
    await fn();
    setBusy(null);
  };

  return (
    <div className="container page">
      <div className="listing-head">
        <div>
          <h1 className="page-title">Shopping cart</h1>
          <p className="page-sub">
            {totals.itemCount} item{totals.itemCount === 1 ? '' : 's'}
            {isServerCart ? ' · Saved to your account' : ' · Saved in this browser'}
          </p>
        </div>
        {confirmClear ? (
          <div className="confirm-inline">
            <span>Remove all items?</span>
            <button className="btn btn-sm btn-coral" onClick={async () => { await clearCart(); setConfirmClear(false); }}>Yes, clear cart</button>
            <button className="btn btn-sm btn-outline" onClick={() => setConfirmClear(false)}>Keep items</button>
          </div>
        ) : (
          <button className="link-btn danger" onClick={() => setConfirmClear(true)}>
            <TrashIcon size={16} /> Clear cart
          </button>
        )}
      </div>

      {!isServerCart && (
        <div className="info-banner">
          Your cart is saved in this browser. <Link to="/login" state={{ from: '/cart' }}>Sign in</Link> to keep it in your account and check out.
        </div>
      )}

      <div className="cart-layout">
        <ul className="cart-list card">
          {items.map((item) => {
            const max = item.maxQty ?? Math.min(item.stock, MAX_QTY_PER_ITEM);
            const off = discountOf(item);
            const wished = isWishlisted(item.slug);
            return (
              <li key={item.slug} className={`cart-item ${busy === item.slug ? 'is-busy' : ''}`}>
                <Link to={`/product/${item.slug}`} className="cart-thumb">
                  <SafeImage src={item.image} alt={item.name} />
                </Link>
                <div className="cart-info">
                  <span className="pc-brand">{item.brand}</span>
                  <Link to={`/product/${item.slug}`} className="cart-name">{item.name}</Link>
                  <div className="pc-price">
                    <strong>{formatPrice(item.price)}</strong>
                    {item.mrp > item.price && <s>{formatPrice(item.mrp)}</s>}
                    {off > 0 && <span className="off-badge">{off}% off</span>}
                  </div>
                  <span className="unit-note">Unit price</span>
                  <div className="cart-controls">
                    <div className="qty-stepper sm" role="group" aria-label={`Quantity of ${item.name}`}>
                      <button onClick={() => run(item.slug, () => updateQty(item.slug, item.qty - 1))} disabled={item.qty <= 1 || busy === item.slug} aria-label={`Decrease quantity of ${item.name}`}>
                        <MinusIcon size={15} />
                      </button>
                      <span aria-live="polite">{item.qty}</span>
                      <button onClick={() => run(item.slug, () => updateQty(item.slug, item.qty + 1))} disabled={item.qty >= max || busy === item.slug} aria-label={`Increase quantity of ${item.name}`}>
                        <PlusIcon size={15} />
                      </button>
                    </div>
                    <button className="link-btn" onClick={() => run(item.slug, () => removeFromCart(item.slug))}>
                      <TrashIcon size={16} /> Remove
                    </button>
                    {!wished && (
                      <button
                        className="link-btn"
                        onClick={() => run(item.slug, async () => {
                          await toggleWishlist({ ...item, images: [item.image] }, { silent: true });
                          await removeFromCart(item.slug);
                        })}
                      >
                        <HeartIcon size={16} /> Save for later
                      </button>
                    )}
                  </div>
                  {item.available === false && <p className="field-error">Only {item.stock} left - please reduce the quantity</p>}
                  {item.qty >= max && item.available !== false && <p className="pd-note">Maximum quantity for this item reached</p>}
                </div>
                <strong className="cart-line-total">{formatPrice(item.price * item.qty)}</strong>
              </li>
            );
          })}
        </ul>

        <aside className="cart-summary card">
          <PriceSummary totals={totals}>
            <button className="btn btn-coral btn-block" disabled={unavailable} onClick={() => navigate('/checkout')}>
              Proceed to Checkout
            </button>
            {unavailable && <p className="field-error">Fix the highlighted items to continue.</p>}
            <p className="pd-secure"><ShieldIcon size={16} /> Prices and stock are re-checked on our server when you order.</p>
          </PriceSummary>
        </aside>
      </div>
    </div>
  );
}
