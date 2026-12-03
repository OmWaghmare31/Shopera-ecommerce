import { InfoIcon } from './Icons';

/** Reusable loading / error / empty states so every page handles them the same way. */

export function ProductGridSkeleton({ count = 5 }) {
  return (
    <div className="product-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="product-card card" aria-hidden="true">
          <div className="skeleton" style={{ aspectRatio: '1 / 1' }} />
          <div style={{ padding: 14, display: 'grid', gap: 8 }}>
            <div className="skeleton" style={{ height: 12, width: '40%' }} />
            <div className="skeleton" style={{ height: 14 }} />
            <div className="skeleton" style={{ height: 14, width: '70%' }} />
            <div className="skeleton" style={{ height: 20, width: '50%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state card" role="alert">
      <div className="state-icon">
        <InfoIcon />
      </div>
      <h3>We couldn't load this right now</h3>
      <p>{message}</p>
      {onRetry && (
        <button className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, message, action }) {
  return (
    <div className="state card">
      <div className="state-icon">{icon || <InfoIcon />}</div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
