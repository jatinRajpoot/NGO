'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Moon,
  Sun,
  MessageSquare,
  Bell,
  Users,
  IdCard,
  Menu,
  Award,
  HandHeart,
  Settings,
  CornerDownLeft,
} from 'lucide-react';
import './admin-system.css';

// Global quick-jump index — mirrors the grouped sidebar in dashboard.jsx so
// every admin module (incl. News, Posts, Operations, Coordinators, Support,
// Healthcare, Partners & Guidance, Documents & Feedback, Manager & Partner
// Logins, Software Update) is reachable by keyboard/click from the topbar.
const SEARCH_COMMANDS = [
  { id: 'overview', label: 'Dashboard Overview & KPIs', category: 'CORE', key: 'overview', keywords: 'dashboard home kpi overview' },
  { id: 'website', label: 'Website & Photo Gallery Management', category: 'CORE', key: 'website', keywords: 'website gallery photos site' },
  { id: 'posts', label: 'Posts & Activity', category: 'CORE', key: 'posts', keywords: 'posts activity feed updates' },
  { id: 'news', label: 'News Management', category: 'CORE', key: 'news', keywords: 'news articles headlines press' },
  { id: 'reports', label: 'Reports & Financial Analytics', category: 'CORE', key: 'reports', keywords: 'reports analytics export financial charts' },
  { id: 'membership', label: 'Membership Management & Approvals', category: 'MEMBERS & ROLES', key: 'membership', keywords: 'members membership approvals registration' },
  { id: 'member-suite', label: 'Members Suite & Governance', category: 'MEMBERS & ROLES', key: 'member-suite', keywords: 'members suite governance designations fees' },
  { id: 'team', label: 'Team Management', category: 'MEMBERS & ROLES', key: 'team', keywords: 'team members staff governance' },
  { id: 'certificates', label: 'Certificate & ID Card Management', category: 'MEMBERS & ROLES', key: 'certificates', keywords: 'certificates id card certificates management' },
  { id: 'birthday', label: 'Birthday Wishes (Today & Upcoming)', category: 'MEMBERS & ROLES', key: 'birthday', keywords: 'birthday wishes today upcoming' },
  { id: 'role-accounts', label: 'Manager & Partner Logins', category: 'MEMBERS & ROLES', key: 'role-accounts', keywords: 'manager partner logins accounts roles state district operations manager partner accounts' },
  { id: 'coordinators', label: 'Coordinators & Collections', category: 'MEMBERS & ROLES', key: 'coordinators', keywords: 'coordinators collections field workers' },
  { id: 'donations', label: 'Donation Management & Receipts', category: 'DONATIONS & HEALTH', key: 'donations', keywords: 'donations receipts campaigns crowdfunding finance' },
  { id: 'recurring', label: 'Recurring Donations & AutoPay', category: 'DONATIONS & HEALTH', key: 'recurring', keywords: 'recurring donations autopay auto pay monthly' },
  { id: 'healthcare', label: 'Health Cards & Network', category: 'DONATIONS & HEALTH', key: 'healthcare', keywords: 'health cards network hospitals doctors healthcare partners appointments healthcard medical' },
  { id: 'hospitals', label: 'Hospital Management & Directory', category: 'DONATIONS & HEALTH', key: 'hospitals', keywords: 'hospital management directory servers users hospital id search add hospital' },
  { id: 'appointments', label: 'Appointments', category: 'DONATIONS & HEALTH', key: 'appointments', keywords: 'appointments health appointments letters hospital booking' },
  { id: 'support', label: 'Beneficiaries & Grievances (Support)', category: 'DONATIONS & HEALTH', key: 'support', keywords: 'beneficiaries support grievances complaints help' },
  { id: 'operations', label: 'Operations Suite (Internships, Events, Jobs, Projects, Expenses)', category: 'OPERATIONS & PARTNERS', key: 'operations', keywords: 'operations internships events jobs projects expenses videos applicants certificates hub' },
  { id: 'partners-guidance', label: 'Partners & Career Guidance', category: 'OPERATIONS & PARTNERS', key: 'partners-guidance', keywords: 'partners career guidance skills courses jobs training programs guidance partner organisations' },
  { id: 'messages', label: 'Messages, Notices & New Enquiries', category: 'OPERATIONS & PARTNERS', key: 'messages', keywords: 'messages notices enquiries inbox notifications compose' },
  { id: 'documents-community', label: 'Audit, Certs, Podcast & Feedback', category: 'DOCUMENTS & SYSTEM', key: 'documents-community', keywords: 'audit certificates certs podcast feedback hr policy documents community radio annual report legal 12a 80g advisor' },
  { id: 'qr', label: 'Website QR Code Generator', category: 'DOCUMENTS & SYSTEM', key: 'qr', keywords: 'website qr code generator qr' },
  { id: 'letterhead', label: 'Official NGO Letter Head Maker', category: 'DOCUMENTS & SYSTEM', key: 'letterhead', keywords: 'letterhead letter head maker official' },
  { id: 'software', label: 'Software Update & API Settings (Protected)', category: 'DOCUMENTS & SYSTEM', key: 'software', keywords: 'software update api settings protected system' },
  { id: 'profile', label: 'Admin Profile & Avatar Photo', category: 'DOCUMENTS & SYSTEM', key: 'profile', keywords: 'admin profile avatar photo account' },
  { id: 'security', label: 'Security & Change Password', category: 'DOCUMENTS & SYSTEM', key: 'security', keywords: 'security change password account lock' },
];

