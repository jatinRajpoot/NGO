'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
} from 'lucide-react';

const OFFICIAL_NOTICES = [
  {
    id: 'notice-digital-skills',
    badge: '05 Mar',
    category: 'Programs & Skills',
    title: 'Free Digital Skills & Youth Awareness Drive Opens Registration in Raniganj',
    href: '/projects/digital-literacy-and-cyber-awareness/',
  },
  {
    id: 'notice-maternal-health',
    badge: '20 Feb',
    category: 'Health & Camps',
    title: 'Preventive Health & Maternal Hygiene Awareness Camp Summary',
    href: '/projects/health-and-hygiene-awareness/',
  },
  {
    id: 'notice-hospital-network',
    badge: 'Notice',
    category: 'Hospital & Network',
    title: 'Empanelled Hospital Network & Partner Clinics Directory Update',
    href: '/healthcare-partners/',
  },
  {
    id: 'notice-skill-workshop',
    badge: 'Notice',
    category: 'Programs & Skills',
    title: 'Skill Training & Livelihood Workshop Registration Details',
    href: '/career-guidance/',
  },
  {
    id: 'notice-statutory-compliance',
    badge: 'Notice',
    category: 'Statutory & Compliance',
    title: 'Annual Statutory & Section 8 Compliance Disclosure',
    href: '/transparency/',
  },
  {
    id: 'notice-healthcard-enrolment',
    badge: 'Notice',
    category: 'Health & Camps',
    title: 'Swasthya Suraksha Health Card — Single & Family Enrolment Guidelines',
    href: '/healthcard/',
  },
  {
    id: 'notice-coordinator-hiring',
    badge: 'Notice',
    category: 'Programs & Skills',
    title: 'State, District, Block & Panchayat Coordinator Recruitment Notice',
    href: '/jobs/',
  },
  {
    id: 'notice-audit-reports',
    badge: 'Notice',
    category: 'Statutory & Compliance',
    title: 'Audited Financial Reports, Section 12A/80G & Darpan Certificates Vault',
    href: '/audit-report/',
  },
  {
    id: 'notice-partner-onboarding',
    badge: 'Notice',
    category: 'Hospital & Network',
    title: 'Institutional, Healthcare, CSR & Franchise Partner Onboarding Open',
    href: '/partners/',
  },
  {
    id: 'notice-id-verification',
    badge: 'Notice',
    category: 'Statutory & Compliance',
    title: 'Online Member ID Card & QR Certificate Verification Portal Live',
    href: '/verify/',
  },
];

const FALLBACK_CALENDAR = [
  {
    id: 'cal-digital-workshop',
    dateLabel: 'Mar 05',
    title: 'Digital Literacy Workshop',
    location: 'Raniganj, Araria',
    bucket: 'Upcoming',
    href: '/events/calendar/',
  },
  {
    id: 'cal-maternal-camp',
    dateLabel: 'Feb 20',
    title: 'Maternal Health Awareness Camp',
    location: 'Araria District',
    bucket: 'Upcoming',
    href: '/events/calendar/',
  },
  {
    id: 'cal-livelihood-batch',
    dateLabel: 'Q2',
    title: 'Livelihood Skill Batch Induction',
    location: 'Women’s Training Centre',
    bucket: 'Upcoming',
    href: '/events/calendar/',
  },
  {
    id: 'cal-medical-camp',
    dateLabel: 'Annual',
    title: 'Community Medical Checkup Camp',
    location: 'Partner Clinic Network',
    bucket: 'Upcoming',
    href: '/events/calendar/',
  },
  {
    id: 'cal-public-schemes',
    dateLabel: 'Monthly',
    title: 'Public Services & Welfare Scheme Desk',
    location: 'Raniganj Office',
    bucket: 'Ongoing',
    href: '/events/calendar/',
  },
  {
    id: 'cal-internship-intake',
    dateLabel: 'Open',
    title: 'Student Internship & Volunteer Orientation',
    location: 'Bihar & Remote',
    bucket: 'Ongoing',
    href: '/internships/',
  },
];

