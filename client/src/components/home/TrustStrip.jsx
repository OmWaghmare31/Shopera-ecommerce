import { TruckIcon, ShieldIcon, ReturnIcon, HeadsetIcon } from '../Icons';
import { formatPrice, FREE_DELIVERY_THRESHOLD } from '../../utils/format';

const ITEMS = [
  { icon: TruckIcon, title: 'Fast Delivery', text: `Free on orders above ${formatPrice(FREE_DELIVERY_THRESHOLD)}` },
  { icon: ReturnIcon, title: 'Easy Returns', text: 'Cancel before shipping, hassle-free' },
  { icon: ShieldIcon, title: 'Secure Checkout', text: 'Prices & stock verified on our server' },
  { icon: HeadsetIcon, title: '24/7 Support', text: 'Help Centre available any time' },
];

export default function TrustStrip() {
  return (
    <section className="section trust-strip card" aria-label="Why shop with Shopera">
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="trust-item">
          <span className="trust-icon">
            <Icon />
          </span>
          <div>
            <strong>{title}</strong>
            <p>{text}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
