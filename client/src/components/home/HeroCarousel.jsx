import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from '../Icons';

const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&q=80`;

const SLIDES = [
  {
    eyebrow: 'Welcome to Shopera',
    title: 'Everything you need, all in one place.',
    text: '14 categories - from smartphones and fashion to groceries, books and handmade gifts.',
    cta: 'Shop all products',
    to: '/products',
    image: unsplash('1607082348824-0a96f2a4b9da'),
    theme: 'violet',
  },
  {
    eyebrow: 'Electronics Week',
    title: 'Upgrade your sound, screen & setup',
    text: 'Up to 45% off on headphones, laptops, smartwatches and accessories.',
    cta: 'Shop electronics',
    to: '/category/electronics',
    image: unsplash('1505740420928-5e560c06d30e'),
    theme: 'violet',
  },
  {
    eyebrow: 'The Season Edit',
    title: 'Fresh fashion for every day',
    text: 'Sneakers, bags, watches and wardrobe staples from ₹499.',
    cta: 'Explore fashion',
    to: '/category/fashion-clothing',
    image: unsplash('1483985988355-763728e1935b'),
    theme: 'coral',
  },
  {
    eyebrow: 'Home Refresh',
    title: 'Make your space feel like you',
    text: 'Furniture, lighting and décor favourites - curated for cosy living.',
    cta: 'Shop furniture & decor',
    to: '/category/furniture-home-decor',
    image: unsplash('1555041469-a586c61ea9bc'),
    theme: 'teal',
  },
];

const AUTOPLAY_MS = 6000;

export default function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = (i) => setIndex((i + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {SLIDES.map((s, i) => (
        <div
          key={s.title}
          className={`hero-slide theme-${s.theme} ${i === index ? 'is-active' : ''}`}
          aria-hidden={i !== index}
          role="group"
          aria-label={`Slide ${i + 1} of ${SLIDES.length}`}
        >
          <img className="hero-img" src={s.image} alt="" loading={i === 0 ? 'eager' : 'lazy'} />
          <div className="hero-content">
            <span className="hero-eyebrow">{s.eyebrow}</span>
            <h1>{s.title}</h1>
            <p>{s.text}</p>
            <div className="hero-ctas">
              <Link to={s.to} className="btn btn-light hero-cta" tabIndex={i === index ? 0 : -1}>
                Shop Now
              </Link>
              <Link to="/products?deals=true" className="btn btn-ghost-light hero-cta" tabIndex={i === index ? 0 : -1}>
                Explore Deals
              </Link>
            </div>
          </div>
        </div>
      ))}

      <button className="hero-arrow left" onClick={() => go(index - 1)} aria-label="Previous slide">
        <ChevronLeft />
      </button>
      <button className="hero-arrow right" onClick={() => go(index + 1)} aria-label="Next slide">
        <ChevronRight />
      </button>

      <div className="hero-dots">
        {SLIDES.map((s, i) => (
          <button
            key={s.title}
            className={i === index ? 'is-active' : ''}
            onClick={() => go(i)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === index}
          />
        ))}
      </div>
    </section>
  );
}
