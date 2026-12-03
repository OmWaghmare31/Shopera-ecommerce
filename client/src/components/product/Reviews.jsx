import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Rating from '../Rating';
import { StarIcon, MessageIcon, VerifiedIcon } from '../Icons';
import { ErrorState } from '../StatusStates';
import useFetch from '../../hooks/useFetch';
import { reviewService } from '../../services/accountService';
import { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCount } from '../../utils/format';

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function ReviewForm({ productId, onCreated }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError('Choose a star rating');
    if (comment.trim().length < 10) return setError('Write at least 10 characters');
    setSaving(true);
    setError('');
    try {
      await reviewService.create({ productId, rating, comment: comment.trim() });
      toast.show('Thanks! Your review has been posted.');
      setRating(0);
      setComment('');
      onCreated();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <h3>Write a review</h3>
      <div className="star-input" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
          >
            <StarIcon size={26} filled={n <= (hover || rating)} />
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor="review-comment">Your review</label>
      <textarea
        id="review-comment"
        rows={4}
        maxLength={1000}
        placeholder="What did you like or dislike? (10-1000 characters)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && <p className="field-error">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={saving}>
        {saving ? 'Posting…' : 'Submit review'}
      </button>
    </form>
  );
}

/** Customer reviews: rating summary, list (real reviews only) and a form for signed-in users. */
export default function Reviews({ product, onSummary }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const { data, loading, error, retry } = useFetch(
    () => reviewService.list(product.id, { page, limit: 5 }),
    [product.id, page, version]
  );

  // Let the product header show the fresh average as soon as a review is posted.
  useEffect(() => {
    if (data?.summary && version > 0) onSummary?.(data.summary);
  }, [data, version, onSummary]);

  const summary = data?.summary || { rating: product.rating, numRatings: product.numRatings, ratingsAreDemo: product.ratingsAreDemo };

  return (
    <section className="section card reviews" id="reviews">
      <div className="reviews-summary">
        <h2>Customer reviews</h2>
        <div className="reviews-score">
          <strong>{summary.rating.toFixed(1)}</strong>
          <div>
            <Rating value={summary.rating} size={18} />
            <span>{formatCount(summary.numRatings)} rating{summary.numRatings === 1 ? '' : 's'}</span>
          </div>
        </div>
        {summary.ratingsAreDemo && (
          <p className="reviews-note">
            This rating is sample data for the demo store. It is replaced by the average of real customer reviews once
            the first review is posted.
          </p>
        )}
        {isAuthenticated ? (
          <ReviewForm productId={product.id} onCreated={() => { setPage(1); setVersion((v) => v + 1); }} />
        ) : (
          <div className="review-cta">
            <p>Bought or tried this product? Share your thoughts with other shoppers.</p>
            <Link to="/login" state={{ from: location.pathname }} className="btn btn-outline btn-block">
              Sign in to write a review
            </Link>
          </div>
        )}
      </div>

      <div className="reviews-list">
        {loading && (
          <div className="review-skeletons">
            {[0, 1].map((i) => (
              <div key={i} className="review-item">
                <div className="skeleton" style={{ height: 14, width: '30%' }} />
                <div className="skeleton" style={{ height: 14, width: '90%', marginTop: 10 }} />
                <div className="skeleton" style={{ height: 14, width: '70%', marginTop: 6 }} />
              </div>
            ))}
          </div>
        )}
        {error && <ErrorState message={error} onRetry={retry} />}
        {data && data.total === 0 && (
          <div className="reviews-empty">
            <span className="state-icon"><MessageIcon /></span>
            <h3>No customer reviews yet</h3>
            <p>Be the first to review this product.</p>
          </div>
        )}
        {data && data.total > 0 && (
          <>
            <ul>
              {data.data.map((r) => (
                <li key={r.id} className="review-item">
                  <div className="review-top">
                    <span className="avatar" aria-hidden="true">{r.user.name[0]?.toUpperCase()}</span>
                    <strong>{r.user.name}</strong>
                    {r.isVerifiedPurchase && (
                      <span className="verified"><VerifiedIcon size={15} /> Verified purchase</span>
                    )}
                  </div>
                  <Rating value={r.rating} size={14} />
                  <p className="review-text">{r.comment}</p>
                  <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
                </li>
              ))}
            </ul>
            {data.pages > 1 && (
              <div className="reviews-pager">
                <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Newer</button>
                <span>Page {data.page} of {data.pages}</span>
                <button className="btn btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Older</button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
