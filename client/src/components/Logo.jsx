import { Link } from 'react-router-dom';

/** Shopera wordmark: a shopping-bag "S" mark + lowercase logotype with a coral dot. */
export default function Logo({ light = true, tagline = false }) {
  return (
    <Link to="/" className="logo" aria-label="Shopera home">
      <svg className="logo-mark" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7b6dff" />
            <stop offset="1" stopColor="#4a3be0" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#logoGrad)" />
        <path d="M22 24v-3a10 10 0 0 1 20 0v3" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path
          d="M40 33.5c-1.6-2.3-4.4-3.5-7.8-3.5-4.6 0-7.7 2.3-7.7 5.6 0 7.4 15.9 3.9 15.9 11 0 3.3-3.3 5.9-8.1 5.9-3.9 0-6.9-1.5-8.6-4"
          fill="none"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="47" cy="49" r="4" fill="#ff6b4a" />
      </svg>
      <span className="logo-words">
        <span className={`logo-text ${light ? 'is-light' : ''}`}>
          shopera<span className="logo-dot">.</span>
        </span>
        {tagline && <span className={`logo-tagline ${light ? 'is-light' : ''}`}>Everything you need, all in one place.</span>}
      </span>
    </Link>
  );
}
