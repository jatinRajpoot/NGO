'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

const sitePages = [
  { label: 'Home', href: '/', terms: 'home foundation welcome' },
  { label: 'About the foundation', href: '/about', terms: 'about mission vision organisation organization' },
  { label: 'Management team', href: '/team', terms: 'team founders leadership people' },
  { label: 'Management body', href: '/management-body', terms: 'management body trustees leadership directory' },
  { label: 'General members', href: '/general-members', terms: 'general members verified roster' },
  { label: 'Member verification', href: '/member-verification', terms: 'member verification lookup id reg' },
  { label: 'Forgot password', href: '/forgot-password', terms: 'forgot password reset account' },
  { label: 'Projects', href: '/projects', terms: 'projects programmes programs' },
  { label: 'Photo gallery', href: '/gallery', terms: 'activities photos gallery pictures media' },
  { label: 'Core areas', href: '/core-areas', terms: 'focus areas health education skills digital women' },
  { label: 'Work sectors', href: '/work-sectors', terms: 'sectors services' },
  { label: 'News and updates', href: '/news', terms: 'news updates latest circular announcements' },
  { label: 'Activity posts', href: '/activity-post', terms: 'activity posts field updates community events' },
  { label: 'Press & media releases', href: '/press-release', terms: 'press release media coverage announcements' },
  { label: 'Achievements & milestones', href: '/achievements', terms: 'achievements milestones impact recognition' },
  { label: 'Events', href: '/events', terms: 'events camps workshops' },
  { label: 'Internships', href: '/internships', terms: 'internships student verify certificate' },
  { label: 'Verify Internship Certificate', href: '/internships/verify-certificate', terms: 'verify internship certificate' },
  { label: 'Careers & Jobs', href: '/careers', terms: 'careers jobs openings hiring' },
  { label: 'Campaigns', href: '/campaigns', terms: 'campaign donation fundraising crowdfunding' },
  { label: 'Monthly Auto-Pay', href: '/autopay-donate', terms: 'autopay recurring monthly donation mandate' },
  { label: 'Donation History', href: '/donation-history', terms: 'donation history receipts ledger' },
  { label: 'Membership', href: '/membership', terms: 'membership join member' },
  { label: 'Volunteer', href: '/get-involved#volunteer', terms: 'volunteer volunteering participate' },
  { label: 'Beneficiaries directory', href: '/beneficiaries', terms: 'beneficiaries aid welfare directory' },
  { label: 'Apply for beneficiary aid', href: '/beneficiaries/apply', terms: 'apply beneficiary request help' },
  { label: 'Complaints and suggestions', href: '/complaints', terms: 'complaint grievance feedback suggestion' },
  { label: 'Check complaint status', href: '/check-status', terms: 'check complaint status track ticket' },
  { label: 'Verify a document', href: '/verify', terms: 'verify verification document certificate' },
  { label: 'Transparency and registrations', href: '/transparency', terms: 'transparency registration credentials' },
  { label: 'Contact', href: '/contact', terms: 'contact email phone address' },
  { label: 'Privacy policy', href: '/privacy-policy', terms: 'privacy personal data' },
  { label: 'Terms of use', href: '/terms', terms: 'terms use website' },
  { label: 'Refund policy', href: '/refund-policy', terms: 'refund donation policy' },
  { label: 'Health Card', href: '/healthcard/', terms: 'health card apply download renew healthcard card hub' },
  { label: 'Healthcare Partner Network', href: '/healthcare-partners/', terms: 'healthcare partner network hospitals clinics doctors pharmacies labs healthcare partners' },
  { label: 'Our Partners', href: '/partners/', terms: 'partners partner ngo school coaching college hospital farmer csr franchise dsa affiliate' },
  { label: 'All Jobs', href: '/jobs/', terms: 'jobs all jobs coordinator state district block panchayat hiring vacancies' },
  { label: 'Career Guidance', href: '/career-guidance/', terms: 'career guidance training program skills course training skills' },
  { label: 'Audit Report', href: '/audit-report/', terms: 'audit report annual report financial report approvals government letter transparency' },
  { label: 'Our Certificates', href: '/our-certificates/', terms: 'our certificates legal certificate tax status 12a 80g achievement certificate certificates' },
  { label: 'Podcast & Radio', href: '/podcast/', terms: 'podcast radio video radio community podcast' },
  { label: 'Advisor Board Trustee', href: '/advisor-board/', terms: 'advisor board trustee advisors trustees' },
  { label: 'HR Policy', href: '/hr-policy/', terms: 'hr policy organisation human resources policy' },
  { label: 'Feedback', href: '/feedback/', terms: 'feedback suggestion opinion response' },
  { label: 'ID Card Hub', href: '/id-card/', terms: 'id card download renew apply member id card identity' },
  { label: 'Donor Card', href: '/donor-card/', terms: 'donor card donor id card downloads' },
  { label: 'Events Calendar', href: '/events/calendar/', terms: 'events calendar calendar upcoming events schedule' },
  { label: 'Our Solution', href: '/our-solution/', terms: 'our solution solution digital ngo software platform' },
  { label: 'Impact', href: '/impact/', terms: 'impact stories outcomes reach impact' },
  { label: 'Success Stories', href: '/success-stories/', terms: 'success stories stories testimonials achievements' },
  { label: 'Video Gallery', href: '/video-gallery/', terms: 'video gallery videos films media video' },
  { label: 'Member Apply', href: '/member/register/', terms: 'member apply register membership registration join apply' },
  { label: 'Coordinator Login', href: '/coordinator/login/', terms: 'coordinator login portal sign in' },
  { label: 'Manager Login', href: '/manager/login/', terms: 'manager login portal sign in' },
  { label: 'Partner Login', href: '/partner/login/', terms: 'partner login franchise dsa affiliate portal sign in' },
];

