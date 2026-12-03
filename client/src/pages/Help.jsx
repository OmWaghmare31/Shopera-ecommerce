import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { TruckIcon, ReturnIcon, ShieldIcon, HeadsetIcon } from '../components/Icons';
import { formatPrice, FREE_DELIVERY_THRESHOLD, DELIVERY_CHARGE } from '../utils/format';

const SECTIONS = [
  {
    id: 'shipping',
    icon: TruckIcon,
    title: 'Shipping & Delivery',
    body: [
      `Delivery is free on orders of ${formatPrice(FREE_DELIVERY_THRESHOLD)} or more. Smaller orders have a flat ${formatPrice(DELIVERY_CHARGE)} delivery charge.`,
      'You can follow every order from Your Orders once checkout is available.',
    ],
  },
  {
    id: 'returns',
    icon: ReturnIcon,
    title: 'Returns & Cancellations',
    body: ['Orders can be cancelled before they are shipped. Return requests will be available from Your Orders.'],
  },
  {
    id: 'payments',
    icon: ShieldIcon,
    title: 'Payments',
    body: [
      'Prices, discounts and stock are always re-checked on our server before an order is placed.',
      'Shopera is a demo store: no real payments are taken.',
    ],
  },
  {
    id: 'contact',
    icon: HeadsetIcon,
    title: 'Contact Us',
    body: ['This is a portfolio project, so there is no live support team. Use this page for store policies.'],
  },
];

export default function Help() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  return (
    <div className="container page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link> <span>/</span> <span>Help Centre</span>
      </nav>
      <h1 className="page-title">Help Centre</h1>
      <p className="page-sub">Answers about delivery, returns, payments and your account.</p>
      <div className="help-grid">
        {SECTIONS.map(({ id, icon: Icon, title, body }) => (
          <section key={id} id={id} className="card help-card">
            <span className="trust-icon"><Icon /></span>
            <h2>{title}</h2>
            {body.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
