'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';

// Single source of truth for the primary navigation tree. SiteHeader renders
// this exact tree on desktop (dropdowns) and inside this mobile drawer, so
// desktop and mobile navigation can never drift apart.
export const siteNavItems = [
  { label: 'Home', href: '/' },
  {
    label: 'About Us',
    href: '/about/',
    children: [
      ['Mission', '/about/#mission'],
      ['Vision', '/about/#vision'],
      ['Impact', '/impact/'],
      ['Success Stories', '/success-stories/'],
      ['Key Programs & Core Areas', '/core-areas/'],
      ['Our Goal', '/about/#goal'],
      ['Work Sectors', '/work-sectors/'],
      ['Management Body', '/management-body/'],
      ['Advisor Board Trustee', '/advisor-board/'],
      ['HR Policy', '/hr-policy/'],
    ],
  },
  {
    label: 'Programs',
    href: '/projects/',
    children: [
      ['Active Projects', '/projects/'],
      ['Program Activity', '/activity-post/'],
      ['Campaigns', '/campaigns/'],
      ['Events & Calendar', '/events/calendar/'],
      ['Join Us / Volunteering & Internship', '/internships/'],
      ['Career Guidance', '/career-guidance/'],
      ['Our Solution', '/our-solution/'],
    ],
  },
  {
    label: 'Health Card',
    href: '/healthcard/',
    children: [
      ['Apply Health Card', '/healthcard/?tab=apply'],
      ['Download Old Health Card', '/healthcard/?tab=download'],
      ['Renew Health Card', '/healthcard/?tab=renew'],
      ['Healthcare Partner Network', '/healthcare-partners/'],
      ['Download ID Card', '/id-card/?tab=download'],
      ['Renew ID Card', '/id-card/?tab=renew'],
      ['Member Verification', '/member-verification/'],
    ],
  },
  {
    label: 'Transparency',
    href: '/transparency/',
    children: [
      ['Statutory Registrations', '/transparency/'],
      ['Audit Report', '/audit-report/'],
      ['Our Certificates & 12A/80G', '/our-certificates/'],
      ['Verify a Document', '/verify/'],
      ['Latest News', '/news/'],
      ['Photo Gallery', '/gallery/'],
      ['Video Gallery', '/video-gallery/'],
      ['Podcast & Radio', '/podcast/'],
    ],
  },
  {
    label: 'Partners',
    href: '/partners/',
    children: [
      ['Our Partners — 10 Categories', '/partners/'],
      ['Franchise / DSA / Affiliate', '/partners/?category=Franchise'],
      ['All Jobs', '/jobs/'],
      ['State / District / Block / Panchayat Coordinator', '/jobs/?tier=state'],
      ['Member Apply', '/member/register/'],
      ['Apply Card', '/id-card/?tab=apply'],
    ],
  },
  {
    label: 'Donate',
    href: '/donate/',
    children: [
      ['Donate Now', '/donate/'],
      ['Donor Card', '/donor-card/'],
      ['Donor Receipt & List of Donors', '/donation-history/'],
      ['Auto Pay Recurring', '/autopay-donate/'],
    ],
  },
  {
    label: 'Contact',
    href: '/contact/',
    children: [
      ['Contact Us', '/contact/'],
      ['Feedback', '/feedback/'],
      ['Complaints', '/complaints/'],
    ],
  },
];

export default function MobileNavigation({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsRef = useRef(null);
  const summaryRef = useRef(null);
  const navRef = useRef(null);
  const pathname = usePathname();

  // Close drawer when pathname changes
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Handle escape key & focus restoration
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        summaryRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Handle click outside to dismiss
  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event) {
      if (detailsRef.current && !detailsRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  // Focus trap / keyboard cycling within mobile navigation when open
  const handleKeyDown = useCallback(
    (event) => {
      if (!isOpen || event.key !== 'Tab') return;

      const details = detailsRef.current;
      const summary = summaryRef.current;
      if (!details || !summary) return;

      // Get all focusable elements inside details that are visible
      const focusables = Array.from(
        details.querySelectorAll(
          'summary, a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => {
        // Must not be within another closed details element
        const ancestorDetails = el.closest('details:not([open])');
        if (ancestorDetails && ancestorDetails !== details &&
            !(el.tagName === 'SUMMARY' && el.parentElement === ancestorDetails)) {
          return false;
        }
        return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement;
      });

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    },
    [isOpen]
  );

  // Close when an anchor link is clicked inside nav
  function handleNavClick(event) {
    const anchor = event.target?.closest?.('a');
    if (anchor) {
      setIsOpen(false);
    }
  }

  function handleToggle(event) {
    setIsOpen(event.currentTarget.open);
  }

  return (
    <details
      ref={detailsRef}
      className="mobile-nav"
      open={isOpen}
      onToggle={handleToggle}
      onKeyDown={handleKeyDown}
    >
      <summary
        ref={summaryRef}
        aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={isOpen}
        aria-controls="mobile-nav-panel"
      >
        <span className="mobile-nav-line" aria-hidden="true" />
        <span className="mobile-nav-line" aria-hidden="true" />
        <span className="mobile-nav-line" aria-hidden="true" />
        <span className="sr-only">{isOpen ? 'Close menu' : 'Menu'}</span>
      </summary>
      <nav
        id="mobile-nav-panel"
        ref={navRef}
        aria-label="Mobile navigation"
        onClick={handleNavClick}
      >
        {isOpen ? children : null}
      </nav>
    </details>
  );
}
