import { ChevronLeft, ChevronRight } from '../Icons';

/** Compact page navigation: ‹ 1 … 4 5 6 … 12 › */
export default function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  const nums = [];
  for (let i = 1; i <= pages; i += 1) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className="pagination" aria-label="Pagination">
      <button onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft size={18} />
      </button>
      {nums.map((n, i) =>
        n === '…' ? (
          <span key={`gap-${i}`} className="pagination-gap">…</span>
        ) : (
          <button key={n} onClick={() => onPage(n)} className={n === page ? 'is-active' : ''} aria-current={n === page ? 'page' : undefined}>
            {n}
          </button>
        )
      )}
      <button onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
