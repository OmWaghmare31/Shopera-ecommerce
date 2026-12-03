import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '../components/Header';
import NavBar from '../components/NavBar';
import MenuDrawer from '../components/MenuDrawer';
import Footer from '../components/Footer';
import useFetch from '../hooks/useFetch';
import { catalogService } from '../services/catalogService';
import '../styles/layout.css';

/** Page shell shared by every storefront page: header, nav, content, footer. */
export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, search } = useLocation();
  const { data: categories } = useFetch(() => catalogService.getCategories(), []);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  // Scroll to the top whenever the page changes.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);

  const cats = categories || [];

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header categories={cats} onOpenMenu={openMenu} />
      <NavBar onOpenMenu={openMenu} />
      <MenuDrawer open={menuOpen} onClose={closeMenu} categories={cats} />
      <main id="main" className="app-main">
        <Outlet />
      </main>
      <Footer categories={cats} />
    </div>
  );
}
