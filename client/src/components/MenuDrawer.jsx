import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CloseIcon, UserIcon, ChevronRight } from './Icons';
import SafeImage from './SafeImage';
import { useAuth } from '../context/AuthContext';

/** Slide-in side menu ("All") listing every category plus account links. */
export default function MenuDrawer({ open, onClose, categories }) {
  const { user, logout } = useAuth();
  // Lock page scroll and allow Escape to close while open.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  return (
    <div className={`drawer-root ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Main menu">
        <div className="drawer-head">
          <UserIcon />
          {user ? (
            <span>Hello, {user.name.split(' ')[0]}</span>
          ) : (
            <Link to="/login" onClick={onClose}>
              Hello, sign in
            </Link>
          )}
          <button className="icon-btn" onClick={onClose} aria-label="Close menu">
            <CloseIcon />
          </button>
        </div>

        <div className="drawer-body">
          <h4>Shop by category</h4>
          <ul>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`} onClick={onClose} className="drawer-cat">
                  <SafeImage src={c.image} alt="" />
                  <span>{c.name}</span>
                  <ChevronRight size={18} />
                </Link>
              </li>
            ))}
          </ul>

          <h4>Highlights</h4>
          <ul className="drawer-plain">
            <li><Link to="/products?deals=true" onClick={onClose}>Today's Deals</Link></li>
            <li><Link to="/products?bestsellers=true" onClick={onClose}>Best Sellers</Link></li>
            <li><Link to="/products?sort=newest" onClick={onClose}>New Arrivals</Link></li>
            <li><Link to="/" onClick={onClose}>Home</Link></li>
            <li><Link to="/products" onClick={onClose}>All products</Link></li>
          </ul>

          <h4>Your account</h4>
          <ul className="drawer-plain">
            {user?.role === 'admin' && <li><Link to="/admin" onClick={onClose}><strong>Admin Dashboard</strong></Link></li>}
            {user && <li><Link to="/profile" onClick={onClose}>Your profile</Link></li>}
            <li><Link to="/orders" onClick={onClose}>Your orders</Link></li>
            <li><Link to="/wishlist" onClick={onClose}>Your wishlist</Link></li>
            <li><Link to="/cart" onClick={onClose}>Your cart</Link></li>
            {user ? (
              <li><button className="drawer-link-btn" onClick={() => { logout(); onClose(); }}>Sign out</button></li>
            ) : (
              <>
                <li><Link to="/login" onClick={onClose}>Sign in</Link></li>
                <li><Link to="/register" onClick={onClose}>Create an account</Link></li>
              </>
            )}
          </ul>

          <h4>Help</h4>
          <ul className="drawer-plain">
            <li><Link to="/help" onClick={onClose}>Help centre</Link></li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
