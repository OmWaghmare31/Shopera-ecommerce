import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { UserIcon, ChevronDown, BoxIcon, HeartIcon, CartIcon, LogOutIcon, DashboardIcon } from './Icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

/** "Hello, sign in" link for guests; account dropdown for signed-in users. */
export default function AccountMenu() {
  const { user, isAuthenticated, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isAuthenticated) {
    return (
      <Link to="/login" state={{ from: location.pathname + location.search }} className="header-action">
        <UserIcon />
        <span className="action-text">
          <small>Hello, sign in</small>
          <strong>Login / Register</strong>
        </span>
      </Link>
    );
  }

  const first = user.name.split(' ')[0];
  const signOut = () => {
    logout();
    toast.show('You have been signed out', { type: 'info' });
    navigate('/');
  };

  return (
    <div className="account-menu" ref={ref}>
      <button className="header-action" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <span className="avatar" aria-hidden="true">{first[0]?.toUpperCase()}</span>
        <span className="action-text">
          <small>Hello, {first}</small>
          <strong>
            Account <ChevronDown size={14} />
          </strong>
        </span>
      </button>
      {open && (
        <div className="account-dropdown card" role="menu">
          <div className="account-head">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          {user.role === 'admin' && (
            <Link role="menuitem" to="/admin" className="menu-admin-link"><DashboardIcon size={18} /> Admin Dashboard</Link>
          )}
          <Link role="menuitem" to="/profile"><UserIcon size={18} /> Your profile &amp; addresses</Link>
          <Link role="menuitem" to="/orders"><BoxIcon size={18} /> Your orders</Link>
          <Link role="menuitem" to="/wishlist"><HeartIcon size={18} /> Your wishlist</Link>
          <Link role="menuitem" to="/cart"><CartIcon size={18} /> Your cart</Link>
          <button role="menuitem" onClick={signOut}><LogOutIcon size={18} /> Sign out</button>
        </div>
      )}
    </div>
  );
}
