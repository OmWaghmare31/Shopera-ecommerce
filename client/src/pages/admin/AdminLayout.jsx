import { Suspense, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  DashboardIcon, BoxIcon, CategoryIcon, InventoryIcon, OrdersIcon, UsersIcon, StarLineIcon,
} from '../../components/Icons';
import { useAuth } from '../../context/AuthContext';
import '../../styles/admin.css';

const SECTIONS = [
  { to: '/admin', label: 'Overview', icon: DashboardIcon, end: true },
  { to: '/admin/products', label: 'Products', icon: BoxIcon },
  { to: '/admin/categories', label: 'Categories', icon: CategoryIcon },
  { to: '/admin/inventory', label: 'Inventory', icon: InventoryIcon },
  { to: '/admin/orders', label: 'Orders', icon: OrdersIcon },
  { to: '/admin/customers', label: 'Customers', icon: UsersIcon },
  { to: '/admin/reviews', label: 'Reviews', icon: StarLineIcon },
];

/** Admin shell: sidebar navigation (a scrollable tab strip on small screens) + the active section. */
export default function AdminLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navRef = useRef(null);

  // On small screens the sidebar is a horizontal tab strip: keep the active tab in view.
  useEffect(() => {
    const centre = () => {
      const nav = navRef.current;
      const active = nav?.querySelector('.admin-nav-link.is-active');
      if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
      const offset = active.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
      nav.scrollLeft = offset - (nav.clientWidth - active.offsetWidth) / 2; // instant: a smooth scroll is cancelled by the page's scroll-to-top
    };
    const timer = setTimeout(centre, 120); // after the lazily loaded admin styles have applied
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div className="container admin-shell">
      <aside className="admin-sidebar card" aria-label="Admin sections">
        <div className="admin-brand">
          <span className="admin-brand-badge">Admin</span>
          <strong>Shopera Console</strong>
          <small>Signed in as {user?.name}</small>
        </div>
        <nav className="admin-nav" ref={navRef}>
          {SECTIONS.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-nav-link ${isActive ? 'is-active' : ''}`}>
              <Icon size={18} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <section className="admin-main">
        {/* Sections load on demand; the sidebar stays on screen meanwhile. */}
        <Suspense fallback={<div className="admin-loading" aria-label="Loading section"><div className="spinner" /></div>}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  );
}
