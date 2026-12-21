'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, Clock3, ExternalLink, Images, Loader2, Play, Search, Share2, X } from 'lucide-react';

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/**
 * CSP-safe embed helper: only YouTube / YouTube-nocookie / Vimeo iframe
 * URLs are rendered (frame-src in next.config.mjs). Watch URLs are
 * normalised to official embed URLs; anything else returns ''.
 */
export function safeVideoEmbedUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id)
        ? `https://www.youtube.com/embed/${id}`
        : '';
    }
    if (
      host === 'www.youtube.com' ||
      host === 'youtube.com' ||
      host === 'www.youtube-nocookie.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname.startsWith('/embed/')) {
        const embedId = parsed.pathname.slice('/embed/'.length).split('/')[0];
        return /^[A-Za-z0-9_-]{6,20}$/.test(embedId)
          ? `https://www.youtube.com/embed/${embedId}`
          : '';
      }
      const vid = parsed.searchParams.get('v');
      return vid && /^[A-Za-z0-9_-]{6,20}$/.test(vid)
        ? `https://www.youtube.com/embed/${vid}`
        : '';
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : '';
    }
    if (host === 'player.vimeo.com' && parsed.pathname.startsWith('/video/')) {
      return clean;
    }
    return '';
  } catch {
    // Unparseable URL: never render an iframe for it.
    return '';
  }
}

// Legacy placeholder embeds (Rickroll / stock open-movie dummies) are never
// treated as verified playback, even if an old collection still carries them.
const PLACEHOLDER_EMBED_IDS = new Set(['dQw4w9WgXcQ', 'aqz-KE-bpKQ', '1La4QzGeaaQ']);

function verifiedEmbedUrl(video) {
  const embed = safeVideoEmbedUrl(video?.embedUrl || video?.videoUrl);
  if (!embed) return '';
  const id = (embed.split('/embed/')[1] || embed.split('/video/')[1] || '').split(/[?#/]/)[0];
  return PLACEHOLDER_EMBED_IDS.has(id) ? '' : embed;
}

function thumbnailFor(video) {
  const direct = String(video?.thumbnailUrl || video?.thumbnail || '').trim();
  // Never surface the tall rural-woman.jpg portrait as a 16:9 thumbnail:
  // its face sits in the top 15%, so cover-cropping cuts the torso jarringly.
  if (direct && !direct.includes('rural-woman.jpg')) return direct;
  const hay = `${video?.category || ''} ${video?.title || ''}`.toLowerCase();
  if (/health|clinic|medical|camp/.test(hay)) return '/images/health-check.jpg';
  if (/women|tailoring|self-help|self help/.test(hay)) return '/images/rural-community.jpg';
  if (/digital|computer|literacy|skills/.test(hay)) return '/images/computer-lab.jpg';
  return '/images/rural-community.jpg';
}

function durationFor(video) {
  return String(video?.durationLabel || video?.duration || '').trim();
}

function highlightsFor(video) {
  return (Array.isArray(video?.highlights) ? video.highlights : [])
    .map((point) => String(point || '').trim())
    .filter(Boolean)
    .slice(0, 4);
}

function safeWatchUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if ([...PLACEHOLDER_EMBED_IDS].some((id) => clean.includes(id))) return '';
  if (clean.startsWith('/')) return clean;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' ? clean : '';
  } catch {
    return '';
  }
}

