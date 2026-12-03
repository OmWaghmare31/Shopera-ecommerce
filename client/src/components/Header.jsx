import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from './Logo';
import LocationPicker from './LocationPicker';
import AccountMenu from './AccountMenu';
import { SearchIcon, CartIcon, HeartIcon, BoxIcon, MenuIcon } from './Icons';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';

export default function Header({ categories, onOpenMenu }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  // Category comes from /category/:slug (or a legacy ?category= link).
  const routeCategory = decodeURIComponent(pathname.match(/^\/category\/([^/]+)/)?.[1] || '') || params.get('category') || '';
  const { totals } = useCart();
  const { count: wishlistCount } = useWishlist();

  // Keep the search box in sync with the URL (e.g. after browser back).
  const [query, setQuery] = useState(params.get('q') || '');
  const [category, setCategory] = useState(routeCategory);
  const inputRef = useRef(null);

  useEffect(() => {
    setQuery(params.get('q') || '');
    setCategory(routeCategory);
  }, [params, routeCategory]);

  const handleSearch = (e) => {
    e.preventDefault();
    const search = new URLSearchParams();
    if (query.trim()) search.set('q', query.trim());
    const qs = search.toString();
    navigate(`${category ? `/category/${category}` : '/products'}${qs ? `?${qs}` : ''}`);
    inputRef.current?.blur();
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <button className="icon-btn menu-btn" onClick={onOpenMenu} aria-label="Open menu">
          <MenuIcon />
        </button>

        <Logo tagline />

        <LocationPicker />

        <form className="search" onSubmit={handleSearch} role="search">
          <label className="sr-only" htmlFor="search-category">
            Search in category
          </label>
          <select
            id="search-category"
            className="search-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="search-input">
            Search Shopera
          </label>
          <input
            id="search-input"
            ref={inputRef}
            className="search-input"
            type="search"
            placeholder="Search products, brands and categories"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
          <button className="search-btn" type="submit" aria-label="Search">
            <SearchIcon />
          </button>
        </form>

        <nav className="header-actions" aria-label="Account">
          <AccountMenu />
          <Link to="/orders" className="header-action hide-sm">
            <BoxIcon />
            <span className="action-text">
              <small>Returns</small>
              <strong>&amp; Orders</strong>
            </span>
          </Link>
          <Link to="/wishlist" className="header-action icon-only" aria-label={`Wishlist, ${wishlistCount} items`}>
            <span className="badge-wrap">
              <HeartIcon />
              {wishlistCount > 0 && <span className="count-badge">{wishlistCount}</span>}
            </span>
          </Link>
          <Link to="/cart" className="header-action cart-action" aria-label={`Cart, ${totals.itemCount} items`}>
            <span className="badge-wrap">
              <CartIcon size={26} />
              <span className="count-badge coral">{totals.itemCount}</span>
            </span>
            <strong className="action-text cart-label">Cart</strong>
          </Link>
        </nav>
      </div>
    </header>
  );
}