const fontSizes = [12, 13, 14, 15, 16];
const defaultFontSize = 13;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // Treat unavailable storage as "no preference saved" instead of crashing.
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The control still works for this visit when storage is unavailable.
  }
}

export function PortalAccessibilityControls() {
  const pathname = usePathname() || '/';
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const [fontSize, setFontSize] = useState(defaultFontSize);
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    const savedFont = Number(readStorage('gsdd-portal-font-size'));
    const savedContrast = readStorage('gsdd-portal-high-contrast') === 'true';
    const nextFont = fontSizes.includes(savedFont) ? savedFont : defaultFontSize;
    setFontSize(nextFont);
    setHighContrast(savedContrast);

    if (isAdminRoute) {
      document.body.classList.remove('high-contrast');
      document.documentElement.style.removeProperty('--base-font-size');
      return;
    }

    if (nextFont !== defaultFontSize) {
      document.documentElement.style.setProperty('--base-font-size', `${nextFont}px`);
    } else {
      document.documentElement.style.removeProperty('--base-font-size');
    }
    document.body.classList.toggle('high-contrast', savedContrast);
  }, [isAdminRoute]);

  function changeFont(delta) {
    const nextFont = Math.max(12, Math.min(16, fontSize + delta));
    setFontSize(nextFont);
    if (!isAdminRoute) {
      document.documentElement.style.setProperty('--base-font-size', `${nextFont}px`);
    }
    writeStorage('gsdd-portal-font-size', String(nextFont));
  }

  function resetFont() {
    setFontSize(defaultFontSize);
    if (!isAdminRoute) {
      document.documentElement.style.removeProperty('--base-font-size');
    }
    writeStorage('gsdd-portal-font-size', String(defaultFontSize));
  }

  function toggleContrast() {
    const next = !highContrast;
    setHighContrast(next);
    if (!isAdminRoute) {
      document.body.classList.toggle('high-contrast', next);
    }
    writeStorage('gsdd-portal-high-contrast', String(next));
  }

  return <div className="portal-accessibility" role="group" aria-label="Accessibility controls">
    <span className="portal-control-label">Text size</span>
    <button type="button" onClick={() => changeFont(-1)} aria-label="Decrease text size" disabled={fontSize <= 12}><span aria-hidden="true">A−</span></button>
    <button type="button" onClick={resetFont} aria-label={`Reset text size to ${defaultFontSize} pixels`}><span aria-hidden="true">A</span></button>
    <button type="button" onClick={() => changeFont(1)} aria-label="Increase text size" disabled={fontSize >= 16}><span aria-hidden="true">A+</span></button>
    <button type="button" className="portal-contrast-toggle" onClick={toggleContrast} aria-pressed={highContrast}>{highContrast ? 'Standard view' : 'High contrast'}</button>
    <span className="sr-only" role="status">
      {`Text size ${fontSize} pixels. ${highContrast ? 'High contrast on.' : 'Standard contrast.'}`}
    </span>
  </div>;
}

// Isolated leaf: only this component re-renders every second, not its
// parent tree. The interval pauses while the tab is hidden and syncs
// immediately when the tab becomes visible again.
export function LiveClock() {
  const [dateTime, setDateTime] = useState('');
  useEffect(() => {
    let timer = null;
    const update = () => setDateTime(new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(new Date()));
    const start = () => {
      update();
      if (timer === null) timer = window.setInterval(update, 1000);
    };
    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) stop();
      else start();
    };
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);
  return <time className="portal-clock" aria-label={dateTime ? `Current Indian Standard Time: ${dateTime}` : 'Indian Standard Time clock'}>{dateTime || 'IST clock loading'} <strong>IST</strong></time>;
}

export function PortalClock() {
  return <LiveClock />;
}

