'use client';

import { useCallback, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

export default function EditorialPillarIndex({ areas = [] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef([]);
  const safeAreas = Array.isArray(areas) ? areas : [];
  const active = safeAreas[activeIndex] || safeAreas[0];

  const activateAndFocus = useCallback((nextIndex) => {
    if (!safeAreas.length) return;
    const wrapped = ((nextIndex % safeAreas.length) + safeAreas.length) % safeAreas.length;
    setActiveIndex(wrapped);
    tabRefs.current[wrapped]?.focus();
  }, [safeAreas.length]);

  const handleTabKeyDown = useCallback((event, index) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      activateAndFocus(index + 1);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      activateAndFocus(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      activateAndFocus(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      activateAndFocus(safeAreas.length - 1);
    }
  }, [activateAndFocus, safeAreas.length]);

  if (!active) return null;

  const activeTabId = `editorial-pillar-tab-${active.slug}`;
  const panelId = 'editorial-pillar-panel';

  return (
    <section className="em-section em-editorial-section" aria-label="Foundation focus areas">
      <div className="gp-container">
        <div className="em-section-head">
          <div>
            <p className="em-mono-kicker">WHAT MATTERS TO US · FIVE CORE PILLARS</p>
            <h2>Our Focus Areas &amp; Programmes</h2>
          </div>
          <Link className="em-link-arrow" href="/core-areas/" prefetch={false}>
            Explore all focus areas <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="em-editorial-grid">
          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={activeTabId}
            className="em-feature-col"
          >
            <div className="em-feature-img">
              {safeAreas.map((area, index) => (
                <Image
                  key={area.slug}
                  src={area.image}
                  alt={index === activeIndex ? area.alt : ''}
                  fill
                  sizes="(max-width: 900px) 100vw, 52vw"
                  loading={index === 0 ? 'eager' : 'lazy'}
                  aria-hidden={index !== activeIndex}
                  className={index === activeIndex ? 'is-active' : ''}
                />
              ))}
              <span className="em-photo-cap em-mono">
                <span>PILLAR</span> {active.number} — <span>{active.title}</span>
              </span>
            </div>

            <div className="em-feature-meta em-mono">
              <span>
                <span>PILLAR</span> {active.number} · <span>{active.subtitle}</span>
              </span>
              <span>ARARIA DISTRICT</span>
            </div>

            <h3 className="em-feature-title">{active.title}</h3>
            <p className="em-feature-desc">{active.description}</p>

            <Link
              className="em-inline-explore"
              href={`/core-areas/#${active.slug}`}
              prefetch={false}
            >
              Explore this pillar <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="em-index-col">
            <div className="em-index-head em-mono">
              <span>SELECT A PILLAR TO PREVIEW</span>
              <span>
                {String(safeAreas.length).padStart(2, '0')} <span>PROGRAMMES</span>
              </span>
            </div>

            <div
              className="em-index-list"
              role="tablist"
              aria-orientation="vertical"
              aria-label="Select a core focus pillar"
            >
              {safeAreas.map((area, index) => {
                const isActive = index === activeIndex;
                const tabId = `editorial-pillar-tab-${area.slug}`;
                return (
                  <button
                    key={area.slug}
                    ref={(el) => { tabRefs.current[index] = el; }}
                    id={tabId}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={panelId}
                    tabIndex={isActive ? 0 : -1}
                    className={`em-index-row${isActive ? ' is-active' : ''}`}
                    onClick={() => setActiveIndex(index)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    <span className="em-row-num em-mono">{area.number}</span>
                    <span className="em-row-body">
                      <span className="em-row-name">{area.title}</span>
                      <span className="em-row-sub">{area.subtitle}</span>
                    </span>
                    <span className="em-row-arrow" aria-hidden="true">↗</span>
                  </button>
                );
              })}
            </div>

            <div className="em-index-footer">
              <Link className="em-link-arrow" href="/work-sectors/" prefetch={false}>
                Browse all 12 work sectors <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
              <Link className="em-link-arrow" href="/projects/" prefetch={false}>
                Active field projects <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