const NOTICE_CATEGORIES = [
  'All Notices',
  'News & Updates',
  'Programs & Skills',
  'Health & Camps',
  'Hospital & Network',
  'Statutory & Compliance',
];

const CALENDAR_VIEWS = ['Upcoming', 'Ongoing', 'All'];
const PAGE_SIZE = 5;

function formatShortDate(iso) {
  if (!iso) return 'Notice';
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return 'Notice';
    return parsed.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return 'Notice';
  }
}

function formatCalendarDate(iso) {
  if (!iso) return 'Scheduled';
  try {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return String(iso).slice(0, 8);
    return parsed.toLocaleDateString('en-IN', {
      month: 'short',
      day: '2-digit',
    });
  } catch {
    return 'Scheduled';
  }
}

export default function HomePortalBoard({ initialNews = [], initialEvents = [] }) {
  const [selectedCategory, setSelectedCategory] = useState('All Notices');
  const [page, setPage] = useState(1);
  const [calendarIndex, setCalendarIndex] = useState(0);

  const allNotices = useMemo(() => {
    const liveNewsItems = (Array.isArray(initialNews) ? initialNews : [])
      .filter((item) => item && item.title)
      .map((item, idx) => ({
        id: `live-news-${item.id || idx}`,
        badge: formatShortDate(item.createdAt),
        category: 'News & Updates',
        title: item.title,
        href: item.slug || item.id ? `/news/${item.slug || item.id}/` : '/news/',
      }));
    return [...liveNewsItems, ...OFFICIAL_NOTICES];
  }, [initialNews]);

  const filteredNotices = useMemo(() => {
    if (selectedCategory === 'All Notices') return allNotices;
    return allNotices.filter((item) => item.category === selectedCategory);
  }, [allNotices, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredNotices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleNotices = filteredNotices.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const calendarView = CALENDAR_VIEWS[calendarIndex];
  const calendarItems = useMemo(() => {
    const liveEvents = (Array.isArray(initialEvents) ? initialEvents : [])
      .filter((evt) => evt && evt.title)
      .map((evt, idx) => ({
        id: `live-evt-${evt.id || idx}`,
        dateLabel: formatCalendarDate(evt.date),
        title: evt.title,
        location: evt.location || 'GSDD Foundation',
        bucket: String(evt.status || '').toLowerCase().includes('ongoing') ? 'Ongoing' : 'Upcoming',
        href: evt.slug ? `/events/${evt.slug}/` : '/events/calendar/',
      }));
    const merged = liveEvents.length ? [...liveEvents, ...FALLBACK_CALENDAR] : FALLBACK_CALENDAR;
    if (calendarView === 'All') return merged.slice(0, 5);
    const matching = merged.filter((item) => item.bucket === calendarView);
    return (matching.length ? matching : merged).slice(0, 4);
  }, [initialEvents, calendarView]);

  const pageNumbers = Array.from({ length: Math.min(totalPages, 4) }, (_, idx) => idx + 1);

  return (
    <section className="gp-portal-hub" aria-label="Notice board, quick links and foundation calendar">
      <div className="gp-container gp-portal-hub-grid">
        {/* Left Column: Notice Board */}
        <div className="gp-card" aria-labelledby="gp-notice-board-title">
          <div className="gp-card-head">
            <h2 id="gp-notice-board-title">Notice Board</h2>
            <Link className="gp-card-view-all" href="/news/" prefetch={false}>
              View All <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="gp-notice-filter-row">
            <label htmlFor="gp-notice-category" className="sr-only">
              Filter notices by category
            </label>
            <select
              id="gp-notice-category"
              className="gp-notice-select"
              value={selectedCategory}
              onChange={(event) => {
                setSelectedCategory(event.target.value);
                setPage(1);
              }}
            >
              {NOTICE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <span className="gp-notice-count">
              Showing {visibleNotices.length} of {filteredNotices.length} announcements
            </span>
          </div>

          <div className="gp-notice-list" role="list">
            {visibleNotices.length ? (
              visibleNotices.map((notice) => (
                <Link
                  key={notice.id}
                  href={notice.href}
                  prefetch={false}
                  className="gp-notice-row"
                  role="listitem"
                >
                  <span className="gp-notice-badge">{notice.badge}</span>
                  <span className="gp-notice-title">{notice.title}</span>
                  <span className="gp-notice-icons" aria-hidden="true">
                    <FileText size={16} strokeWidth={1.8} />
                    <ChevronRight size={16} strokeWidth={2} />
                  </span>
                </Link>
              ))
            ) : (
              <p style={{ margin: '12px 0', fontSize: '14px', color: 'var(--gp-muted)' }}>
                No notices in this category right now. Select “All Notices” to view all announcements.
              </p>
            )}
          </div>

          {totalPages > 1 && (
            <nav className="gp-pagination" aria-label="Notice board pagination">
              <button
                type="button"
                className="gp-page-btn"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={14} aria-hidden="true" /> Previous
              </button>
              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`gp-page-btn${safePage === num ? ' is-active' : ''}`}
                  aria-current={safePage === num ? 'page' : undefined}
                  onClick={() => setPage(num)}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                className="gp-page-btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight size={14} aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>

        {/* Right Column: Direct Citizen Services + Embedded 80G Donate Strip + GSDD Calendar */}
        <aside className="gp-portal-sidebar" aria-label="Quick services and upcoming calendar">
          <div className="gp-card fr-services-panel" aria-labelledby="gp-quick-links-title">
            <div className="gp-card-head" style={{ marginBottom: '16px' }}>
              <h2 id="gp-quick-links-title">Direct Citizen Services</h2>
              <Link className="gp-card-view-all" href="/transparency/" prefetch={false}>
                All portals <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
            <div className="gp-quick-grid fr-quick-grid">
              <Link className="gp-quick-tile fr-quick-btn" href="/healthcard/" prefetch={false}>
                <span>Health Card</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link className="gp-quick-tile fr-quick-btn" href="/id-card/" prefetch={false}>
                <span>Member ID</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link className="gp-quick-tile fr-quick-btn" href="/healthcare-partners/" prefetch={false}>
                <span>Hospital Network</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
              <Link className="gp-quick-tile fr-quick-btn" href="/verify/" prefetch={false}>
                <span>Verify QR / Cert</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div className="fr-obsidian-donate-strip">
              <div>
                <small>80G TAX-EXEMPT &middot; OPEN LEDGER</small>
                <strong>Support grassroots impact in Bihar</strong>
              </div>
              <Link className="fr-donate-pill-white" href="/donate/?amount=1500" prefetch={false}>
                Donate ₹1,500 <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="gp-card" aria-labelledby="gp-calendar-title">
            <div className="gp-calendar-head">
              <h2 id="gp-calendar-title">GSDD Calendar</h2>
              <div className="gp-calendar-head-right">
                <div className="gp-calendar-switcher" role="group" aria-label="Filter calendar events">
                  <button
                    type="button"
                    aria-label="Previous calendar view"
                    onClick={() =>
                      setCalendarIndex((idx) => (idx - 1 + CALENDAR_VIEWS.length) % CALENDAR_VIEWS.length)
                    }
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                  </button>
                  <span>{calendarView}</span>
                  <button
                    type="button"
                    aria-label="Next calendar view"
                    onClick={() => setCalendarIndex((idx) => (idx + 1) % CALENDAR_VIEWS.length)}
                  >
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
                <Link className="gp-card-view-all" href="/events/calendar/" prefetch={false}>
                  View All <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <ol className="gp-timeline">
              {calendarItems.map((item) => (
                <li key={item.id} className="gp-timeline-item">
                  <span className="gp-timeline-date">{item.dateLabel}</span>
                  <span className="gp-timeline-rail" aria-hidden="true">
                    <span className="gp-timeline-dot" />
                  </span>
                  <div>
                    <Link className="gp-timeline-link" href={item.href} prefetch={false}>
                      {item.title}
                    </Link>
                    {item.location && <span className="gp-timeline-meta">{item.location}</span>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </section>
  );
}
