import Logo from '../../components/Logo';
import { ShieldIcon, TruckIcon, HeartIcon } from '../../components/Icons';

/** Two-column card used by the Login and Register pages. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="container page auth-page">
      <div className="auth-card card">
        <aside className="auth-aside">
          <Logo />
          <p className="auth-tagline">Everything you need, all in one place.</p>
          <ul>
            <li><HeartIcon size={18} /> Save your wishlist across devices</li>
            <li><TruckIcon size={18} /> Keep your cart ready for checkout</li>
            <li><ShieldIcon size={18} /> Passwords are hashed - never stored in plain text</li>
          </ul>
        </aside>
        <section className="auth-main">
          <h1>{title}</h1>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </section>
      </div>
    </div>
  );
}