function searchSitePages(value) {
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return [];
  return sitePages.filter((page) => `${page.label} ${page.terms}`.toLowerCase().includes(normalized));
}

export function PortalSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const inputRef = useRef(null);
  const resultsRef = useRef(null);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const results = useMemo(() => searchSitePages(submittedQuery).slice(0, 6), [submittedQuery]);

  // Search results belong to the page where the search was made, so clear
  // them whenever navigation takes the visitor elsewhere.
  useEffect(() => {
    setSubmittedQuery('');
    setIsSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (submittedQuery) resultsRef.current?.focus();
  }, [submittedQuery]);

  // Close the popover on outside pointerdown and return focus to the trigger.
  useEffect(() => {
    if (!isSearchOpen) return undefined;
    function handlePointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsSearchOpen(false);
        setSubmittedQuery('');
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isSearchOpen]);

  function closeResults(refocus = false) {
    setSubmittedQuery('');
    if (refocus && inputRef.current) inputRef.current.focus();
  }

  function closeSearch(refocus = false) {
    setIsSearchOpen(false);
    setSubmittedQuery('');
    if (refocus && triggerRef.current) triggerRef.current.focus();
  }

  function toggleSearch() {
    setIsSearchOpen((open) => {
      const next = !open;
      if (!next) setSubmittedQuery('');
      return next;
    });
    if (!isSearchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    const value = query.trim();
    if (!value) return;
    const matches = searchSitePages(value);
    if (matches.length === 1) {
      // A single confident match jumps straight to the page; skip the panel
      // so it does not follow the visitor into the navigation.
      setSubmittedQuery('');
      setIsSearchOpen(false);
      router.push(matches[0].href);
      return;
    }
    setSubmittedQuery(value);
  }

  return <div ref={wrapRef} className="portal-search-wrap" onKeyDown={(event) => { if (event.key === 'Escape' && isSearchOpen) { event.preventDefault(); closeSearch(true); } }}>
    <button
      ref={triggerRef}
      type="button"
      className="portal-search-trigger"
      aria-expanded={isSearchOpen}
      aria-controls="portal-site-search-panel"
      aria-label={isSearchOpen ? 'Close website search' : 'Open website search'}
      title="Search this website"
      onClick={toggleSearch}
    >
      <Search size={18} aria-hidden="true" />
    </button>
    {isSearchOpen && <div className="portal-search-popover" id="portal-site-search-panel">
      <form className="portal-search" role="search" onSubmit={submitSearch}>
        <label className="sr-only" htmlFor="portal-site-search">Search this website</label>
        <input ref={inputRef} id="portal-site-search" value={query} onChange={(event) => { setQuery(event.target.value); setSubmittedQuery(''); }} placeholder="Search this website" autoComplete="off" />
        <button type="submit">Search</button>
      </form>
      {submittedQuery && <div ref={resultsRef} tabIndex={-1} className="portal-search-results" role="region" aria-label="Search results">
        <strong>Results for “{submittedQuery}”</strong>
        {results.length ? <ul>{results.map((page) => <li key={page.href}><Link href={page.href} onClick={() => closeSearch()}>{page.label}</Link></li>)}</ul> : <p>No matching pages. Try “news”, “projects” or “contact”.</p>}
        <button type="button" className="portal-search-close" onClick={() => closeResults(true)}>Close results</button>
      </div>}
    </div>}
  </div>;
}

