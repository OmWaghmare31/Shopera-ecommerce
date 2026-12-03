import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SafeImage from './SafeImage';
import Rating from './Rating';
import { HeartIcon, CartIcon, CheckIcon } from './Icons';
import { formatPrice, stockStatus } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

/** Reusable product tile used by grids, rails and the wishlist. */
export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const { addToCart, isInCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [adding, setAdding] = useState(false);

  const url = `/product/${product.slug}`;
  const wished = isWishlisted(product.slug);
  const inCart = isInCart(product.slug);
  const status = stockStatus(product.stock);
  const image = product.images?.[0] || product.image;

  const handleAdd = async () => {
    setAdding(true);
    await addToCart(product, 1);
    setAdding(false);
  };

  return (
    <article className="product-card card">
      <div className="pc-media">
        <Link to={url} tabIndex={-1} aria-hidden="true">
          <SafeImage src={image} alt={product.name} className="pc-img" />
        </Link>
        {product.discountPercent > 0 && <span className="pc-badge">{product.discountPercent}% off</span>}
        <button
          className={`pc-wish ${wished ? 'is-active' : ''}`}
          onClick={() => toggleWishlist(product)}
          aria-pressed={wished}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        >
          <HeartIcon size={18} filled={wished} />
        </button>
        {status.key === 'out' && <span className="pc-oos">Out of Stock</span>}
      </div>

      <div className="pc-body">
        <span className="pc-brand">{product.brand}</span>
        <Link to={url} className="pc-name" title={product.name}>
          {product.name}
        </Link>
        <Rating value={product.rating} count={product.numRatings} />

        <div className="pc-price">
          <strong>{formatPrice(product.price)}</strong>
          {product.mrp > product.price && <s>{formatPrice(product.mrp)}</s>}
          {product.discountPercent > 0 && <span className="pc-save">{product.discountPercent}% off</span>}
        </div>
        <p className={`stock-pill stock-${status.key}`}>
          <span className="stock-dot" aria-hidden="true" />
          {status.label}
          {status.detail && <span className="stock-detail"> · {status.detail}</span>}
        </p>

        {inCart ? (
          <button className="btn btn-outline btn-sm btn-block" onClick={() => navigate('/cart')}>
            <CheckIcon size={16} /> In cart · View
          </button>
        ) : (
          <button className="btn btn-primary btn-sm btn-block" onClick={handleAdd} disabled={status.key === 'out' || adding}>
            <CartIcon size={16} /> {status.key === 'out' ? 'Unavailable' : adding ? 'Adding…' : 'Add to Cart'}
          </button>
        )}
      </div>
    </article>
  );
}
