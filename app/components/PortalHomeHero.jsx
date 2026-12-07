'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Heart, MapPin } from 'lucide-react';

const slides = [
  {
    eyebrow: 'Learning and skills',
    title: 'Empowering people.\nDeveloping skills.',
    description: 'Connecting people with learning, practical skills and the confidence to shape their own next step.',
    image: '/media/community-classroom.jpg',
    imageAlt: 'Learners taking part in a classroom session',
    action: 'Explore our focus areas',
    href: '/core-areas',
  },
  {
    eyebrow: 'Community participation',
    title: 'Stronger communities\nstart together.',
    description: 'We believe useful information and meaningful opportunities begin with listening to local communities.',
    image: '/media/community-gathering.jpg',
    imageAlt: 'Women meeting together in a community setting',
    action: 'About the foundation',
    href: '/about',
  },
  {
    eyebrow: 'Opportunity for everyone',
    title: 'Creating space.\nOpening doors.',
    description: 'Explore ways to support education, digital inclusion, health awareness and community welfare.',
    image: '/media/women-workshop.jpg',
    imageAlt: 'Women gathered at a community skills event',
    action: 'Get involved',
    href: '/get-involved',
  },
];

export default function PortalHomeHero() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [loadedSlides, setLoadedSlides] = useState(() => new Set([0]));
  const touchStartXRef = useRef(null);

  const selectSlide = useCallback((nextIndex) => {
    const normalized = ((nextIndex % slides.length) + slides.length) % slides.length;
    setLoadedSlides((prev) => {
      if (prev.has(normalized)) return prev;
      const next = new Set(prev);
      next.add(normalized);
      return next;
    });
    setActiveSlide(normalized);
  }, []);

  const moveSlide = useCallback(
    (step) => {
      selectSlide(activeSlide + step);
    },
    [activeSlide, selectSlide]
  );

  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        moveSlide(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        moveSlide(1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        selectSlide(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        selectSlide(slides.length - 1);
      }
    },
    [moveSlide, selectSlide]
  );

  const handleTouchStart = (event) => {
    touchStartXRef.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (touchStartXRef.current === null) return;
    const deltaX = event.changedTouches[0].clientX - touchStartXRef.current;
    if (Math.abs(deltaX) > 48) {
      moveSlide(deltaX > 0 ? -1 : 1);
    }
    touchStartXRef.current = null;
  };

  const slide = slides[activeSlide];

  return (
    <section
      className="redesign-home-hero"
      aria-roledescription="carousel"
      aria-label="Featured stories from GSDD Foundation"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {slides.map((item, index) => {
        if (!loadedSlides.has(index)) return null;
        return (
          <Image
            key={item.image}
            className="redesign-hero-image"
            src={item.image}
            alt={index === activeSlide ? item.imageAlt : ''}
            fill
            priority={index === 0}
            fetchPriority={index === 0 ? 'high' : undefined}
            quality={72}
            sizes="100vw"
            aria-hidden={index !== activeSlide}
            style={{
              opacity: index === activeSlide ? 1 : 0,
              transition: 'opacity 0.6s ease-in-out',
              pointerEvents: 'none',
            }}
          />
        );
      })}
      <div className="redesign-hero-overlay" aria-hidden="true" />
      <div className="home-container redesign-hero-inner">
        <div
          id={`portal-hero-slide-${activeSlide}`}
          className="redesign-hero-copy"
          role="group"
          aria-roledescription="slide"
          aria-label={`Slide ${activeSlide + 1} of ${slides.length}: ${slide.eyebrow}`}
          key={slide.title}
          aria-live="polite"
          aria-atomic="true"
        >
          <p className="redesign-hero-eyebrow"><span aria-hidden="true" />{slide.eyebrow}</p>
          <h1>
            {slide.title.split('\n').map((line, index) => (
              <span key={line}>{index > 0 && <br />}{line}</span>
            ))}
          </h1>
          <p className="redesign-hero-description">{slide.description}</p>
          <div className="redesign-hero-actions">
            <Link className="button button-donate" href={slide.href}>
              {slide.action}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link className="button redesign-hero-secondary" href="/donate">
              <Heart size={16} aria-hidden="true" /> Support our work
            </Link>
          </div>
        </div>
        <p className="redesign-hero-location">
          <MapPin size={16} aria-hidden="true" /> Raniganj, Araria, Bihar
        </p>
        <div className="redesign-hero-controls" role="group" aria-label="Featured story controls">
          <span className="redesign-slide-count" aria-hidden="true">
            <strong>{String(activeSlide + 1).padStart(2, '0')}</strong> / {String(slides.length).padStart(2, '0')}
          </span>
          <div className="redesign-slide-dots" role="group" aria-label="Select a story slide">
            {slides.map((item, index) => (
              <button
                key={item.eyebrow}
                type="button"
                id={`portal-dot-${index}`}
                className={index === activeSlide ? 'is-active' : ''}
                aria-label={`Slide ${index + 1} of ${slides.length}: ${item.eyebrow}`}
                aria-pressed={index === activeSlide}
                onClick={() => selectSlide(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="redesign-slide-arrow"
            aria-label="Previous story slide"
            onClick={() => moveSlide(-1)}
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="redesign-slide-arrow"
            aria-label="Next story slide"
            onClick={() => moveSlide(1)}
          >
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
