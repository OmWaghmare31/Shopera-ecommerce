import { useEffect, useRef, useState } from 'react';
import { CloseIcon, SearchIcon, ChevronLeft, ChevronRight } from '../Icons';

/** Accessible modal dialog: Escape / backdrop closes, focus moves into the dialog. */
export function Modal({ title, onClose, children, footer, wide = false, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input, select, textarea, button:not(.modal-close)')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, busy]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className={`modal card ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close">
            <CloseIcon size={20} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Confirmation dialog for destructive actions. `onConfirm` may be async. */
export function ConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button className="btn btn-outline" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn btn-danger" onClick={run} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </>
      }
    >
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

/** Search box that reports its value after the user pauses typing. */
export function SearchInput({ value, onChange, placeholder = 'Search…', delay = 350 }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return undefined;
    const t = setTimeout(() => onChange(text), delay);
    return () => clearTimeout(t);
  }, [text, value, onChange, delay]);
  return (
    <label className="admin-search">
      <SearchIcon size={18} />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

export function Pager({ page, pages, total, onPage, label = 'results' }) {
  if (!total) return null;
  return (
    <div className="admin-pager">
      <span>{total} {total === 1 ? label.replace(/s$/, "") : label}</span>
      {pages > 1 && (
        <div className="admin-pager-btns">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            <ChevronLeft size={16} />
          </button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Placeholder rows while a table loads. */
export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="admin-table-wrap" aria-busy="true" aria-label="Loading">
      <table className="admin-table">
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }, (_, c) => (
                <td key={c}><div className="skeleton skel-line" /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="admin-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="admin-head-actions">{children}</div>}
    </div>
  );
}

export function StockBadge({ stock, low = 5 }) {
  if (stock === 0) return <span className="stock-badge out">Out of stock</span>;
  if (stock <= low) return <span className="stock-badge low">Low · {stock}</span>;
  return <span className="stock-badge ok">{stock} in stock</span>;
}
