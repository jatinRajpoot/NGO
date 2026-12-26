'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';

const slides = [
  {
    eyebrow: 'Digital Skills & Youth Learning',
    titleLead: 'Empowering people.',
    titleEmphasis: 'Developing skills.',
    description: 'Global Skills & Digital Development Foundation delivers preventive healthcare cards, village computer labs, and women’s livelihood training across Raniganj, Araria, Bihar — backed by open statutory filings.',
    image: '/images/computer-lab.jpg',
    imageAlt: 'Students learning digital skills at computers in a classroom lab',
    caption: 'FIG 01 — VILLAGE DIGITAL LITERACY LAB, BIHAR',
    href: '/core-areas/',
    action: 'Explore programmes',
  },
  {
    eyebrow: 'Community Learning Drives',
    titleLead: 'Stronger communities',
    titleEmphasis: 'start together.',
    description: 'Financial literacy, cyber safety, and public service awareness sessions led hand-in-hand with local learners, families, and village mentors.',
    image: '/media/community-classroom.jpg',
    imageAlt: 'Learners participating in a financial and digital literacy camp',
    caption: 'FIG 02 — COMMUNITY LITERACY CIRCLE, ARARIA',
    href: '/about/',
    action: 'About the foundation',
  },
  {
    eyebrow: 'Grassroots Participation',
    titleLead: 'Creating space.',
    titleEmphasis: 'Opening doors.',
    description: 'Supporting women’s livelihoods, preventive healthcare awareness, and self-reliant village networks across Araria district and beyond.',
    image: '/media/community-gathering.jpg',
    imageAlt: 'Community members gathered together for a local foundation meeting',
    caption: 'FIG 03 — GRASSROOTS COMMUNITY ASSEMBLY, RANIGANJ',
    href: '/get-involved/',
    action: 'Get involved',
  },
  {
    eyebrow: 'Women’s Livelihoods',
    titleLead: 'Skills for dignity',
    titleEmphasis: '& independence.',
    description: 'Vocational workshops, self-help mentoring, and family health security through the QR-verified Swasthya Suraksha Health Card network.',
    image: '/media/women-workshop.jpg',
    imageAlt: 'Women participating in a community livelihood and skills workshop',
    caption: 'FIG 04 — WOMEN’S LIVELIHOOD WORKSHOP, BIHAR',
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
  const slideIndexLabel = `${String(activeSlide + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;

  return (
    <section
      className="em-hero"
      aria-roledescription="carousel"
      aria-label="Featured community programmes from GSDD Foundation"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="gp-container em-hero-container">
        <div className="em-kicker em-mono">
          <span>SECTION 8 NONPROFIT &middot; ARARIA, BIHAR</span>
          <span className="em-kicker-right">
            <span>80G / 12A CERTIFIED</span>
            <span className="em-kicker-sep" aria-hidden="true">&middot;</span>
            <span aria-hidden="true">{slideIndexLabel}</span>
          </span>
        </div>

        <div
          id={`portal-hero-slide-${activeSlide}`}
          role="group"
          aria-roledescription="slide"
          aria-label={`Slide ${activeSlide + 1} of ${slides.length}: ${slide.eyebrow}`}
          aria-live="polite"
          aria-atomic="true"
        >
          <h1 className="em-headline">
            {slide.titleLead}{' '}
            <em>{slide.titleEmphasis}</em>
          </h1>

          <div className="em-hero-split">
            <div className="em-lead-copy">
              <p className="em-slide-eyebrow em-mono">{slide.eyebrow}</p>
              <p className="em-lead-text">{slide.description}</p>

              <div className="redesign-hero-actions em-action-row">
                <Link className="em-btn-forest" href={slide.href} prefetch={false}>
                  {slide.action} <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
                <Link className="em-btn-line" href="/verify/" prefetch={false}>
                  Verify ID
                </Link>
              </div>

              <div className="em-coord em-mono">
                26.07° N, 87.21° E &middot; RANIGANJ, NH 327E
              </div>
            </div>

            <div className="em-hero-media-col">
              <div className="em-hero-photo">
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
                      quality={82}
                      sizes="(max-width: 900px) 100vw, 56vw"
                      aria-hidden={index !== activeSlide}
                      style={{
                        opacity: index === activeSlide ? 1 : 0,
                        transition: 'opacity 0.45s ease-in-out',
                        pointerEvents: 'none',
                      }}
                    />
                  );
                })}
                <span className="em-photo-cap em-mono">{slide.caption}</span>
              </div>

              <div className="em-hero-controls-bar">
                <span className="em-hero-slide-label em-mono">
                  <span>STORY</span> <span>{slideIndexLabel}</span>
                </span>
                <div className="em-hero-nav" role="group" aria-label="Banner slide controls">
                  <button
                    type="button"
                    className="em-hero-arrow"
                    aria-label="Previous story slide"
                    onClick={() => moveSlide(-1)}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                  </button>
                  <div className="em-hero-dots" role="group" aria-label="Select banner slide">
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
                    className="em-hero-arrow"
                    aria-label="Next story slide"
                    onClick={() => moveSlide(1)}
                  >
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
