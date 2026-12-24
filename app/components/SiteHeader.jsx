'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  ArrowDown,
  Award,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  Camera,
  ClipboardList,
  Compass,
  CreditCard,
  Download,
  Eye,
  FileText,
  Flag,
  Globe,
  Handshake,
  Heart,
  HeartPulse,
  IdCard,
  Images,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageSquare,
  Network,
  Newspaper,
  Phone,
  Play,
  Radio,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Star,
  Target,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { organization } from '../data/site-data';
import MobileNavigation, { siteNavItems } from './MobileNavigation';
import { LanguageToggle } from './LanguageProvider';
import PortalLoginMenu from './PortalLoginMenu';
import { PortalAccessibilityControls, PortalSearch, PortalSearchInline } from './PortalControls';

// Round 3A + 6A: the Donate nav entry never renders in the desktop Row 2
// nav or the mobile drawer accordion — Donate lives only on the dominant
// emerald button in Row 1 (mobile header pill + the drawer's full-width
// "Donate Now" CTA; the footer keeps its own Donate links untouched).
const DESKTOP_HIDDEN_HREFS = new Set(['/donate/']);

// Round 6A: rich desktop dropdown items, rebuilt from the PortalLoginMenu
// pattern — tinted 28px icon tile + bold title + one-line subtitle, keyed
// by the exact child href so query/hash variants keep distinct copy.
const NAV_ITEM_META = {
  '/about/#mission': { Icon: Target, subtitle: 'Why the foundation exists' },
  '/about/#vision': { Icon: Eye, subtitle: 'Where our work leads' },
  '/impact/': { Icon: TrendingUp, subtitle: 'Results in our communities' },
  '/success-stories/': { Icon: Star, subtitle: 'Stories from the field' },
  '/core-areas/': { Icon: LayoutGrid, subtitle: 'Five pillars of our work' },
  '/about/#goal': { Icon: Flag, subtitle: 'What we aim to build' },
  '/work-sectors/': { Icon: Globe, subtitle: 'Sectors we serve' },
  '/management-body/': { Icon: Users, subtitle: 'Board & leadership' },
  '/advisor-board/': { Icon: ShieldCheck, subtitle: 'Guidance & oversight' },
  '/hr-policy/': { Icon: ScrollText, subtitle: 'People & workplace standards' },
  '/projects/': { Icon: ClipboardList, subtitle: 'Live programmes & budgets' },
  '/healthcard/?tab=apply': { Icon: HeartPulse, subtitle: '₹201 single · ₹499 family' },
  '/healthcard/?tab=download': { Icon: Download, subtitle: 'Re-download your card' },
  '/healthcard/?tab=renew': { Icon: RefreshCw, subtitle: 'Extend your coverage' },
  '/healthcare-partners/': { Icon: Network, subtitle: 'Hospitals, clinics & pharmacies' },
  '/activity-post/': { Icon: Camera, subtitle: 'Field updates & events' },
  '/campaigns/': { Icon: Megaphone, subtitle: 'Community drives & camps' },
  '/member/register/': { Icon: UserPlus, subtitle: 'Join the foundation' },
  '/id-card/?tab=download': { Icon: IdCard, subtitle: 'Get your digital ID' },
  '/id-card/?tab=renew': { Icon: RefreshCw, subtitle: 'Extend your membership' },
  '/id-card/?tab=apply': { Icon: CreditCard, subtitle: 'Apply for a new ID card' },
  '/member-verification/': { Icon: BadgeCheck, subtitle: 'Verify any member ID' },
  '/internships/': { Icon: Handshake, subtitle: 'Volunteer & intern ways in' },
  '/partners/': { Icon: Handshake, subtitle: 'Explore all partner types' },
  '/partners/?category=Franchise': { Icon: Briefcase, subtitle: 'Franchise, DSA & affiliate' },
  '/jobs/': { Icon: Briefcase, subtitle: 'Open coordinator roles' },
  '/jobs/?tier=state': { Icon: MapPin, subtitle: 'State to panchayat network' },
  '/career-guidance/': { Icon: Compass, subtitle: 'Skills & course pathways' },
  '/transparency/': { Icon: ShieldCheck, subtitle: 'CIN, Darpan, 12A & 80G records' },
  '/verify/': { Icon: BadgeCheck, subtitle: 'Check any certificate or receipt' },
  '/audit-report/': { Icon: FileText, subtitle: 'Reports, filings & notices' },
  '/our-certificates/': { Icon: Award, subtitle: 'Registrations & 12A/80G' },
  '/gallery/': { Icon: Images, subtitle: 'Moments from the field' },
  '/video-gallery/': { Icon: Play, subtitle: 'Programmes in motion' },
  '/podcast/': { Icon: Radio, subtitle: 'Voices & community radio' },
  '/news/': { Icon: Newspaper, subtitle: 'Announcements & updates' },
  '/events/calendar/': { Icon: CalendarDays, subtitle: 'Upcoming gatherings' },
  '/our-solution/': { Icon: Lightbulb, subtitle: 'How we solve local challenges' },
  '/contact/': { Icon: Phone, subtitle: 'Offices, phone & email' },
  '/feedback/': { Icon: MessageSquare, subtitle: 'Tell us how we did' },
  '/complaints/': { Icon: Flag, subtitle: 'Raise & track a grievance' },
  '/donate/': { Icon: Heart, subtitle: 'Give with 80G benefit' },
  '/donor-card/': { Icon: CreditCard, subtitle: 'Your donation card' },
  '/donation-history/': { Icon: ScrollText, subtitle: 'Receipts & donor list' },
  '/autopay-donate/': { Icon: RefreshCw, subtitle: 'Recurring monthly giving' },
};

