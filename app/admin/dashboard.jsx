'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  LayoutGrid, Globe, Users, UserCog, Award, HandHeart, CalendarClock,
  MessageSquare, CalendarCheck, TrendingUp, User, Lock, LogOut,
  Loader2, Menu, X, ArrowUpRight, ArrowRight, Bell, ChevronRight, Check,
  FileText, Newspaper, Cake, QrCode, ScrollText, Settings, Briefcase, FolderKanban, HeartHandshake,
  HeartPulse, Handshake, KeyRound, Building2, PanelLeftClose, PanelLeftOpen, Search, Sparkles
} from 'lucide-react';

import './sections/admin-sections.css';
import { AdminUtilityHeader, AdminBottomQuickBar } from './sections/AdminChromeBar';
import WebsiteManagement from './sections/WebsiteManagement';

const SectionFallback = () => (
  <div style={{ padding: '48px 24px', textAlign: 'center', color: '#676B78', fontSize: 13 }}>
    Loading module…
  </div>
);

const AdminOverviewSection = dynamic(() => import('./sections/AdminOverviewSection'), { loading: SectionFallback });
const PostsActivitySection = dynamic(() => import('./sections/PostsActivitySection'), { loading: SectionFallback });
const NewsManagementSection = dynamic(() => import('./sections/NewsManagementSection'), { loading: SectionFallback });
const OperationsManagementSection = dynamic(() => import('./sections/OperationsManagementSection'), { loading: SectionFallback });
const BeneficiariesSupportSection = dynamic(() => import('./sections/BeneficiariesSupportSection'), { loading: SectionFallback });
const BirthdayWishesSection = dynamic(() => import('./sections/BirthdayWishesSection'), { loading: SectionFallback });
const WebsiteQrSection = dynamic(() => import('./sections/WebsiteQrSection'), { loading: SectionFallback });
const LetterHeadSection = dynamic(() => import('./sections/LetterHeadSection'), { loading: SectionFallback });
const SoftwareUpdateSection = dynamic(() => import('./sections/SoftwareUpdateSection'), { loading: SectionFallback });
const MembershipSuiteSection = dynamic(() => import('./sections/MembershipSuiteSection'), { loading: SectionFallback });
const CoordinatorSection = dynamic(() => import('./sections/CoordinatorSection'), { loading: SectionFallback });
const DonationManagement = dynamic(() => import('./sections/DonationManagement'), { loading: SectionFallback });
const RecurringDonations = dynamic(() => import('./sections/RecurringDonations'), { loading: SectionFallback });
const AdminProfileSection = dynamic(() => import('./sections/AdminProfileSection'), { loading: SectionFallback });
const SecuritySection = dynamic(() => import('./sections/SecuritySection'), { loading: SectionFallback });
const HealthcareSection = dynamic(() => import('./sections/HealthcareSection'), { loading: SectionFallback });
const HospitalManagementSection = dynamic(() => import('./sections/HospitalManagementSection'), { loading: SectionFallback });
const PartnersGuidanceSection = dynamic(() => import('./sections/PartnersGuidanceSection'), { loading: SectionFallback });
const DocumentsCommunitySection = dynamic(() => import('./sections/DocumentsCommunitySection'), { loading: SectionFallback });
const RoleAccountsSection = dynamic(() => import('./sections/RoleAccountsSection'), { loading: SectionFallback });

