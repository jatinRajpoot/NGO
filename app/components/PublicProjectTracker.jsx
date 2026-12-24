'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { HeartPulse, Network } from 'lucide-react';
import { PROJECT_CATEGORIES } from '../lib/operations-constants';

const statusTabs = [
  { id: 'All', label: 'All Projects' },
  { id: 'Active', label: 'Active Projects' },
  { id: 'Upcoming', label: 'Upcoming Projects' },
  { id: 'Submitted', label: 'Submitted Projects' },
];

function matchesStatusTab(projectStatus, tab) {
  const status = String(projectStatus || '');
  if (tab === 'All') return true;
  if (tab === 'Active') return status === 'Active';
  // Draft / Planned records are the not-yet-active pipeline today; keep the
  // literal Upcoming value too so future project records slot straight in.
  if (tab === 'Upcoming') return ['Upcoming', 'Draft', 'Planned'].includes(status);
  if (tab === 'Submitted') return status === 'Submitted';
  return true;
}

const STATUS_LABELS = {
  Active: 'Active Project',
  Upcoming: 'Upcoming Project',
  Draft: 'Upcoming Project',
  Planned: 'Upcoming Project',
  Submitted: 'Submitted Project',
  Completed: 'Completed Project',
};

function statusLabel(status) {
  return STATUS_LABELS[String(status || '')] || `${status || 'Active'} Project`;
}

const healthCardActions = [
  { label: 'Apply Health Card', href: '/healthcard/?tab=apply' },
  { label: 'Download Old Card', href: '/healthcard/?tab=download' },
  { label: 'Renew Health Card', href: '/healthcard/?tab=renew' },
];

export default function PublicProjectTracker({ initialProjects = [] }) {
  const [projects] = useState(Array.isArray(initialProjects) ? initialProjects : []);
  const [category, setCategory] = useState('All');
  const [statusTab, setStatusTab] = useState('All');
  const [search, setSearch] = useState('');

  const tabCounts = useMemo(
    () => Object.fromEntries(
      statusTabs.map((tab) => [
        tab.id,
        projects.filter((p) => matchesStatusTab(p.status, tab.id)).length,
      ])
    ),
    [projects]
  );

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!matchesStatusTab(p.status, statusTab)) return false;
      if (search && !`${p.title} ${p.location} ${p.description}`.toLowerCase().includes(search.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [projects, category, statusTab, search]);

  const showHealthCardBar = statusTab === 'All' || statusTab === 'Active';

  return (
    <div style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 22 }}>Live Project Budgets &amp; Expenditure Tracker</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
          />
          <select aria-label="Filter by project category" value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
            <option value="All">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Filter projects by status"
        style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}
      >
        {statusTabs.map((tab) => {
          const isActiveTab = statusTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActiveTab}
              aria-pressed={isActiveTab}
              onClick={() => setStatusTab(tab.id)}
              style={{
                padding: '8px 14px',
                borderRadius: 999,
                border: isActiveTab ? '1px solid #135139' : '1px solid #CFD8D0',
                background: isActiveTab ? '#135139' : '#fff',
                color: isActiveTab ? '#fff' : '#2C3B32',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {tab.label} ({tabCounts[tab.id] || 0})
            </button>
          );
        })}
      </div>

      {showHealthCardBar && (
        <section
          aria-label="Health Card quick actions for active projects"
          style={{
            display: 'grid',
            gap: 12,
            marginBottom: 22,
            padding: 18,
            borderRadius: 14,
            background: 'linear-gradient(135deg, #134E36 0%, #0E3A28 100%)',
            color: '#fff',
          }}
        >
          <div style={{ display: 'grid', gap: 4 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
              <HeartPulse size={20} aria-hidden="true" /> Swasthya Suraksha Health Card
            </h3>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: '#D7EAE0' }}>
              Apply for a new card, re-download your existing card, renew before expiry, or find partner hospitals and clinics near you.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {healthCardActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                prefetch={false}
                style={{
                  display: 'inline-flex',
                  minHeight: 42,
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 16px',
                  borderRadius: 8,
                  background: '#FFFFFF',
                  color: '#135139',
                  fontSize: 13,
                  fontWeight: 800,
                  textDecoration: 'none',
                }}
              >
                {action.label}
              </Link>
            ))}
            <Link
              href="/healthcare-partners/"
              prefetch={false}
              style={{
                display: 'inline-flex',
                minHeight: 42,
                alignItems: 'center',
                gap: 7,
                padding: '8px 16px',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.55)',
                background: 'rgba(255,255,255,0.10)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 800,
                textDecoration: 'none',
              }}
            >
              <Network size={15} aria-hidden="true" /> Healthcare Partner Network
            </Link>
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <div style={{ padding: 24, borderRadius: 12, background: '#fff', border: '1px solid #e2e8f0', textAlign: 'center', color: '#475569', fontSize: 14 }}>
          No projects match your current filter.
          {statusTab === 'Upcoming' && ' No upcoming projects are listed yet.'}
          {statusTab === 'Submitted' && ' No submitted projects are listed yet.'}
        </div>
      ) : (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 20, alignItems: 'stretch' }}>
        {filtered.map((p) => {
          const progress = Math.max(0, Math.min(100, Number(p.progressPercent) || 0));
          const statusBackground = p.status === 'Completed'
            ? '#dcfce7'
            : p.status === 'Active'
              ? '#fef3c7'
              : p.status === 'Submitted'
                ? '#ede9fe'
                : '#e0f2fe';
          const statusColor = p.status === 'Completed'
            ? '#15803d'
            : p.status === 'Active'
              ? '#b45309'
              : p.status === 'Submitted'
                ? '#6d28d9'
                : '#0369a1';
          return (
          <article key={p.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 20, display: 'grid', gap: 10, alignContent: 'start', height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ padding: '4px 10px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1', fontSize: 11, fontWeight: 700 }}>{p.category}</span>
              <span style={{ padding: '4px 10px', borderRadius: 999, background: statusBackground, color: statusColor, fontSize: 11, fontWeight: 700 }}>{statusLabel(p.status)}</span>
            </div>
            <h3 style={{ margin: 0, fontSize: 17 }}>{p.title}</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{p.description}</p>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                <span>Spent: Rs. {Number(p.spentAmount || 0).toLocaleString('en-IN')}</span>
                <span>Goal: Rs. {Number(p.goalAmount || 0).toLocaleString('en-IN')} ({progress}%)</span>
              </div>
              <div style={{ height: 9, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{ width: `${progress}%`, height: '100%', background: p.status === 'Completed' ? '#059669' : '#2563eb' }} />
              </div>
            </div>
          </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
