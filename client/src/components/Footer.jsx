import { Link } from 'react-router-dom';
import Logo from './Logo';
import { ArrowUpIcon, TruckIcon, ReturnIcon, ShieldIcon, HeadsetIcon } from './Icons';
import { useAuth } from '../context/AuthContext';

export default function Footer({ categories }) {
  const year = new Date().getFullYear();
  const { isAuthenticated } = useAuth();

  return (
    <footer className="site-footer">
      <button className="back-to-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        <ArrowUpIcon size={16} /> Back to top
      </button>

      <div className="container footer-grid footer-grid-5">
        <div className="footer-brand">
          <Logo tagline />
          <p>
            Shopera brings electronics, fashion, home, books, beauty, groceries, gifts and more together in one
            simple marketplace.
          </p>
          <ul className="footer-perks">
            <li><TruckIcon size={16} /> Free delivery over ₹499</li>
            <li><ShieldIcon size={16} /> Secure checkout</li>
          </ul>
        </div>

        <div>
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/products">All Products</Link></li>
            <li><Link to="/products?deals=true">Today's Deals</Link></li>
            <li><Link to="/products?bestsellers=true">Best Sellers</Link></li>
            <li><Link to="/products?sort=newest">New Arrivals</Link></li>
          </ul>
        </div>

        <div>
          <h4>Top Categories</h4>
          <ul>
            {categories.slice(0, 7).map((c) => (
              <li key={c.slug}>
                <Link to={`/category/${c.slug}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4>Customer Support</h4>
          <ul>
            <li><Link to="/help">Help Centre</Link></li>
            <li><Link to="/help#shipping">Shipping &amp; Delivery</Link></li>
            <li><Link to="/help#returns"><ReturnIcon size={14} /> Returns &amp; Cancellations</Link></li>
            <li><Link to="/help#payments">Payments</Link></li>
            <li><Link to="/help#contact"><HeadsetIcon size={14} /> Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h4>Your Account</h4>
          <ul>
            {!isAuthenticated && <li><Link to="/login">Sign in</Link></li>}
            {!isAuthenticated && <li><Link to="/register">Create account</Link></li>}
            <li><Link to="/orders">Your Orders</Link></li>
            <li><Link to="/wishlist">Your Wishlist</Link></li>
            <li><Link to="/cart">Your Cart</Link></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>© {year} Shopera. Portfolio project.</span>
          <span className="footer-note">
            Demo store: products, prices and ratings are sample data. Product photos are illustrative stock images from
            Unsplash. No real orders or payments are processed.
          </span>
        </div>
      </div>
    </footer>
  );
}
