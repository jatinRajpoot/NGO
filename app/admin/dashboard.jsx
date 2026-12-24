'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  LayoutGrid, Globe, Users, UserCog, Award, HandHeart, CalendarClock,
  MessageSquare, CalendarCheck, TrendingUp, User, Lock, LogOut,
  Loader2, Menu, X, ArrowUpRight, Bell, ChevronRight, Check,
  FileText, Newspaper, Cake, QrCode, ScrollText, Settings, Briefcase, FolderKanban, HeartHandshake,
  HeartPulse, Handshake, KeyRound, Building2
} from 'lucide-react';

import './sections/admin-sections.css';
import { AdminUtilityHeader, AdminBottomQuickBar } from './sections/AdminChromeBar';
import WebsiteManagement from './sections/WebsiteManagement';

const SectionFallback = () => (
  <div style={{ padding: '48px 24px', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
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

// Video-parity grouped sidebar (Videos 1/5/7): dark-navy shell, crisp
// uppercase group headers. Keys are unchanged for hash-routing compat
// (#overview, #gallery, #healthcare, #partners-guidance, …) plus the 4 new
// modules: healthcare, partners-guidance, documents-community, role-accounts.
const NAV_GROUPS = [
  {
    group: 'CORE',
    items: [
      { key: 'overview', label: 'Dashboard Overview', icon: LayoutGrid },
      { key: 'website', label: 'Website Management', icon: Globe },
      { key: 'posts', label: 'Posts & Activity', icon: FileText },
      { key: 'news', label: 'News Management', icon: Newspaper },
      { key: 'reports', label: 'Reports & Analytics', icon: TrendingUp },
    ],
  },
  {
    group: 'MEMBERS & ROLES',
    items: [
      { key: 'membership', label: 'Membership Management', icon: Users },
      { key: 'member-suite', label: 'Members Suite & Governance', icon: Award },
      { key: 'team', label: 'Team Management', icon: UserCog },
      { key: 'certificates', label: 'Certificate Management', icon: Award },
      { key: 'birthday', label: 'Birthday Wishes', icon: Cake },
      { key: 'role-accounts', label: 'Manager & Partner Logins', icon: KeyRound },
      { key: 'coordinators', label: 'Coordinators & Collections', icon: Briefcase },
    ],
  },
  {
    group: 'DONATIONS & HEALTH',
    items: [
      { key: 'donations', label: 'Donation Management', icon: HandHeart },
      { key: 'recurring', label: 'Recurring Donations', icon: CalendarClock },
      { key: 'healthcare', label: 'Health Cards & Network', icon: HeartPulse },
      { key: 'hospitals', label: 'Hospital Management', icon: Building2 },
      { key: 'appointments', label: 'Appointments', icon: CalendarCheck },
      { key: 'support', label: 'Beneficiaries & Grievances', icon: HeartHandshake },
    ],
  },
  {
    group: 'OPERATIONS & PARTNERS',
    items: [
      { key: 'operations', label: 'Operations Suite', icon: FolderKanban },
      { key: 'partners-guidance', label: 'Partners & Career Guidance', icon: Handshake },
      { key: 'messages', label: 'Messages & Notifications', icon: MessageSquare },
    ],
  },
  {
    group: 'DOCUMENTS & SYSTEM',
    items: [
      { key: 'documents-community', label: 'Audit, Certs, Podcast & Feedback', icon: ScrollText },
      { key: 'qr', label: 'Website QR Generator', icon: QrCode },
      { key: 'letterhead', label: 'Letter Head', icon: ScrollText },
      { key: 'software', label: 'Software Update', icon: Settings },
      { key: 'profile', label: 'Admin Profile', icon: User },
      { key: 'security', label: 'Security & Password', icon: Lock },
    ],
  },
];

const navItems = NAV_GROUPS.flatMap((group) => group.items);

const itemByKey = Object.fromEntries(navItems.map((item) => [item.key, item]));

export default function AdminDashboard() {
  // Landing on the KPI Dashboard (Videos 1 & 5), not Website/Gallery.
  // Hash routing below still honours #gallery, #healthcare, etc.
  const [activeKey, setActiveKey] = useState('overview');
  const [websiteSubTab, setWebsiteSubTab] = useState('gallery');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const notify = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3000);
  };

  // Support hash routing e.g. #membership, #gallery, #security, #website
  useEffect(() => {
    const fromHash = window.location.hash.replace('#', '');
    if (fromHash === 'gallery') {
      setActiveKey('website');
      setWebsiteSubTab('gallery');
    } else if (itemByKey[fromHash]) {
      setActiveKey(fromHash);
    }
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
    <div className="admin-root">
      {/* Mobile Backdrop */}
      {menuOpen && (
        <div
          className="admin-mobile-backdrop"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Scrollable Sidebar Panel */}
      <aside className={`admin-sidebar${menuOpen ? ' admin-sidebar-open' : ''}`}>
        <div className="admin-sidebar-card">
          {/* Header matching Image 2 */}
          <div className="admin-sb-head">
            <span className="admin-sb-logo-wrap" aria-hidden="true">
              <img className="admin-sb-logo" src="/logo.png" alt="" width={28} height={28} />
            </span>
            <span className="admin-sb-title">GSDD Admin</span>
          </div>

          <hr className="admin-sb-divider" />

          {/* Grouped Navigation (Video-parity: CORE / MEMBERS & ROLES / …) */}
          <nav className="admin-sb-nav" aria-label="Admin Navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.group} className="admin-sb-group">
                <div className="admin-sb-group-label">{group.group}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`admin-sb-item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => selectSection(item.key)}
                    >
                      <Icon size={18} strokeWidth={1.8} className="admin-sb-item-icon" />
                      <span className="admin-sb-item-label">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <hr className="admin-sb-divider" />

          {/* Workspace info & Logout */}
          <div className="admin-sb-user-box">
            <div className="admin-sb-user-main">
              <span className="admin-sb-avatar">GF</span>
              <div className="admin-sb-user-text">
                <strong>GSDD Foundation</strong>
                <small>Super Administrator</small>
              </div>
            </div>
            <button
              type="button"
              className="admin-sb-logout-btn"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Sign Out of Admin"
              aria-label="Sign out"
            >
              {loggingOut ? (
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
              ) : (
                <LogOut size={16} />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main">
        <h1 className="sr-only">Admin Dashboard</h1>

        {/* Top bar */}
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              className="admin-icon-button admin-mobile-menu"
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div className="admin-breadcrumb">
              <span>Admin Dashboard</span>
              <ChevronRight size={14} />
              <strong>{currentNav.label}</strong>
            </div>
          </div>

          {/* Global Quick-Jump Search + Dark/Light toggle live in the topbar
              (Videos 1 & 5), not buried below it. */}
          <div className="admin-topbar-search">
            <AdminUtilityHeader variant="topbar" activeKey={activeKey} onNavigate={selectSection} />
          </div>

          <div className="admin-topbar-actions">
            <div className="admin-notification-wrap">
              <button
                className="admin-icon-button admin-bell"
                type="button"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((o) => !o)}
              >
                <Bell size={18} />
                <i />
              </button>
              {notificationsOpen && (
                <div className="admin-notification-popover">
                  <div>
                    <strong>System Notifications</strong>
                    <button type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications">
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <p>
                    <span className="admin-notice-dot" />
                    <span>
                      <b>Admin Dashboard Active</b>
                      <small>All modules operational and connected</small>
                    </span>
                  </p>
                  <p>
                    <span className="admin-notice-dot admin-notice-dot-gold" />
                    <span>
                      <b>Raniganj Center Workspace</b>
                      <small>Session active under GSDD Foundation</small>
                    </span>
                  </p>
                </div>
              )}
            </div>

            <a className="admin-view-site" href="/" target="_blank" rel="noopener noreferrer">
              <span>View website</span>
              <ArrowUpRight size={14} />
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
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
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

        {/* Content Area */}
        <div className="admin-content">
          {logoutError && (
            <div
              className="admin-preview-banner"
              role="alert"
              style={{ borderColor: '#fca5a5', background: '#fef2f2', color: '#991b1b', marginBottom: 20 }}
            >
              <span className="admin-preview-symbol" style={{ background: '#ef4444', color: '#fff' }}>!</span>
              <p><strong>Sign out notice</strong><span>{logoutError}</span></p>
            </div>
          )}

          {/* One unified greeting header lives in AdminOverviewSection
              (greeting + subtitle + Refresh Data) — no duplicate title here. */}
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

          <footer className="admin-footer" style={{ marginTop: '48px', paddingTop: '20px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#64748b' }}>
            <span>GLOBAL SKILLS &amp; DIGITAL DEVELOPMENT FOUNDATION &bull; ADMIN DASHBOARD</span>
            <span>All operations secured with HTTP-only session tokens</span>
          </footer>
        </div>
      </main>

      {/* Floating Toast Notification */}
      {toast && (
        <div className="admin-toast" role="status">
          <span><Check size={15} /></span>
          {toast}
        </div>
      )}
    </div>
  );
}
