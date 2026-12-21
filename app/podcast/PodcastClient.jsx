'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Clock3,
  Loader2,
  Mic,
  Radio,
  Search,
  Share2,
  Users,
  X,
} from 'lucide-react';

const TABS = [
  { id: 'all', label: 'All Episodes' },
  { id: 'video', label: 'Video' },
  { id: 'radio', label: 'Radio Community' },
];

const TAB_TO_MEDIA_TYPE = {
  all: 'all',
  video: 'Video',
  radio: 'Radio Community',
};

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * CSP-safe embed helper: only YouTube / YouTube-nocookie / Vimeo iframe
 * URLs are ever rendered (matching frame-src in next.config.mjs).
 * Watch-page URLs are converted to their official embed form; anything
 * else returns '' and no iframe is rendered.
 */
export function safeEmbedUrl(rawUrl) {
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

function safeAudioUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (clean.startsWith('/')) return clean;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return '';
    // media-src in the CSP allows 'self', blob: and storage.googleapis.com.
    return parsed.hostname.toLowerCase() === 'storage.googleapis.com' ? clean : '';
  } catch {
    return '';
  }
}

function episodeTakeaways(ep) {
  const sentences = String(ep?.description || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 24);
  if (sentences.length) return sentences.slice(0, 3);
  return [
    'Practical guidance recorded with community members on this episode topic.',
    ep?.host ? `Hosted by ${ep.host} with ${ep.guest || 'community guests'}.` : 'Recorded with GSDD Foundation hosts and community guests.',
  ].filter(Boolean);
}

