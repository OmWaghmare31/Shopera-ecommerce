import HeroCarousel from '../components/home/HeroCarousel';
import CategoryGrid from '../components/home/CategoryGrid';
import PromoBanners from '../components/home/PromoBanners';
import TrustStrip from '../components/home/TrustStrip';
import DealCountdown from '../components/home/DealCountdown';
import ProductRail from '../components/ProductRail';
import { ProductGridSkeleton, ErrorState } from '../components/StatusStates';
import useFetch from '../hooks/useFetch';
import { catalogService } from '../services/catalogService';
import '../styles/home.css';

function CategorySkeleton() {
  return (
    <section className="section">
      <div className="skeleton" style={{ height: 26, width: 220, marginBottom: 16 }} />
      <div className="category-grid">
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} className="skeleton category-tile" />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const home = useFetch(() => catalogService.getHome(), []);
  const cats = useFetch(() => catalogService.getCategories(), []);
  const s = home.data;

  return (
    <div className="home">
      <div className="container">
        <HeroCarousel />
        <TrustStrip />

        {cats.loading && <CategorySkeleton />}
        {cats.error && (
          <div className="section">
            <ErrorState message={cats.error} onRetry={cats.retry} />
          </div>
        )}
        {cats.data && <CategoryGrid categories={cats.data} />}

        {home.loading && (
          <section className="section card rail">
            <ProductGridSkeleton count={5} />
          </section>
        )}
        {home.error && (
          <div className="section">
            <ErrorState message={home.error} onRetry={home.retry} />
          </div>
        )}

        {s && (
          <>
            <ProductRail
              title="Featured products"
              subtitle="Hand-picked highlights from across Shopera"
              products={s.featured}
              viewAllTo="/products?featured=true"
            />
            <ProductRail
              title="Today's deals"
              subtitle="Limited-time prices, refreshed daily"
              products={s.deals}
              viewAllTo="/products?deals=true"
              extra={<DealCountdown />}
            />
            <ProductRail
              title="Trending products"
              subtitle="Most popular with Shopera shoppers"
              products={s.trending}
              viewAllTo="/products?sort=popular"
            />
            <PromoBanners />
            <ProductRail
              title="Best-selling products"
              subtitle="Top picks across every category"
              products={s.bestSellers}
              viewAllTo="/products?bestsellers=true"
            />
            <ProductRail
              title="Special offers & discounts"
              subtitle="The biggest savings in the store right now"
              products={s.specialOffers}
              viewAllTo="/products?deals=true"
              tone="offer"
            />
            <ProductRail
              title="Recommended for you"
              subtitle="Top-rated favourites we think you'll love"
              products={s.recommended}
              viewAllTo="/products?sort=rating"
            />
            <ProductRail
              title="New arrivals"
              subtitle="Just landed on Shopera"
              products={s.newArrivals}
              viewAllTo="/products?sort=newest"
            />
          </>
        )}
      </div>
    </div>
  );
}