export default function VideoGalleryClient({ initialVideos = null }) {
  const hasInitial = Array.isArray(initialVideos);
  const [videos, setVideos] = useState(hasInitial ? initialVideos : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    if (hasInitial) return undefined;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/public/videos/', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !data.ok) {
          setError(data?.error || 'Videos could not be loaded. Please try again shortly.');
          setVideos([]);
          return;
        }
        setVideos(Array.isArray(data.videos) ? data.videos : []);
      } catch (err) {
        if (!cancelled && !controller.signal.aborted) {
          setError('Network error while loading videos. Please try again shortly.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasInitial]);

  const categories = useMemo(() => {
    const set = new Set();
    videos.forEach((v) => {
      const c = String(v?.category || '').trim();
      if (c) set.add(c);
    });
    return [...set].sort();
  }, [videos]);

  useEffect(() => {
    if (!selected) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setSelected(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  async function shareVideo(video) {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/video-gallery/` : '/video-gallery/';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: video.title, text: `${video.title} — GSDD Foundation Video Gallery`, url });
      } catch {
        // Visitor dismissed the share sheet; nothing to fall back to.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(video.id);
    } catch {
      // Clipboard unavailable; the gallery URL remains in the address bar.
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return videos.filter((v) => {
      if (category !== 'all' && String(v.category || '') !== category) return false;
      if (q) {
        const hay = `${v.title} ${v.description} ${v.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, category, query]);

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 22 }}>
        <div className="team-filter-tabs" role="tablist" aria-label="Video categories" style={{ margin: 0 }}>
          <button
            type="button"
            role="tab"
            aria-selected={category === 'all'}
            className={`team-tab-btn ${category === 'all' ? 'active' : ''}`}
            onClick={() => setCategory('all')}
          >
            All Videos ({videos.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={`team-tab-btn ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat} ({videos.filter((v) => String(v.category || '') === cat).length})
            </button>
          ))}
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search videos</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search videos…"
            style={{ minWidth: 'min(260px, 78vw)', padding: '9px 12px', borderRadius: 6, border: '1px solid #CCD3DD', fontSize: 13 }}
          />
        </label>
        <Link className="button button-outline" style={{ minHeight: 40, paddingInline: 14 }} href="/gallery">
          <Images size={15} aria-hidden="true" /> Photo Gallery
        </Link>
      </div>

      {loading ? (
        <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gsdd-text-muted)', fontSize: 13 }}>
          <Loader2 size={16} className="spin-animation" aria-hidden="true" /> Loading videos…
        </p>
      ) : error ? (
        <div className="empty-state" role="alert">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Video gallery</p>
          <h2>Videos could not be loaded.</h2>
          <p className="empty-state-description">{error}</p>
          <button type="button" className="button button-blue" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Video gallery</p>
          <h2>{videos.length === 0 ? 'No videos published yet' : 'No videos match these filters'}</h2>
          <p className="empty-state-description">
            {videos.length === 0
              ? 'Programme videos published through Admin Video Management will appear here. In the meantime, browse the photo gallery.'
              : 'Try a different category or search term.'}
          </p>
          <Link className="text-link" href="/gallery">
            <Images size={15} aria-hidden="true" /> Visit the Photo Gallery
          </Link>
        </div>
      ) : (
        <div className="video-gallery-grid">
          {filtered.map((video) => {
            const duration = durationFor(video);
            return (
              <article key={video.id} className="video-card">
                <button
                  type="button"
                  className="video-card-thumb"
                  onClick={() => setSelected(video)}
                  aria-label={`Watch story: ${video.title}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local programme stills */}
                  <img src={thumbnailFor(video)} alt="" loading="lazy" />
                  <span className="video-card-scrim" aria-hidden="true" />
                  <span className="video-card-category">{video.category || 'General'}</span>
                  <span className="video-card-play" aria-hidden="true"><Play size={24} fill="currentColor" /></span>
                  {duration && (
                    <span className="video-card-duration"><Clock3 size={12} aria-hidden="true" /> {duration}</span>
                  )}
                </button>
                <div className="video-card-body">
                  <h3 className="video-card-title">{video.title}</h3>
                  {video.description && <p className="video-card-description">{video.description}</p>}
                  <p className="video-card-meta">
                    {video.createdAt && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <CalendarDays size={13} aria-hidden="true" /> {formatDate(video.createdAt)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelected(video)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'none', border: 0, padding: 0, cursor: 'pointer', color: '#15803d', fontWeight: 700, fontSize: 12 }}
                    >
                      <Play size={12} fill="currentColor" aria-hidden="true" /> Watch story
                    </button>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selected && (() => {
        const embed = verifiedEmbedUrl(selected);
        const watch = safeWatchUrl(selected.videoUrl);
        const duration = durationFor(selected);
        const highlights = highlightsFor(selected);
        return (
          <div
            className="video-showcase-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Video story: ${selected.title}`}
            onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}
          >
            <div className="video-showcase-panel">
              <div className="video-showcase-media">
                {embed ? (
                  <iframe
                    src={embed}
                    title={selected.title}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local programme stills */}
                    <img src={thumbnailFor(selected)} alt="" />
                    <span className="video-card-scrim" aria-hidden="true" />
                    <span className="video-card-play" aria-hidden="true"><Play size={26} fill="currentColor" /></span>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close video story"
                  style={{ position: 'absolute', top: 10, right: 10, display: 'grid', placeItems: 'center', width: 38, height: 38, borderRadius: 8, border: 0, cursor: 'pointer', background: 'rgba(9,21,47,0.85)', color: '#fff' }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="video-showcase-body">
                <span className="team-badge" style={{ alignSelf: 'flex-start' }}>{selected.category || 'General'}</span>
                <h3 style={{ margin: 0, fontSize: 21, lineHeight: 1.35, color: 'var(--gsdd-navy-dark)' }}>{selected.title}</h3>
                {selected.description && (
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.75, color: 'var(--gsdd-text-muted)' }}>{selected.description}</p>
                )}
                {highlights.length > 0 && (
                  <>
                    <strong style={{ fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--gsdd-navy-dark)' }}>Key highlights</strong>
                    <ul className="video-showcase-highlights">
                      {highlights.map((point) => <li key={point}>{point}</li>)}
                    </ul>
                  </>
                )}
                <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '6px 18px', alignItems: 'center', fontSize: 12.5, color: 'var(--gsdd-text-muted)' }}>
                  {selected.createdAt && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CalendarDays size={14} aria-hidden="true" /> Published {formatDate(selected.createdAt)}
                    </span>
                  )}
                  {duration && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <Clock3 size={14} aria-hidden="true" /> Runtime {duration}
                    </span>
                  )}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
                  {watch && (
                    <a
                      href={watch}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button button-blue"
                      style={{ minHeight: 42, textDecoration: 'none' }}
                    >
                      <Play size={15} fill="currentColor" aria-hidden="true" /> Watch on source <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                  <button type="button" className="button button-outline" style={{ minHeight: 42 }} onClick={() => shareVideo(selected)}>
                    {copiedId === selected.id ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
                    {copiedId === selected.id ? 'Link copied' : 'Share this story'}
                  </button>
                  <Link className="button button-outline" style={{ minHeight: 42, textDecoration: 'none' }} href="/gallery" onClick={() => setSelected(null)}>
                    <Images size={15} aria-hidden="true" /> Photo Gallery
                  </Link>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