// Contra Editorial grouped sidebar navigation. Keys remain unchanged for full
// hash-routing compatibility (#overview, #gallery, #healthcare, #hospitals, …).
const NAV_GROUPS = [
  {
    group: 'CORE',
    items: [
      { key: 'overview', label: 'Overview', icon: LayoutGrid },
      { key: 'website', label: 'Website & Gallery', icon: Globe },
      { key: 'posts', label: 'Posts & Activity', icon: FileText },
      { key: 'news', label: 'News Management', icon: Newspaper },
      { key: 'reports', label: 'Reports & 80G', icon: TrendingUp },
    ],
  },
  {
    group: 'DONATIONS & HEALTH',
    items: [
      { key: 'donations', label: 'Donations', icon: HandHeart },
      { key: 'recurring', label: 'AutoPay & Recurring', icon: CalendarClock },
      { key: 'healthcare', label: 'Health Cards', icon: HeartPulse },
      { key: 'hospitals', label: 'Hospitals', icon: Building2 },
      { key: 'appointments', label: 'Appointments', icon: CalendarCheck },
      { key: 'support', label: 'Beneficiaries & Support', icon: HeartHandshake },
    ],
  },
  {
    group: 'MEMBERS & PEOPLE',
    items: [
      { key: 'membership', label: 'Members & IDs', icon: Users },
      { key: 'member-suite', label: 'Governance Suite', icon: Award },
      { key: 'team', label: 'Team Directory', icon: UserCog },
      { key: 'certificates', label: 'Certificates', icon: Award },
      { key: 'coordinators', label: 'Coordinators', icon: Briefcase },
      { key: 'role-accounts', label: 'Role Logins', icon: KeyRound },
      { key: 'birthday', label: 'Birthday Wishes', icon: Cake },
    ],
  },
  {
    group: 'OPERATIONS & PARTNERS',
    items: [
      { key: 'operations', label: 'Operations Suite', icon: FolderKanban },
      { key: 'partners-guidance', label: 'Partners & Guidance', icon: Handshake },
      { key: 'messages', label: 'Messages & Notices', icon: MessageSquare },
    ],
  },
  {
    group: 'DOCUMENTS & SYSTEM',
    items: [
      { key: 'documents-community', label: 'Audits, Podcast & Feedback', icon: ScrollText },
      { key: 'qr', label: 'Website QR', icon: QrCode },
      { key: 'letterhead', label: 'Letter Head', icon: ScrollText },
      { key: 'software', label: 'System Settings', icon: Settings },
      { key: 'profile', label: 'Admin Profile', icon: User },
      { key: 'security', label: 'Security & Password', icon: Lock },
    ],
  },
];

const navItems = NAV_GROUPS.flatMap((group) => group.items);
const itemByKey = Object.fromEntries(navItems.map((item) => [item.key, item]));