export default function PodcastClient({ initialType = 'all', initialPodcasts = null }) {
  const initialTab = initialType === 'radio' ? 'radio' : initialType === 'video' ? 'video' : 'all';
  const hasInitial = Array.isArray(initialPodcasts);
  const [tab, setTab] = useState(initialTab);
  const [query, setQuery] = useState('');
  const [episodes, setEpisodes] = useState(hasInitial ? initialPodcasts : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [error, setError] = useState('');
  const [selectedEpisode, setSelectedEpisode] = useState(null);

  useEffect(() => {
    if (hasInitial) return undefined;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/documents/?type=podcast', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !data.ok) {
          setError(data?.error || 'Could not load episodes. Please try again shortly.');
          setEpisodes([]);
          return;
        }
        setEpisodes(Array.isArray(data.podcasts) ? data.podcasts : []);
      } catch (err) {
        if (!cancelled && !controller.signal.aborted) {
          setError('Network error while loading episodes. Please try again shortly.');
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

  useEffect(() => {
    if (!selectedEpisode) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedEpisode(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedEpisode]);

  const filtered = useMemo(() => {
    const wanted = TAB_TO_MEDIA_TYPE[tab];
    const q = query.trim().toLowerCase();
    return episodes.filter((ep) => {
      if (wanted !== 'all' && String(ep.mediaType || '') !== wanted) return false;
      if (q) {
        const hay = `${ep.title} ${ep.host} ${ep.guest} ${ep.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [episodes, tab, query]);

  const countFor = (id) => {
    const wanted = TAB_TO_MEDIA_TYPE[id];
    if (wanted === 'all') return episodes.length;
    return episodes.filter((ep) => String(ep.mediaType || '') === wanted).length;
  };

  const selectedEmbed = selectedEpisode ? safeEmbedUrl(selectedEpisode.embedUrl) : '';
  const selectedAudio = selectedEpisode ? safeAudioUrl(selectedEpisode.audioUrl) : '';
  const selectedTakeaways = selectedEpisode ? episodeTakeaways(selectedEpisode) : [];

  return (
    <div>
      <div className="team-filter-tabs" role="tablist" aria-label="Podcast episode type">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`team-tab-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label} ({countFor(item.id)})
          </button>
        ))}
      </div>

      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)', marginBottom: 22 }}>
        <Search size={15} aria-hidden="true" />
        <span className="sr-only">Search episodes</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search episodes, hosts, guests…"
          style={{ minWidth: 'min(340px, 78vw)', padding: '9px 12px', borderRadius: 6, border: '1px solid #CCD3DD', fontSize: 13 }}
        />
      </label>

      {loading ? (
        <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gsdd-text-muted)', fontSize: 13 }}>
          <Loader2 size={16} className="spin-animation" aria-hidden="true" /> Loading episodes…
        </p>
      ) : error ? (
        <div className="empty-state" role="alert">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Podcast &amp; radio</p>
          <h2>Episodes could not be loaded.</h2>
          <p className="empty-state-description">{error}</p>
          <button type="button" className="button button-blue" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Podcast &amp; radio</p>
          <h2>No episodes match these filters.</h2>
          <p className="empty-state-description">
            New video podcasts and Radio Community episodes are published here as they are recorded. Try a different tab or search term.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(360px, 100%), 1fr))', gap: 20 }}>
          {filtered.map((ep) => {
            const embed = safeEmbedUrl(ep.embedUrl);
            const audio = safeAudioUrl(ep.audioUrl);
            const isRadio = String(ep.mediaType || '') === 'Radio Community';
            const hasMedia = Boolean(embed) || (isRadio && Boolean(audio));
            const takeaways = episodeTakeaways(ep);
            return (
              <article key={ep.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, height: '100%', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', aspectRatio: '16 / 9', background: '#09152F' }}>
                  {embed ? (
                    <iframe
                      src={embed}
                      title={ep.title}
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                    />
                  ) : ep.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local programme stills
                    <img
                      src={ep.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#CBD5E1', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: 16, textAlign: 'center' }}>
                      Episode Brief &amp; Transcript Highlights
                    </span>
                  )}
                  <span style={{ position: 'absolute', top: 10, left: 10, display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(9,21,47,0.85)', color: '#fff', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '4px 9px', borderRadius: 999 }}>
                    {isRadio ? <Radio size={12} aria-hidden="true" /> : <Mic size={12} aria-hidden="true" />}
                    {ep.mediaType || 'Video'}
                    {ep.episodeNumber ? <> · Ep. {ep.episodeNumber}</> : null}
                  </span>
                  {ep.duration && (
                    <span style={{ position: 'absolute', bottom: 10, right: 10, display: 'inline-flex', alignItems: 'center', gap: 4, background: 'rgba(9,21,47,0.85)', color: '#fff', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 4 }}>
                      <Clock3 size={12} aria-hidden="true" /> {ep.duration}
                    </span>
                  )}
                </div>

                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 9, flex: 1 }}>
                  <h3 style={{ margin: 0, fontSize: 18, lineHeight: 1.35, color: 'var(--gsdd-navy-dark)' }}>{ep.title}</h3>
                  <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12, color: 'var(--gsdd-text-muted)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <CalendarDays size={13} aria-hidden="true" /> {formatDate(ep.publishedDate)}
                    </span>
                    {ep.host && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Mic size={13} aria-hidden="true" /> Host: {ep.host}
                      </span>
                    )}
                    {ep.guest && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Users size={13} aria-hidden="true" /> Guest: {ep.guest}
                      </span>
                    )}
                  </p>
                  {hasMedia ? (
                    <>
                      {ep.description && (
                        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.65, color: 'var(--gsdd-text-muted)' }}>
                          <strong style={{ color: 'var(--gsdd-navy-dark)' }}>Episode notes:</strong> {ep.description}
                        </p>
                      )}
                      {isRadio && audio && (
                        <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                          <audio controls preload="none" src={audio} aria-label={`Listen to ${ep.title}`} style={{ width: '100%' }} />
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <p style={{ margin: 0, fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#84641D' }}>
                        Episode Brief &amp; Transcript Highlights
                      </p>
                      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.65, color: 'var(--gsdd-text-muted)' }}>
                        {takeaways.slice(0, 3).map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                      <div style={{ marginTop: 'auto', paddingTop: 8 }}>
                        <button type="button" className="button button-blue" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setSelectedEpisode(ep)}>
                          <BookOpen size={15} aria-hidden="true" /> Read Episode Notes
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedEpisode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Episode notes for ${selectedEpisode.title}`}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(9,21,47,0.62)', display: 'grid', placeItems: 'center', padding: 16, overflowY: 'auto' }}
          onClick={(event) => { if (event.target === event.currentTarget) setSelectedEpisode(null); }}
        >
          <div style={{ width: '100%', maxWidth: 720, margin: 'auto', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: 'clamp(20px, 4vw, 32px)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <p className="eyebrow" style={{ margin: 0 }}><span /> Episode Notes</p>
              <button type="button" className="button button-outline" style={{ minHeight: 36, paddingInline: 12 }} onClick={() => setSelectedEpisode(null)}>
                <X size={15} aria-hidden="true" /> Close
              </button>
            </div>
            <h3 style={{ margin: '10px 0 8px', fontSize: 'clamp(20px, 3vw, 26px)', lineHeight: 1.3, color: 'var(--gsdd-navy-dark)' }}>{selectedEpisode.title}</h3>
            <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', fontSize: 12, color: 'var(--gsdd-text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CalendarDays size={13} aria-hidden="true" /> {formatDate(selectedEpisode.publishedDate)}
              </span>
              {selectedEpisode.duration && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock3 size={13} aria-hidden="true" /> {selectedEpisode.duration}
                </span>
              )}
              <span>{selectedEpisode.mediaType || 'Video'}{selectedEpisode.episodeNumber ? ` · Ep. ${selectedEpisode.episodeNumber}` : ''}</span>
            </p>

            {selectedEmbed ? (
              <div style={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 10, overflow: 'hidden', background: '#09152F', marginTop: 18 }}>
                <iframe
                  src={selectedEmbed}
                  title={selectedEpisode.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                />
              </div>
            ) : selectedAudio ? (
              <div style={{ marginTop: 18 }}>
                <audio controls preload="none" src={selectedAudio} aria-label={`Listen to ${selectedEpisode.title}`} style={{ width: '100%' }} />
              </div>
            ) : null}

            {selectedEpisode.description && (
              <p style={{ margin: '18px 0 0', fontSize: 13.5, lineHeight: 1.75, color: 'var(--gsdd-text-body)' }}>{selectedEpisode.description}</p>
            )}

            <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gsdd-navy-dark)', margin: '20px 0 8px' }}>Key Takeaways</h4>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-body)' }}>
              {selectedTakeaways.map((point) => <li key={point}>{point}</li>)}
            </ul>

            <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gsdd-navy-dark)', margin: '20px 0 8px' }}>Host &amp; Guest</h4>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'var(--gsdd-text-body)' }}>
              {selectedEpisode.host ? <><strong>Host:</strong> {selectedEpisode.host}. </> : null}
              {selectedEpisode.guest ? <><strong>Guest:</strong> {selectedEpisode.guest} — joining the conversation with first-hand community experience and practical guidance for listeners.</> : 'Recorded with GSDD Foundation hosts and community guests.'}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginTop: 22, borderTop: '1px solid #e2e8f0', paddingTop: 16 }}>
              <p style={{ margin: 0, flex: '1 1 260px', fontSize: 12.5, lineHeight: 1.65, color: 'var(--gsdd-text-muted)' }}>
                {selectedEmbed || selectedAudio
                  ? 'Listen or watch above, and share this episode with your community group.'
                  : 'Share these episode notes with your community group — the full recording will play right here in this player once published.'}
              </p>
              <button
                type="button"
                className="button button-outline"
                style={{ minHeight: 40 }}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                  } catch {
                    // Clipboard unavailable: the page URL remains shareable from the address bar.
                  }
                }}
              >
                <Share2 size={15} aria-hidden="true" /> Copy Episode Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
