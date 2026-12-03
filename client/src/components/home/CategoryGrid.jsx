import { Link } from 'react-router-dom';
import SafeImage from '../SafeImage';

export default function CategoryGrid({ categories = [] }) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>Shop by category</h2>
          <p>Everything you need, neatly organised</p>
        </div>
        <Link to="/products" className="section-link">
          Browse all products
        </Link>
      </div>

      <div className="category-grid">
        {categories.map((c) => (
          <Link key={c.slug} to={`/category/${c.slug}`} className="category-tile">
            <SafeImage src={c.image} alt="" className="category-img" />
            <div className="category-info">
              <strong>{c.name}</strong>
              <span>{c.description}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
