import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import { adminService } from '../../services/adminService';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/orders';
import Rating from '../../components/Rating';
import SafeImage from '../../components/SafeImage';
import { ErrorState, EmptyState } from '../../components/StatusStates';
import { PageHead, SearchInput, Pager, TableSkeleton, ConfirmModal } from '../../components/admin/AdminUI';
import { TrashIcon, MessageIcon, VerifiedIcon } from '../../components/Icons';

export default function AdminReviews() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [rating, setRating] = useState('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState(null);
  const { data, loading, error, retry } = useFetch(() => adminService.reviews({ q, rating, page, limit: 15 }), [q, rating, page]);
  const onSearch = useCallback((v) => { setQ(v); setPage(1); }, []);
  const reviews = data?.data || [];

  const confirmDelete = async () => {
    try {
      const res = await adminService.deleteReview(deleting.id);
      const p = res.product;
      toast.show(p?.numRatings ? `Review deleted. New rating ${p.rating.toFixed(1)} from ${p.numRatings} review(s).` : 'Review deleted. The product has no reviews now.');
      setDeleting(null);
      retry();
    } catch (err) {
      toast.show(getErrorMessage(err), { type: 'error' });
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHead title="Reviews" subtitle="Customer reviews across the store. Deleting a review recalculates the product's rating." />
      <div className="admin-toolbar card">
        <SearchInput value={q} onChange={onSearch} placeholder="Search text, product or reviewer…" />
        <select value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }} aria-label="Filter by stars">
          <option value="">All ratings</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data && loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : reviews.length === 0 ? (
        <EmptyState icon={<MessageIcon />} title="No reviews yet" message="Customer reviews will appear here once shoppers post them. Seeded demo ratings are not reviews." />
      ) : (
        <div className={`review-admin-list ${loading ? 'is-refreshing' : ''}`}>
          {reviews.map((r) => (
            <article key={r.id} className="card review-admin">
              <div className="review-admin-head">
                {r.product ? (
                  <Link to={`/product/${r.product.slug}`} className="prod-cell">
                    <SafeImage src={r.product.image} alt="" className="thumb" />
                    <strong>{r.product.name}</strong>
                  </Link>
                ) : <span className="muted">Product removed</span>}
                <button className="icon-btn danger" onClick={() => setDeleting(r)} aria-label="Delete review" title="Delete review"><TrashIcon size={17} /></button>
              </div>
              <div className="review-admin-meta">
                <Rating value={r.rating} size={15} />
                <span><strong>{r.user.name}</strong> <span className="muted">{r.user.email}</span></span>
                <span className="muted">{formatDate(r.createdAt)}</span>
                {r.isVerifiedPurchase && <span className="pill green-pill"><VerifiedIcon size={13} /> Verified purchase</span>}
              </div>
              <p className="review-admin-text">{r.comment}</p>
            </article>
          ))}
          <div className="card admin-panel"><Pager page={data.page} pages={data.pages} total={data.total} label="reviews" onPage={setPage} /></div>
        </div>
      )}

      {deleting && (
        <ConfirmModal
          title="Delete this review?"
          message={`The ${deleting.rating}-star review by ${deleting.user.name}${deleting.product ? ` on "${deleting.product.name}"` : ''} will be removed permanently and the product rating recalculated.`}
          confirmLabel="Delete review"
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