export default function AdminDashboard() {
  const [activeKey, setActiveKey] = useState('overview');
  const [websiteSubTab, setWebsiteSubTab] = useState('gallery');
  const [menuOpen, setMenuOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const toastTimerRef = useRef(null);
  const notificationWrapRef = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast('');
    }, 3000);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
  }, []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem('gsdd_admin_rail_collapsed') === '1') {
        setRailCollapsed(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!notificationsOpen && !menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setMenuOpen(false);
      }
    };
    const onPointerDown = (event) => {
      if (notificationsOpen && notificationWrapRef.current && !notificationWrapRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [notificationsOpen, menuOpen]);

  const toggleRail = () => {
    setRailCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('gsdd_admin_rail_collapsed', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const focusQuickJump = () => {
    setMenuOpen(false);
    const input = document.querySelector('.admin-global-search-input');
    if (input instanceof HTMLElement) {
      input.focus();
    }
  };

  // Support hash routing e.g. #membership, #gallery, #hospitals, #security, #website
  useEffect(() => {
    const syncFromHash = () => {
      const fromHash = window.location.hash.replace('#', '');
      if (fromHash === 'gallery') {
        setActiveKey('website');
        setWebsiteSubTab('gallery');
      } else if (itemByKey[fromHash]) {
        setActiveKey(fromHash);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const selectSection = (key) => {
    setActiveKey(key);
    setMenuOpen(false);
    if (window.location.hash !== `#${key}`) {
      window.history.replaceState(null, '', `#${key}`);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError('');

    try {
      const response = await fetch('/api/admin/auth/logout/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        let message = 'Unable to sign out. Please try again.';
        try {
          const data = await response.json();
          if (data?.error === 'forbidden_origin') {
            message = 'Unable to sign out. Refresh the page and try again.';
          }
        } catch {}
        setLogoutError(message);
        notify(message);
        return;
      }
      window.location.assign('/admin/login/');
    } catch {
      const message = 'Unable to sign out. Check your connection and try again.';
      setLogoutError(message);
      notify(message);
    } finally {
      setLoggingOut(false);
    }
  };

  const currentNav = itemByKey[activeKey] || navItems[0];

  return (
    <div className={`admin-root${railCollapsed ? ' admin-rail-collapsed' : ''}`}>
      {/* Mobile Backdrop */}
      {menuOpen && (
        <div
          className="admin-mobile-backdrop"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Contra Obsidian Sidebar Rail */}
      <aside className={`admin-sidebar${menuOpen ? ' admin-sidebar-open' : ''}`}>
        <div className="admin-sidebar-card">
          <div className="admin-sb-head">
            <div className="admin-sb-org">
              <span className="admin-sb-logo-wrap" aria-hidden="true">
                <img className="admin-sb-logo" src="/logo.png" alt="" width={24} height={24} />
              </span>
              {!railCollapsed && (
                <span className="admin-sb-org-copy">
                  <strong className="admin-sb-title">gsdd</strong>
                </span>
              )}
            </div>
            <button
              type="button"
              className="admin-rail-toggle"
              onClick={toggleRail}
              aria-expanded={!railCollapsed}
              aria-label={railCollapsed ? 'Expand navigation rail' : 'Collapse navigation rail'}
              title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {railCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          </div>

          {/* Workspace Profile Header (Contra style) */}
          <div className="admin-sb-profile">
            <span className="admin-sb-avatar">GF</span>
            {!railCollapsed && (
              <div className="admin-sb-user-text">
                <strong>Super Admin</strong>
                <small>GSDD Foundation</small>
              </div>
            )}
          </div>

          <hr className="admin-sb-divider" />

          {/* Featured Public Website Shortcut */}
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="admin-sb-featured"
            title={railCollapsed ? 'Open Public Website' : undefined}
          >
            <span className="admin-sb-featured-left">
              <span className="admin-sb-featured-dot" aria-hidden="true">
                <Sparkles size={10} />
              </span>
              {!railCollapsed && <span>Public Website</span>}
            </span>
            {!railCollapsed && <ArrowRight size={14} aria-hidden="true" />}
          </a>

          {!railCollapsed && (
            <button
              type="button"
              className="admin-sb-quickjump"
              onClick={focusQuickJump}
              aria-label="Quick jump to any module (Ctrl+K)"
            >
              <span className="admin-sb-qj-left">
                <Search size={13} aria-hidden="true" />
                <span>Quick jump…</span>
              </span>
              <kbd>Ctrl+K</kbd>
            </button>
          )}

          <hr className="admin-sb-divider" />

          {/* Grouped Navigation */}
          <nav className="admin-sb-nav" aria-label="Admin Navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.group} className="admin-sb-group">
                {!railCollapsed && <div className="admin-sb-group-label">{group.group}</div>}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`admin-sb-item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={railCollapsed ? item.label : undefined}
                      title={railCollapsed ? item.label : undefined}
                      onClick={() => selectSection(item.key)}
                    >
                      <Icon size={16} strokeWidth={1.75} className="admin-sb-item-icon" />
                      {!railCollapsed && <span className="admin-sb-item-label">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <hr className="admin-sb-divider" />

          {/* Bottom Sign Out Strip */}
          <div className="admin-sb-user-box">
            {!railCollapsed && (
              <div className="admin-sb-suite-meta">
                <strong>Section 8 Suite</strong>
                <small>Raniganj HQ</small>
              </div>
            )}
            <button
              type="button"
              className="admin-sb-logout-btn"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign Out of Admin"
              aria-label="Sign out"
            >
              {loggingOut ? (
                <Loader2 size={15} className="spin" />
              ) : (
                <LogOut size={15} />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Porcelain Workspace */}
      <main className="admin-main">
        <h1 className="sr-only">Admin Dashboard</h1>

        {/* Clean Contra Sticky Topbar */}
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <button
              className="admin-icon-button admin-mobile-menu"
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="admin-breadcrumb">
              {activeKey === 'overview' ? (
                <strong className="admin-topbar-page-title">Dashboard</strong>
              ) : (
                <>
                  <button
                    type="button"
                    className="admin-crumb-link"
                    onClick={() => selectSection('overview')}
                  >
                    Dashboard
                  </button>
                  <ChevronRight size={13} />
                  <strong>{currentNav.label}</strong>
                </>
              )}
            </div>
          </div>

          <div className="admin-topbar-search">
            <AdminUtilityHeader variant="topbar" activeKey={activeKey} onNavigate={selectSection} />
          </div>

          <div className="admin-topbar-actions">
            <button
              type="button"
              className="ct-verified-pill"
              onClick={() => selectSection('donations')}
              title="Open 80G Donations & Receipts"
            >
              <Sparkles size={13} className="ct-verified-spark" aria-hidden="true" />
              <span>80G Verified</span>
            </button>

            <div className="admin-notification-wrap" ref={notificationWrapRef}>
              <button
                className="admin-icon-button admin-bell"
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((o) => !o)}
              >
                <Bell size={16} />
                <i />
              </button>
              {notificationsOpen && (
                <div className="admin-notification-popover">
                  <div>
                    <strong>System Notifications</strong>
                    <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications">
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <p>
                    <span className="admin-notice-dot" />
                    <span>
                      <b>Admin Suite Operational</b>
                      <small>All modules connected and verified</small>
                    </span>
                  </p>
                  <p>
                    <span className="admin-notice-dot admin-notice-dot-gold" />
                    <span>
                      <b>Raniganj HQ Workspace</b>
                      <small>Authenticated session · GSDD Foundation</small>
                    </span>
                  </p>
                </div>
              )}
            </div>

            <a className="admin-view-site" href="/" target="_blank" rel="noopener noreferrer">
              <span>View site</span>
              <ArrowUpRight size={13} />
            </a>

            <button
              className="admin-button admin-button-outline"
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign out of administration dashboard"
            >
              {loggingOut ? (
                <>
                  <Loader2 size={14} className="spin" />
                  <span>Signing out…</span>
                </>
              ) : (
                <>
                  <LogOut size={14} />
                  <span>Sign out</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Content Workspace */}
        <div className="admin-content">
          {logoutError && (
            <div
              className="admin-preview-banner"
              role="alert"
              style={{ borderColor: '#FECDD3', background: '#FFF1F2', color: '#9F1239', marginBottom: 20 }}
            >
              <span className="admin-preview-symbol" style={{ background: '#E11D48', color: '#fff' }}>!</span>
              <p><strong>Sign out notice</strong><span>{logoutError}</span></p>
            </div>
          )}

          {activeKey === 'overview' && <AdminOverviewSection onNavigate={selectSection} notify={notify} />}
          {activeKey === 'website' && <WebsiteManagement notify={notify} initialTab={websiteSubTab} />}
          {activeKey === 'posts' && <PostsActivitySection notify={notify} />}
          {activeKey === 'news' && <NewsManagementSection notify={notify} />}
          {activeKey === 'operations' && <OperationsManagementSection notify={notify} />}
          {activeKey === 'membership' && <MembershipSuiteSection notify={notify} />}
          {activeKey === 'member-suite' && <MembershipSuiteSection notify={notify} />}
          {activeKey === 'team' && <MembershipSuiteSection key="team" notify={notify} />}
          {activeKey === 'certificates' && <MembershipSuiteSection key="certificates" initialModule="certificates" notify={notify} />}
          {activeKey === 'birthday' && <BirthdayWishesSection notify={notify} />}
          {activeKey === 'donations' && <DonationManagement notify={notify} />}
          {activeKey === 'coordinators' && <CoordinatorSection notify={notify} />}
          {activeKey === 'recurring' && <RecurringDonations notify={notify} />}
          {activeKey === 'messages' && <MembershipSuiteSection key="notices" initialModule="notices" notify={notify} />}
          {activeKey === 'support' && <BeneficiariesSupportSection notify={notify} />}
          {activeKey === 'healthcare' && <HealthcareSection notify={notify} />}
          {activeKey === 'hospitals' && <HospitalManagementSection notify={notify} />}
          {activeKey === 'appointments' && <HealthcareSection key="appointments" notify={notify} />}
          {activeKey === 'partners-guidance' && <PartnersGuidanceSection notify={notify} />}
          {activeKey === 'documents-community' && <DocumentsCommunitySection notify={notify} />}
          {activeKey === 'role-accounts' && <RoleAccountsSection notify={notify} />}
          {activeKey === 'reports' && <AdminOverviewSection onNavigate={selectSection} notify={notify} />}
          {activeKey === 'qr' && <WebsiteQrSection notify={notify} />}
          {activeKey === 'letterhead' && <LetterHeadSection notify={notify} />}
          {activeKey === 'software' && <SoftwareUpdateSection notify={notify} />}
          {activeKey === 'profile' && (
            <AdminProfileSection notify={notify} onGoToSecurity={() => selectSection('security')} />
          )}
          {activeKey === 'security' && <SecuritySection notify={notify} />}
          <AdminBottomQuickBar activeKey={activeKey} onNavigate={selectSection} />

          <footer className="admin-footer">
            <span>GLOBAL SKILLS &amp; DIGITAL DEVELOPMENT FOUNDATION &middot; SECTION 8 ADMIN SUITE</span>
            <span>HTTP-only verified session</span>
          </footer>
        </div>
      </main>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="admin-toast" role="status">
          <span><Check size={14} /></span>
          {toast}
        </div>
      )}
    </div>
  );
}
