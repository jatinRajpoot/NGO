'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowDown, IdCard, Heart, Handshake, MapPin, BarChart3, Users, ShieldCheck, UserPlus } from 'lucide-react';
import Link from 'next/link';

const loginGroups = [
  {
    label: 'Community & Partners',
    roles: [
      { label: 'Member Login', href: '/member/login/', subtitle: 'ID card, profile & receipts', Icon: IdCard },
      { label: 'New Member Registration', href: '/member/register/', subtitle: 'Apply for GSDD membership', Icon: UserPlus },
      { label: 'Donor Login', href: '/donor/login/', subtitle: '80G receipts & history', Icon: Heart },
      { label: 'Partner Login', href: '/partner/login/', subtitle: 'Franchise, DSA & referrals', Icon: Handshake },
    ],
  },
  {
    label: 'Administration & Staff',
    roles: [
      { label: 'Coordinator Login', href: '/coordinator/login/', subtitle: 'District & field portal', Icon: MapPin },
      { label: 'Manager Login', href: '/manager/login/', subtitle: 'Regional analytics', Icon: BarChart3 },
      { label: 'Team Member Login', href: '/team/login/', subtitle: 'Staff workspace', Icon: Users },
      { label: 'Admin Login', href: '/admin/login/', subtitle: 'Super Admin panel', Icon: ShieldCheck },
    ],
  },
];

function normalizeLoginPath(pathname) {
  if (!pathname) return '/';
  const clean = String(pathname).split('#')[0].split('?')[0];
  return clean.length > 1 && clean.endsWith('/') ? clean.slice(0, -1) : clean;
}

export default function PortalLoginMenu({ label = 'Login' } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const detailsRef = useRef(null);
  const summaryRef = useRef(null);
  const menuRef = useRef(null);
  const pathname = usePathname() || '/';
  const currentPath = normalizeLoginPath(pathname);

  const isLoginActive =
    currentPath === '/admin' || currentPath.startsWith('/admin/') ||
    currentPath === '/member' || currentPath.startsWith('/member/') ||
    currentPath === '/donor' || currentPath.startsWith('/donor/') ||
    currentPath === '/team' || currentPath.startsWith('/team/') ||
    currentPath === '/coordinator' || currentPath.startsWith('/coordinator/') ||
    currentPath === '/manager' || currentPath.startsWith('/manager/') ||
    currentPath === '/partner' || currentPath.startsWith('/partner/');

  // Close on pathname change
  useEffect(() => {
    setIsOpen(false);
    setIsDismissed(false);
  }, [pathname]);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event) {
      if (detailsRef.current && !detailsRef.current.contains(event.target)) {
        setIsOpen(false);
        setIsDismissed(false);
      }
    }

    document.addEventListener('pointerdown', handleClickOutside);
    return () => document.removeEventListener('pointerdown', handleClickOutside);
  }, [isOpen]);

  function handleToggle(event) {
    setIsOpen(event.currentTarget.open);
    if (event.currentTarget.open) {
      setIsDismissed(false);
    }
  }

  function handleSummaryKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      }
      setIsDismissed(false);
      setTimeout(() => {
        const firstFocusable = menuRef.current?.querySelector('a, button:not([disabled])');
        firstFocusable?.focus();
      }, 0);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setIsDismissed(true);
      summaryRef.current?.focus();
    }
  }

  function handleMenuKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setIsDismissed(true);
      summaryRef.current?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const focusables = Array.from(
        menuRef.current?.querySelectorAll('a, button:not([disabled])') || []
      );
      const currentIndex = focusables.indexOf(document.activeElement);
      if (event.key === 'ArrowDown') {
        const nextIndex = (currentIndex + 1) % focusables.length;
        focusables[nextIndex]?.focus();
      } else {
        if (currentIndex <= 0) {
          summaryRef.current?.focus();
        } else {
          focusables[currentIndex - 1]?.focus();
        }
      }
    }
  }

  function handleBlur(event) {
    if (!detailsRef.current?.contains(event.relatedTarget)) {
      setIsOpen(false);
      setIsDismissed(false);
    }
  }

  return (
    <details
      ref={detailsRef}
      className="nav-item nav-dropdown portal-login-menu"
      open={isOpen}
      onToggle={handleToggle}
      onBlur={handleBlur}
      onMouseLeave={() => setIsDismissed(false)}
    >
      <summary
        ref={summaryRef}
        className="nav-link"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-current={isLoginActive ? 'page' : undefined}
        onKeyDown={handleSummaryKeyDown}
      >
        {label} <ArrowDown size={12} strokeWidth={2.5} aria-hidden="true" />
      </summary>
      <div
        ref={menuRef}
        className="nav-dropdown-menu portal-login-options"
        style={{ display: isOpen && !isDismissed ? 'grid' : 'none', left: 'auto', right: 0 }}
        role="menu"
        aria-label="Portal logins"
        onKeyDown={handleMenuKeyDown}
      >
        {loginGroups.map((group, groupIndex) => (
          <div className="portal-login-group" key={group.label}>
            {groupIndex > 0 && <div className="portal-login-divider" aria-hidden="true" />}
            <p className="portal-login-group-label" role="presentation">{group.label}</p>
            {group.roles.map(({ label, href, subtitle, Icon }) => {
              const itemPath = normalizeLoginPath(href);
              const isItemActive = currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);
              return (
                <div className="portal-login-option" key={label} role="none">
                  {href ? (
                    <Link
                      href={href}
                      title={label === 'Partner Login' ? 'Partner Login — Franchise, DSA, Affiliate & NGO Partner' : undefined}
                      role="menuitem"
                      aria-current={isItemActive ? 'page' : undefined}
                      className={`portal-login-item${isItemActive ? ' active' : ''}`}
                      onClick={() => {
                        setIsOpen(false);
                        setIsDismissed(false);
                      }}
                    >
                      <span className="portal-login-icon" aria-hidden="true"><Icon size={17} strokeWidth={2} /></span>
                      <span className="portal-login-text">
                        <strong>{label}</strong>
                        <small>{subtitle}</small>
                      </span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled
                      aria-disabled="true"
                    >
                      {label}
                    </button>
                  )}
                  {!href && <span className="portal-coming-soon">Coming soon</span>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </details>
  );
}