export function PortalSearchInline() {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const liveResults = useMemo(() => searchSitePages(query).slice(0, 7), [query]);

  useEffect(() => {
    setIsOpen(false);
    setQuery('');
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handlePointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  function handleSubmit(event) {
    event.preventDefault();
    const value = query.trim();
    if (!value) {
      inputRef.current?.focus();
      return;
    }
    const matches = searchSitePages(value);
    if (matches.length === 1) {
      setIsOpen(false);
      setQuery('');
      router.push(matches[0].href);
      return;
    }
    setIsOpen(true);
  }

  return (
    <div
      ref={wrapRef}
      className="gp-inline-search-wrap"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          setIsOpen(false);
          inputRef.current?.focus();
        }
      }}
    >
      <form className="gp-inline-search-form" role="search" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="gp-portal-search">
          Search notices, programs, cards, hospital network
        </label>
        <span className="gp-inline-search-icon" aria-hidden="true">
          <Search size={17} strokeWidth={2} />
        </span>
        <input
          ref={inputRef}
          id="gp-portal-search"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(Boolean(event.target.value.trim()));
          }}
          onFocus={() => {
            if (query.trim()) setIsOpen(true);
          }}
          placeholder="Search notices, programs, cards, hospital network..."
          autoComplete="off"
        />
        <button type="submit">Search</button>
      </form>
      {isOpen && query.trim() && (
        <div className="gp-inline-search-results" role="region" aria-label="Website search results">
          <div className="gp-inline-search-results-head">
            <span>
              Matches for <strong>“{query.trim()}”</strong>
            </span>
            <button type="button" className="gp-inline-search-close" onClick={() => setIsOpen(false)}>
              Close
            </button>
          </div>
          {liveResults.length ? (
            <ul>
              {liveResults.map((page) => (
                <li key={page.href}>
                  <Link href={page.href} prefetch={false} onClick={() => { setIsOpen(false); setQuery(''); }}>
                    <span>{page.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: '6px 4px', fontSize: '13px', color: 'var(--gp-muted)' }}>
              No matching pages found. Try “health card”, “hospital”, “projects”, “audit”, or “donate”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Ticker pause toggle for the header accessibility popover. It drives the
// same manualPaused state inside PortalAnnouncements via custom events so
// the pill button and this toggle always stay in sync.
export function PortalTickerPauseToggle() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    function onTickerState(event) {
      setPaused(Boolean(event.detail?.paused));
    }
    window.addEventListener('gsdd-ticker-state', onTickerState);
    return () => window.removeEventListener('gsdd-ticker-state', onTickerState);
  }, []);

  function toggleTicker() {
    const next = !paused;
    setPaused(next);
    window.dispatchEvent(new CustomEvent('gsdd-ticker-toggle', { detail: { paused: next } }));
  }

  return <button type="button" className="portal-ticker-toggle" aria-pressed={paused} onClick={toggleTicker}>{paused ? 'Resume announcements' : 'Pause announcements'}</button>;
}

// Graceful fallback shown only until (or unless) live published news loads.
// These point at real foundation services instead of claiming nothing exists.
const fallbackAnnouncements = [
  { text: 'Health Card applications are open — apply, download or renew your Health Card.', href: '/healthcard/' },
  { text: 'Coordinator recruitment is open — explore State, District, Block and Panchayat coordinator roles.', href: '/jobs/' },
  { text: '80G donations are active — donate online and receive your donor receipt.', href: '/donate/' },
  { text: 'Upcoming events and camps are listed in the events calendar.', href: '/events/calendar/' },
];

export function PortalAnnouncements() {
  const [index, setIndex] = useState(0);
  const [items, setItems] = useState(fallbackAnnouncements);
  const [manualPaused, setManualPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  // Live ticker: published news from /api/news/ replaces the fallback copy
  // as soon as it loads. Any failure keeps the graceful fallback above.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/news/', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('news unavailable'))))
      .then((data) => {
        if (cancelled) return;
        const news = Array.isArray(data?.news) ? data.news : Array.isArray(data?.items) ? data.items : [];
        const live = news
          .filter((item) => item && item.title)
          .slice(0, 4)
          .map((item) => ({
            text: `Latest news: ${item.title}`,
            href: item.slug ? `/news/${item.slug}/` : item.id ? `/news/${item.id}/` : '/news/',
          }));
        if (live.length) setItems(live);
      })
      .catch(() => {
        // Keep the fallback announcements when live news cannot be loaded.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    setManualPaused(true);
    return undefined;
  }, []);

  // Pause the ticker in background tabs to save CPU/battery; it resumes
  // (from the same announcement) when the tab becomes visible again.
  useEffect(() => {
    const onVisibilityChange = () => setTabHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (manualPaused || tabHidden) return undefined;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % Math.max(items.length, 1)),
      6000
    );
    return () => window.clearInterval(timer);
  }, [manualPaused, tabHidden, items.length]);

  // External pause toggles (accessibility popover) drive the same
  // manualPaused state; pill changes are broadcast back for sync.
  useEffect(() => {
    function onTickerToggle(event) {
      setManualPaused(Boolean(event.detail?.paused));
    }
    window.addEventListener('gsdd-ticker-toggle', onTickerToggle);
    return () => window.removeEventListener('gsdd-ticker-toggle', onTickerToggle);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('gsdd-ticker-state', { detail: { paused: manualPaused } }));
  }, [manualPaused]);

  const currentAnnouncement = items[Math.min(index, Math.max(items.length - 1, 0))] || fallbackAnnouncements[0];

  return <div className="portal-announcements">
    <strong className="portal-announcements-label"><span className="portal-announcements-label-full">Latest announcements</span><span className="portal-announcements-label-short" aria-hidden="true">Update</span></strong>
    <Link className="portal-announcement-link" href={currentAnnouncement.href} title={currentAnnouncement.text}>{currentAnnouncement.text}</Link>
    <button type="button" className="portal-announcement-control" onClick={() => setManualPaused((value) => !value)} aria-label={manualPaused ? 'Play announcements' : 'Pause announcements'}>{manualPaused ? 'Play' : 'Pause'}</button>
  </div>;
}