function navItemMeta(href) {
  return (
    NAV_ITEM_META[href] ||
    NAV_ITEM_META[`${normalizePath(href)}/`] || { Icon: ClipboardList, subtitle: 'Explore this section' }
  );
}

function closeMobileDrawer(event) {
  const details = event.currentTarget.closest('details.mobile-nav');
  if (!details) return;
  details.open = false;
  details.querySelector('summary')?.focus({ preventScroll: true });
}

// Desktop dropdowns and the mobile drawer render this exact tree
// (defined in MobileNavigation.jsx) so both navigations always mirror.
const navItems = siteNavItems;

function normalizePath(pathname) {
  if (!pathname) return '/';
  const clean = pathname.split('#')[0].split('?')[0];
  return clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

function getActiveNavHref(pathname) {
  const current = normalizePath(pathname);
  if (current === '/') return '/';

  // 1. Exact top-level match takes highest precedence
  const directMatch = navItems.find((item) => item.href !== '/' && normalizePath(item.href) === current);
  if (directMatch) return directMatch.href;

  // 2. Canonical child ownership mapping (disambiguates shared routes).
  // Every new client route highlights the top item that owns it in the tree.
  const under = (base) => current === base || current.startsWith(`${base}/`);
  if (
    under('/about') || under('/impact') || under('/success-stories') ||
    under('/core-areas') || under('/work-sectors') || under('/management-body') ||
    under('/advisor-board') || under('/hr-policy') || under('/team')
  ) {
    return '/about/';
  }
  if (
    under('/projects') || under('/activity-post') || under('/activities') ||
    under('/campaigns') || under('/events') || under('/internships') ||
    under('/career-guidance') || under('/our-solution') || under('/get-involved')
  ) {
    return '/projects/';
  }
  if (
    under('/healthcard') || under('/healthcare-partners') || under('/medical') ||
    under('/id-card') || under('/member-verification') || under('/membership') ||
    under('/member') || under('/general-members')
  ) {
    return '/healthcard/';
  }
  if (
    under('/transparency') || under('/audit-report') || under('/our-certificates') ||
    under('/verify') || under('/visitor-certificate') || under('/gallery') ||
    under('/video-gallery') || under('/podcast') || under('/news') ||
    under('/press-release') || under('/achievements')
  ) {
    return '/transparency/';
  }
  if (
    under('/partners') || under('/partner') || under('/jobs') || under('/careers')
  ) {
    return '/partners/';
  }
  if (
    under('/donate') || under('/donor-card') || under('/donation-history') ||
    under('/autopay-donate') || under('/donor')
  ) {
    return '/donate/';
  }
  if (
    under('/contact') || under('/feedback') || under('/complaints') ||
    under('/check-status')
  ) {
    return '/contact/';
  }

  // 3. Prefix match on top-level href
  const prefixMatch = navItems.find((item) => item.href !== '/' && current.startsWith(normalizePath(item.href) + '/'));
  if (prefixMatch) return prefixMatch.href;

  // 4. Any remaining child routes
  const childMatch = navItems.find((item) =>
    (item.children || []).some(([, href]) => {
      const childNorm = normalizePath(href);
      return childNorm === current || current.startsWith(childNorm + '/');
    })
  );
  if (childMatch) return childMatch.href;

  return null;
}

function DesktopNavItem({ item, activeHref, currentPath, alignRight = false }) {
  const isActive = activeHref === item.href;
  const [isDismissed, setIsDismissed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsDismissed(false);
        setIsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [isOpen]);

  if (!item.children) {
    return (
      <div className="nav-item" key={item.href}>
        <Link
          className="nav-link"
          href={item.href}
          prefetch={false}
          aria-current={isActive ? 'page' : undefined}
        >
          {item.label}
        </Link>
      </div>
    );
  }

  function handleContainerBlur(e) {
    if (!containerRef.current?.contains(e.relatedTarget)) {
      setIsDismissed(false);
      setIsOpen(false);
    }
  }

  function handleTriggerKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsDismissed(false);
      setIsOpen(true);
      requestAnimationFrame(() => menuRef.current?.querySelector('a')?.focus());
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsDismissed(true);
    }
  }

  function handleMenuKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsDismissed(true);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const links = Array.from(menuRef.current?.querySelectorAll('a') || []);
      const currentIndex = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        const nextIndex = (currentIndex + 1) % links.length;
        links[nextIndex]?.focus();
      } else {
        if (currentIndex <= 0) {
          triggerRef.current?.focus();
        } else {
          links[currentIndex - 1]?.focus();
        }
      }
    }
  }

  const menuId = `desktop-menu-${item.href.replace(/[^a-zA-Z0-9]/g, '-')}`;
  const isWide = item.children.length >= 6;

  return (
    <div
      ref={containerRef}
      className="nav-item nav-dropdown"
      key={item.href}
      onBlur={handleContainerBlur}
      onFocus={() => setIsOpen(true)}
      onMouseEnter={() => { setIsDismissed(false); setIsOpen(true); }}
      onMouseLeave={() => {
        if (!containerRef.current?.contains(document.activeElement)) setIsOpen(false);
      }}
    >
      <Link
        ref={triggerRef}
        className="nav-link"
        href={item.href}
        prefetch={false}
        style={{ whiteSpace: 'nowrap' }}
        aria-current={isActive ? 'page' : undefined}
        aria-haspopup="true"
        aria-expanded={isOpen && !isDismissed}
        aria-controls={menuId}
        onKeyDown={handleTriggerKeyDown}
      >
        {item.label}
        <ArrowDown size={12} strokeWidth={2.5} aria-hidden="true" />
      </Link>
      <div
        id={menuId}
        ref={menuRef}
        className={`nav-dropdown-menu${isWide ? ' nav-dropdown-menu--wide' : ''}`}
        style={{
          display: isOpen && !isDismissed ? 'grid' : 'none',
          ...(isWide
            ? { minWidth: '560px', gridTemplateColumns: '1fr 1fr', gap: '2px 8px', padding: '10px' }
            : { minWidth: '300px', maxWidth: '360px' }),
          ...(alignRight ? { left: 'auto', right: 0 } : {}),
        }}
        role="group"
        aria-label={`${item.label} submenu`}
        onKeyDown={handleMenuKeyDown}
      >
        {item.children.map(([label, href], index) => {
          const childPath = normalizePath(href);
          const isChildActive = currentPath === childPath;
          const { Icon, subtitle } = navItemMeta(href);
          // Odd counts in the 2-column wide menu: the last card spans both
          // columns so the grid never ends in a blank empty rectangle.
          const spansFullRow =
            isWide && index === item.children.length - 1 && item.children.length % 2 === 1;
          return (
            <Link
              href={href}
              key={`${label}-${href}`}
              prefetch={false}
              aria-current={isChildActive ? 'page' : undefined}
              className={`nav-dropdown-item${isChildActive ? ' active' : ''}${spansFullRow ? ' nav-dropdown-item--span' : ''}`}
            >
              <span className="nav-dropdown-icon" aria-hidden="true"><Icon size={15} strokeWidth={2} /></span>
              <span className="nav-dropdown-text">
                <strong>{label}</strong>
                <small>{subtitle}</small>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function MobileNavItem({ item, activeHref, currentPath }) {
  const isActive = activeHref === item.href;
  const isDirectActive = currentPath === normalizePath(item.href);
  const [isOpen, setIsOpen] = useState(isActive);

  useEffect(() => { setIsOpen(isActive); }, [currentPath, isActive]);

  if (!item.children) {
    return (
      <div className="nav-item" key={item.href}>
        <Link
          className="nav-link"
          href={item.href}
          prefetch={false}
          aria-current={isDirectActive ? 'page' : undefined}
        >
          {item.label}
        </Link>
      </div>
    );
  }

  return (
    <details
      className="nav-item mobile-nav-group"
      key={item.href}
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary
        className="nav-link"
        aria-current={isDirectActive ? 'page' : (isActive ? 'true' : undefined)}
      >
        {item.label}
        <ArrowDown size={12} strokeWidth={2.5} aria-hidden="true" />
      </summary>
      <div className="nav-dropdown-menu">
        <Link
          href={item.href}
          prefetch={false}
          aria-current={isDirectActive ? 'page' : undefined}
          className={isDirectActive ? 'active' : undefined}
        >
          Overview
        </Link>
        {item.children.map(([label, href]) => {
          const childPath = normalizePath(href);
          const isChildActive = currentPath === childPath;
          return (
            <Link
              href={href}
              key={`${label}-${href}`}
              prefetch={false}
              aria-current={isChildActive ? 'page' : undefined}
              className={isChildActive ? 'active' : undefined}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </details>
  );
}

function NavigationLinks({ mobile = false, pathname = '/' }) {
  const currentPath = normalizePath(pathname);
  const activeHref = getActiveNavHref(pathname);

  if (mobile) {
    // No duplicate Donate accordion entry: the drawer already ends with the
    // dominant full-width emerald "Donate Now" CTA (and the mobile header
    // carries the emerald Donate pill).
    return navItems
      .filter((item) => !DESKTOP_HIDDEN_HREFS.has(item.href))
      .map((item) => (
      <MobileNavItem
        key={item.href}
        item={item}
        activeHref={activeHref}
        currentPath={currentPath}
      />
    ));
  }

  const desktopItems = navItems.filter((item) => !DESKTOP_HIDDEN_HREFS.has(item.href));
  return desktopItems.map((item, index) => (
    <DesktopNavItem
      key={item.href}
      item={item}
      activeHref={activeHref}
      currentPath={currentPath}
      alignRight={index >= desktopItems.length - 2}
    />
  ));
}

export default function SiteHeader() {
  const pathname = usePathname() || '/';
  const currentPath = normalizePath(pathname);
  const isDonate = currentPath === '/donate' || currentPath.startsWith('/donate/');

  return (
    <header className="site-header redesigned-site-header gp-site-header">
      {/* Tier 1: Top Utility & Accessibility Strip */}
      <div className="gp-utility-bar">
        <div className="gp-container gp-utility-inner">
          <div className="gp-utility-identity">
            <span className="gp-status-dot" aria-hidden="true" />
            <span>Section 8 Nonprofit &middot; Raniganj, Bihar, India</span>
          </div>
          <div className="gp-utility-tools">
            <LanguageToggle compact />
            <span className="gp-utility-divider" aria-hidden="true" />
            <div className="gp-a11y-inline">
              <PortalAccessibilityControls />
            </div>
            <span className="gp-utility-divider" aria-hidden="true" />
            <a className="gp-utility-link" href="#main">
              Screen Reader
            </a>
            <Link
              className="gp-utility-icon-link"
              href="/member/login/"
              prefetch={false}
              aria-label="Member portal login"
              title="Member Portal Login"
            >
              <UserCheck size={15} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Tier 2: Main Brand, Center Global Search & Login/Donate Actions */}
      <div className="gp-brand-bar">
        <div className="gp-container gp-brand-inner">
          <Link className="brand" href="/" prefetch={false}>
            <span className="brand-logo-wrap">
              <Image
                className="brand-logo"
                src="/logo.png"
                alt=""
                width={44}
                height={44}
              />
            </span>
            <span className="brand-copy">
              <strong className="brand-wordmark">GSDD <span>Foundation</span></strong>
              <small>GLOBAL SKILLS &amp; DIGITAL DEVELOPMENT FOUNDATION</small>
              <small className="brand-hindi" lang="hi">ग्लोबल स्किल्स एवं डिजिटल डेवलपमेंट फाउंडेशन</small>
              <span className="sr-only"> home</span>
            </span>
          </Link>

          <div className="gp-search-slot">
            <PortalSearchInline />
          </div>

          <div className="gp-brand-actions portal-header-actions">
            <PortalLoginMenu label="Login or Register" />
            <Link
              className="button button-donate header-donate"
              href="/donate/"
              prefetch={false}
              aria-current={isDonate ? 'page' : undefined}
            >
              <Heart size={15} fill="currentColor" aria-hidden="true" /> Donate
            </Link>
            <MobileNavigation>
              <div className="mobile-drawer-head">
                <Link className="mobile-drawer-brand" href="/" prefetch={false} onClick={closeMobileDrawer}>
                  <Image src="/logo.png" alt="" width={36} height={36} />
                  <span>GSDD <strong>Foundation</strong></span>
                </Link>
                <button
                  type="button"
                  className="mobile-drawer-close"
                  aria-label="Close navigation menu"
                  onClick={closeMobileDrawer}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="mobile-drawer-tools">
                <LanguageToggle />
                <PortalAccessibilityControls />
                <PortalSearch />
                <a className="redesign-phone mobile-drawer-phone" href={`tel:${organization.phoneHref}`}>
                  <Phone size={15} aria-hidden="true" />
                  <span>{organization.phone}</span>
                </a>
              </div>
              <NavigationLinks mobile pathname={pathname} />
              <PortalLoginMenu label="Login or Register" />
              <Link
                className="button mobile-drawer-apply"
                href="/member/register/"
                prefetch={false}
              >
                Apply for Membership
              </Link>
              <Link
                className="button mobile-drawer-donate"
                href="/donate/"
                prefetch={false}
                aria-current={isDonate ? 'page' : undefined}
              >
                <Heart size={15} fill="currentColor" aria-hidden="true" /> Donate Now
              </Link>
            </MobileNavigation>
          </div>
        </div>
      </div>

      {/* Tier 3: Solid Deep Forest Green Navigation Bar */}
      <div className="portal-nav-row redesigned-nav-row gp-nav-bar">
        <div className="gp-container gp-nav-inner">
          <nav className="desktop-nav" aria-label="Main navigation">
            <NavigationLinks pathname={pathname} />
          </nav>
        </div>
      </div>
    </header>
  );
}
