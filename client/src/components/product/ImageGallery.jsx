import { useEffect, useState } from 'react';
import SafeImage from '../SafeImage';

/** Main image + clickable thumbnails (keyboard accessible). */
export default function ImageGallery({ images = [], alt, badge }) {
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [images]);
  const list = images.length ? images : [null];

  return (
    <div className="gallery">
      {list.length > 1 && (
        <div className="gallery-thumbs" role="tablist" aria-label="Product images">
          {list.map((src, i) => (
            <button
              key={`${src}-${i}`}
              role="tab"
              aria-selected={i === active}
              aria-label={`Show image ${i + 1} of ${list.length}`}
              className={`gallery-thumb ${i === active ? 'is-active' : ''}`}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
            >
              <SafeImage src={src} alt="" />
            </button>
          ))}
        </div>
      )}
      <div className="gallery-main card">
        <SafeImage key={list[active]} src={list[active]} alt={alt} className="pd-img" loading="eager" />
        {badge}
      </div>
    </div>
  );
}
