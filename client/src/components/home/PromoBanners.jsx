import { Link } from 'react-router-dom';
import SafeImage from '../SafeImage';

const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;

const PROMOS = [
  {
    title: 'Glow-up essentials',
    text: 'Skincare, fragrance & makeup picks under ₹999',
    cta: 'Shop beauty',
    to: '/category/beauty-personal-care',
    image: unsplash('1596462502278-27bfdc403348'),
    tone: 'rose',
  },
  {
    title: 'Fit starts at home',
    text: 'Yoga mats, dumbbells & bottles for your daily routine',
    cta: 'Shop fitness',
    to: '/category/sports-fitness',
    image: unsplash('1517836357463-d25dfeac3438'),
    tone: 'mint',
  },
];

export default function PromoBanners() {
  return (
    <section className="section promo-grid">
      {PROMOS.map((p) => (
        <Link key={p.title} to={p.to} className={`promo tone-${p.tone}`}>
          <div className="promo-text">
            <h3>{p.title}</h3>
            <p>{p.text}</p>
            <span className="btn btn-sm btn-light">{p.cta}</span>
          </div>
          <SafeImage src={p.image} alt="" className="promo-img" />
        </Link>
      ))}
    </section>
  );
}
