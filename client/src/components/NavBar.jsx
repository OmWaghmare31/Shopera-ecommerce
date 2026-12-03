import { NavLink, useLocation } from 'react-router-dom';
import { MenuIcon, BoltIcon, DashboardIcon } from './Icons';
import { useAuth } from '../context/AuthContext';

// Quick links shown in the strip under the header. Category links point at
// the category listing page (/category/:slug).
const QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'All Products', to: '/products' },
  { label: "Today's Deals", to: '/products?deals=true', highlight: true },
  { label: 'Electronics', to: '/category/electronics' },
  { label: 'Mobiles', to: '/category/smartphones-accessories' },
  { label: 'Laptops', to: '/category/laptops-computers' },
  { label: 'Fashion', to: '/category/fashion-clothing' },
  { label: 'Home & Kitchen', to: '/category/home-kitchen' },
  { label: 'Books', to: '/category/books-stationery' },
  { label: 'Beauty', to: '/category/beauty-personal-care' },
  { label: 'Sports', to: '/category/sports-fitness' },
  { label: 'Toys & Games', to: '/category/toys-games' },
  { label: 'Grocery', to: '/category/grocery-daily-essentials' },
  { label: 'Best Sellers', to: '/products?bestsellers=true' },
  { label: 'New Arrivals', to: '/products?sort=newest' },
];

export default function NavBar({ onOpenMenu }) {
  const { pathname, search } = useLocation();
  const current = pathname + search;
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <nav className="nav-strip" aria-label="Categories">
      <div className="container nav-inner">
        <button className="nav-all" onClick={onOpenMenu}>
          <MenuIcon size={20} /> All
        </button>
        <ul className="nav-links">
          {/* Shown only to administrators; the API enforces the role either way. */}
          {isAdmin && (
            <li>
              <NavLink to="/admin" className={`nav-link nav-admin ${pathname.startsWith('/admin') ? 'is-active' : ''}`}>
                <DashboardIcon size={15} /> Admin Dashboard
              </NavLink>
            </li>
          )}
          {QUICK_LINKS.map((link) => (
            <li key={link.label}>
              <NavLink
                to={link.to}
                className={`nav-link ${link.highlight ? 'is-deal' : ''} ${current === link.to ? 'is-active' : ''}`}
              >
                {link.highlight && <BoltIcon size={15} />}
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
