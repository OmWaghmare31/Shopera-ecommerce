import { useState } from 'react';
import fallback from '../assets/fallback-product.svg';

/** <img> that swaps to a branded fallback if the remote image fails to load. */
export default function SafeImage({ src, alt, className, ...props }) {
  const [failed, setFailed] = useState(false);

  return (
    <img
      src={failed || !src ? fallback : src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      {...props}
    />
  );
}
