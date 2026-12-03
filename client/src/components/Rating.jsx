import { formatCount } from '../utils/format';

/** Star rating rendered with a clipped overlay, so 4.3 shows 4.3 stars. */
export default function Rating({ value = 0, count, size = 14 }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));

  return (
    <div className="rating" aria-label={`Rated ${value} out of 5`}>
      <span className="stars" style={{ fontSize: size }}>
        <span className="stars-base">★★★★★</span>
        <span className="stars-fill" style={{ width: `${pct}%` }}>
          ★★★★★
        </span>
      </span>
      <span className="rating-value">{value.toFixed(1)}</span>
      {count !== undefined && <span className="rating-count">({formatCount(count)})</span>}
    </div>
  );
}
