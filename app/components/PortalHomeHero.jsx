'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const slides = [
  {
    eyebrow: 'Digital Skills & Youth Learning',
    title: 'Empowering people. Developing skills.',
    description: 'Practical digital literacy, health access, and community development across Raniganj, Araria, Bihar and beyond.',
    image: '/images/computer-lab.jpg',
    imageAlt: 'Students learning digital skills at computers in a classroom lab',
    href: '/core-areas/',
    action: 'Explore programmes',
  },
  {
    eyebrow: 'Community Learning Drives',
    title: 'Stronger communities start together.',
    description: 'Financial literacy, cyber safety, and public service awareness sessions led with local learners and mentors.',
    image: '/media/community-classroom.jpg',
    imageAlt: 'Learners participating in a financial and digital literacy camp',
    href: '/about/',
    action: 'About the foundation',
  },
  {
    eyebrow: 'Grassroots Participation',
    title: 'Creating space. Opening doors.',
    description: 'Supporting women’s livelihoods, preventive healthcare awareness, and self-reliant village networks.',
    image: '/media/community-gathering.jpg',
    imageAlt: 'Community members gathered together for a local foundation meeting',
    href: '/get-involved/',
    action: 'Get involved',
  },
  {
    eyebrow: 'Women’s Livelihoods',
    title: 'Skills for dignity and independence.',
    description: 'Vocational workshops, self-help mentoring, and family health security through the Swasthya Suraksha network.',
    image: '/media/women-workshop.jpg',
    imageAlt: 'Women participating in a community livelihood and skills workshop',
    href: '/healthcard/',
    action: 'Apply Health Card',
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
      className="gp-hero-banner"
      aria-roledescription="carousel"
      aria-label="Featured community programmes from GSDD Foundation"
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
            className="gp-hero-photo"
            src={item.image}
            alt={index === activeSlide ? item.imageAlt : ''}
            fill
            priority={index === 0}
            fetchPriority={index === 0 ? 'high' : undefined}
            quality={80}
            sizes="100vw"
            aria-hidden={index !== activeSlide}
            style={{
              opacity: index === activeSlide ? 1 : 0,
              transition: 'opacity 0.55s ease-in-out',
              pointerEvents: 'none',
            }}
          />
        );
      })}
      <div className="gp-hero-scrim" aria-hidden="true" />
      <div className="gp-hero-overlay-bar">
        <div className="gp-container gp-hero-overlay-inner">
          <div
            id={`portal-hero-slide-${activeSlide}`}
            className="gp-hero-caption"
            role="group"
            aria-roledescription="slide"
            aria-label={`Slide ${activeSlide + 1} of ${slides.length}: ${slide.eyebrow}`}
            aria-live="polite"
            aria-atomic="true"
          >
            <p className="gp-hero-caption-eyebrow">{slide.eyebrow}</p>
            <h1>{slide.title}</h1>
            <p className="gp-hero-caption-sub">{slide.description}</p>
            <div className="redesign-hero-actions gp-hero-caption-actions">
              <Link className="gp-hero-caption-link" href={slide.href} prefetch={false}>
                {slide.action} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="gp-hero-nav" role="group" aria-label="Banner slide controls">
            <button
              type="button"
              className="gp-hero-arrow"
              aria-label="Previous story slide"
              onClick={() => moveSlide(-1)}
            >
              <ArrowLeft size={14} aria-hidden="true" />
            </button>
            <div className="gp-hero-dots" role="group" aria-label="Select banner slide">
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
              className="gp-hero-arrow"
              aria-label="Next story slide"
              onClick={() => moveSlide(1)}
            >
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