export function AdminUtilityHeader({ activeKey, onNavigate, variant = 'strip' }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [theme, setTheme] = useState('light');
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  const applyTheme = (next) => {
    try {
      const root = wrapRef.current?.closest('.admin-root');
      if (root) {
        root.setAttribute('data-admin-theme', next);
        root.setAttribute('data-theme', next);
        root.classList.toggle('adm-dark', next === 'dark');
      }
    } catch {}
  };

  useEffect(() => {
    let saved = 'light';
    try {
      saved = localStorage.getItem('gsdd_admin_theme') === 'dark' ? 'dark' : 'light';
      setTheme(saved);
    } catch {}
    applyTheme(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('gsdd_admin_theme', next);
    } catch {}
    applyTheme(next);
  };

  useEffect(() => {
    const onGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SEARCH_COMMANDS.slice(0, 10);
    return SEARCH_COMMANDS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
    );
  }, [query]);

  const handleSelectItem = (item) => {
    if (!item) return;
    onNavigate(item.key);
    setOpen(false);
    setQuery('');
  };

  const onSearchKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => (matches.length ? (i + 1) % matches.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => (matches.length ? (i - 1 + matches.length) % matches.length : 0));
    } else if (e.key === 'Enter' && open && matches[highlightIdx]) {
      e.preventDefault();
      handleSelectItem(matches[highlightIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const searchBox = (
    <div className="admin-global-search-wrap">
      <div className="admin-global-search-input-box">
        <Search size={15} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          className="admin-global-search-input"
          placeholder="Search anything..."
          aria-label="Search anything"
          aria-expanded={open}
          aria-controls="admin-global-search-results"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setHighlightIdx(0);
            setOpen(true);
          }}
          onKeyDown={onSearchKeyDown}
        />
        <span className="admin-search-kbd">Ctrl+K</span>
      </div>

      {open && (
        <div id="admin-global-search-results" className="admin-search-dropdown" role="listbox">
          {matches.length === 0 ? (
            <div style={{ padding: '12px 14px', fontSize: 12, color: '#64748b' }}>
              No matching dashboard features found.
            </div>
          ) : (
            matches.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === highlightIdx}
                className={`admin-search-item ${idx === highlightIdx ? 'is-selected' : ''}`}
                onMouseEnter={() => setHighlightIdx(idx)}
                onClick={() => handleSelectItem(item)}
              >
                <span>
                  <strong>{item.label}</strong>
                  <span className="admin-search-item-meta" style={{ marginLeft: 8 }}>
                    {item.category}
                  </span>
                </span>
                <CornerDownLeft size={13} aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const themeToggle = (
    <button
      type="button"
      className="admin-shortcut-pill admin-theme-toggle"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      aria-pressed={theme === 'dark'}
      title="Toggle Dark / Light Theme"
    >
      {theme === 'dark' ? (
        <>
          <Sun size={14} aria-hidden="true" /> Light Mode
        </>
      ) : (
        <>
          <Moon size={14} aria-hidden="true" /> Dark Mode
        </>
      )}
    </button>
  );

  if (variant === 'topbar') {
    return (
      <div className="admin-utility-strip-topbar no-print" ref={wrapRef}>
        {searchBox}
        {themeToggle}
      </div>
    );
  }

  return (
    <div className="admin-utility-strip no-print" ref={wrapRef}>
      {searchBox}

      <div className="admin-utility-shortcuts">
        <button
          type="button"
          className="admin-shortcut-pill"
          onClick={() => onNavigate('messages')}
          title="Open New Enquiries"
        >
          <MessageSquare size={14} aria-hidden="true" /> New Enquiries
        </button>
        <button
          type="button"
          className="admin-shortcut-pill"
          onClick={() => onNavigate('messages')}
          title="Open Notice History"
        >
          <Bell size={14} aria-hidden="true" /> Notice History
        </button>
        <button
          type="button"
          className="admin-shortcut-pill"
          onClick={() => onNavigate('software')}
          title="Software Update & Protected Panel Settings"
        >
          <Settings size={14} aria-hidden="true" /> Software Update
        </button>
        {themeToggle}
      </div>
    </div>
  );
}

export function AdminBottomQuickBar({ activeKey, onNavigate }) {
  const items = [
    { key: 'membership', label: 'Membership', icon: Users },
    { key: 'certificates', label: 'ID Card', icon: IdCard },
    { key: 'overview', label: 'Menu', icon: Menu },
    { key: 'letterhead', label: 'Certificate', icon: Award, target: 'certificates' },
    { key: 'donations', label: 'Donations', icon: HandHeart },
  ];

  return (
    <nav className="admin-bottom-quickbar adm-bottom-dock no-print" aria-label="Bottom quick-access bar">
      {items.map((item) => {
        const Icon = item.icon;
        const navKey = item.target || item.key;
        const isCurrent = activeKey === navKey && item.label !== 'Certificate' ? true : activeKey === item.key;
        return (
          <button
            key={item.label}
            type="button"
            className={`admin-bottom-qb-btn ${isCurrent ? 'is-active' : ''}`}
            onClick={() => onNavigate(navKey)}
          >
            <Icon size={17} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
