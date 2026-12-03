import { useRef } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from './ProductCard';
import { ChevronLeft, ChevronRight } from './Icons';

/** A titled, horizontally scrollable row of product cards. */
export default function ProductRail({ title, subtitle, products = [], viewAllTo, extra, tone }) {
  const trackRef = useRef(null);

  const scroll = (dir) => {
    const el = trackRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  if (!products.length) return null;

  return (
    <section className={`section rail card ${tone ? `rail-${tone}` : ''}`}>
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="rail-head-right">
          {extra}
          {viewAllTo && (
            <Link to={viewAllTo} className="section-link">
              See all
            </Link>
          )}
        </div>
      </div>

      <div className="rail-viewport">
        <button className="rail-arrow left" onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`}>
          <ChevronLeft />
        </button>
        <div className="rail-track" ref={trackRef}>
          {products.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
        <button className="rail-arrow right" onClick={() => scroll(1)} aria-label={`Scroll ${title} right`}>
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}
