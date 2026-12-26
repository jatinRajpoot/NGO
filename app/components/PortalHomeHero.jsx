'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Play } from 'lucide-react';
import { organization } from '../data/site-data';

const slides = [
  {
    eyebrow: 'Digital Skills & Preventive Care',
    titleLine1: 'Empowering people.',
    titleLine2: 'Developing skills.',
    description:
      'Preventive family healthcare, village digital labs, and women’s livelihoods across Raniganj, Araria, Bihar — backed by 100% open 80G statutory disclosures.',
    image: '/hero-bg.jpg',
    imageAlt: 'Children smiling and learning together in a village classroom in India',
    primaryHref: '/healthcard/',
    primaryLabel: 'Apply Health Card',
    secondaryHref: '/core-areas/',
    secondaryLabel: 'Explore programmes',
  },
  {
    eyebrow: 'Community Learning Drives',
    titleLine1: 'Stronger communities',
    titleLine2: 'start together.',
    description:
      'Financial literacy, cyber safety, and public service awareness sessions led hand-in-hand with local learners, families, and village mentors.',
    image: '/media/community-classroom.jpg',
    imageAlt: 'Learners participating in a financial and digital literacy camp',
    primaryHref: '/about/',
    primaryLabel: 'About the foundation',
    secondaryHref: '/projects/',
    secondaryLabel: 'View live projects',
  },
  {
    eyebrow: 'Grassroots Participation',
    titleLine1: 'Creating space.',
    titleLine2: 'Opening doors.',
    description:
      'Supporting women’s livelihoods, preventive healthcare awareness, and self-reliant village networks across Araria district and beyond.',
    image: '/media/community-gathering.jpg',
    imageAlt: 'Community members gathered together for a local foundation meeting',
    primaryHref: '/get-involved/',
    primaryLabel: 'Get involved',
    secondaryHref: '/transparency/',
    secondaryLabel: 'Open disclosures',
  },
  {
    eyebrow: 'Women’s Livelihoods',
    titleLine1: 'Skills for dignity',
    titleLine2: '& independence.',
    description:
      'Vocational workshops, self-help mentoring, and family health security through the QR-verified Swasthya Suraksha Health Card network.',
    image: '/media/women-workshop.jpg',
    imageAlt: 'Women participating in a community livelihood and skills workshop',
    primaryHref: '/healthcard/',
    primaryLabel: 'Swasthya Health Card',
    secondaryHref: '/healthcare-partners/',
    secondaryLabel: 'Partner hospitals',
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
      className="fr-hero"
      aria-roledescription="carousel"
      aria-label="Featured community programmes from GSDD Foundation"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Full-bleed crossfading photography */}
      <div className="fr-hero-media" aria-hidden="true">
        {slides.map((item, index) => {
          if (!loadedSlides.has(index)) return null;
          return (
            <Image
              key={item.image}
              className="fr-hero-bg-img"
              src={item.image}
              alt={index === activeSlide ? item.imageAlt : ''}
              fill
              priority={index === 0}
              fetchPriority={index === 0 ? 'high' : undefined}
              quality={84}
              sizes="100vw"
              style={{
                opacity: index === activeSlide ? 1 : 0,
                transition: 'opacity 0.55s ease-in-out',
              }}
            />
          );
        })}
        <div className="fr-hero-scrim" />
      </div>

      {/* Centered monumental editorial headline & pill CTAs */}
      <div
        id={`portal-hero-slide-${activeSlide}`}
        role="group"
        aria-roledescription="slide"
        aria-label={`Slide ${activeSlide + 1} of ${slides.length}: ${slide.eyebrow}`}
        aria-live="polite"
        aria-atomic="true"
        className="fr-hero-center"
      >
        <h1 className="fr-hero-title">
          {slide.titleLine1}
          <br />
          {slide.titleLine2}
        </h1>

        <p className="fr-hero-sub">{slide.description}</p>

        <div className="redesign-hero-actions fr-hero-ctas">
          <Link className="fr-btn-hero-dark" href={slide.primaryHref} prefetch={false}>
            {slide.primaryLabel}
          </Link>
          <Link className="fr-btn-hero-glass" href={slide.secondaryHref} prefetch={false}>
            <span>{slide.secondaryLabel}</span>
            <Play size={11} fill="currentColor" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Bottom floating frosted dock: key metrics + Swasthya live pill + story controls */}
      <div className="fr-hero-footer-wrap">
        <div className="fr-hero-dock" aria-label="Foundation impact overview and story switcher">
          <div className="fr-dock-stats">
            <span className="fr-dock-stat"><strong>05</strong> Core Pillars</span>
            <span className="fr-dock-sep" aria-hidden="true" />
            <span className="fr-dock-stat"><strong>12</strong> Work Sectors</span>
            <span className="fr-dock-sep" aria-hidden="true" />
            <span className="fr-dock-stat"><strong>80G</strong> Tax-Exempt</span>
            <span className="fr-dock-sep" aria-hidden="true" />
            <span className="fr-dock-stat"><strong>100%</strong> Open Audits</span>
          </div>

          <div className="fr-dock-right">
            <Link href="/healthcard/" prefetch={false} className="fr-dock-live-pill">
              <span>Swasthya Card Live</span>
              <span className="fr-dock-check" aria-hidden="true">
                <Check size={12} strokeWidth={2.8} />
              </span>
            </Link>

            <div className="fr-dock-arrows" role="group" aria-label="Banner slide controls">
              <button
                type="button"
                className="fr-dock-arrow"
                aria-label="Previous story slide"
                onClick={() => moveSlide(-1)}
              >
                <ArrowLeft size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="fr-dock-arrow"
                aria-label="Next story slide"
                onClick={() => moveSlide(1)}
              >
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="fr-hero-bottom-trust">
          <span>SECTION 8 NONPROFIT &middot; RANIGANJ, ARARIA, BIHAR</span>
          <span>CIN {organization.cin} &middot; DARPAN {organization.darpan}</span>
        </div>
      </div>
    </section>
  );
}
