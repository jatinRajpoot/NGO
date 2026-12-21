'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  HandHeart,
  Megaphone,
  Calendar,
  GraduationCap,
  HeartPulse,
  Handshake,
  Wallet,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import './admin-system.css';

function formatRs(val) {
  return `Rs. ${Number(val || 0).toLocaleString('en-IN')}`;
}

// Compact currency for one-line KPI sublabels that always fit the card,
// e.g. ₹32.4k, ₹84k, ₹1.5L — never a long `Rs. 32,400 this month` string.
function formatCompactRs(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n) || n === 0) return '₹0';
  const abs = Math.abs(n);
  if (abs >= 100000) return `₹${Number((n / 100000).toFixed(1))}L`;
  if (abs >= 1000) return `₹${Number((n / 1000).toFixed(1))}k`;
  return `₹${n}`;
}

function monthlyTotalOf(m) {
  return Number(m?.total ?? (Number(m?.online || 0) + Number(m?.cash || 0))) || 0;
}

function formatJoinedDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value).slice(0, 10)
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function AdminOverviewSection({ onNavigate, notify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [summaryCounts, setSummaryCounts] = useState({ healthCards: null, partners: null });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/overview/', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json?.error || 'Unable to load overview analytics.');
        return;
      }
      setData(json.overview);

      // Health Card & Partner totals for Band 1. The core overview payload
      // carries them in demo preview mode; otherwise fetch counts
      // defensively — any failure simply shows an em dash on those cards.
      const [healthResult, partnersResult] = await Promise.allSettled([
        fetch('/api/admin/healthcare/', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/admin/partners/', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      ]);
      setSummaryCounts({
        healthCards:
          healthResult.status === 'fulfilled' && Array.isArray(healthResult.value?.cards)
            ? healthResult.value.cards.length
            : null,
        partners:
          partnersResult.status === 'fulfilled' && Array.isArray(partnersResult.value?.partners)
            ? partnersResult.value.partners.length
            : null,
      });
    } catch {
      setErrorMsg('Network error loading overview metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleShareDonationLink = useCallback(async () => {
    const link = `${window.location.origin}/donate/`;
    try {
      await navigator.clipboard.writeText(link);
      notify?.('Donation link copied to clipboard.');
    } catch {
      notify?.(link);
    }
  }, [notify]);

  if (loading) {
    return (
      <div aria-busy="true">
        <span className="overview-sr-only" role="status">
          Loading foundation KPIs and analytics…
        </span>
        <div className="overview-kpi-grid overview-band-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="overview-skel overview-skel-kpi" />
          ))}
        </div>
        <div className="overview-revenue-grid overview-band-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="overview-skel overview-skel-revenue" />
          ))}
        </div>
        <div className="overview-analytics-grid">
          <div className="overview-skel overview-skel-panel" />
          <div className="overview-skel overview-skel-panel" />
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="admin-card overview-state-card">
        <p className="overview-state-error">
          <AlertCircle size={18} aria-hidden="true" /> {errorMsg || 'Overview unavailable.'}
        </p>
        <button
          type="button"
          className="admin-btn-primary"
          style={{ marginTop: 14 }}
          onClick={loadOverview}
        >
          <RefreshCw size={14} aria-hidden="true" /> Retry
        </button>
      </div>
    );
  }

  const { kpis, monthlyDonations, quickStats, recentMembers, recentActivity } = data;
  const paymentBreakdown = data.paymentBreakdown || {
    onlineAmount: 0,
    cashAmount: 0,
    onlinePercent: 0,
    cashPercent: 0,
  };

  const expensePct = Math.min(
    100,
    Math.round((quickStats.expenseThisMonth / Math.max(1, quickStats.monthlyBudget)) * 100)
  );

  const greetingHour = new Date().getHours();
  const greetingWord = greetingHour < 12 ? 'Morning' : greetingHour < 17 ? 'Afternoon' : 'Evening';

  // --- Derived one-line sublabels (short enough to never truncate) ---
  const totalDonationsAmount = Number(kpis.totalDonations?.amount || 0);
  const expenseThisMonth =
    kpis.expenses?.thisMonth ?? kpis.expenses?.amount ?? quickStats.expenseThisMonth ?? 0;
  const expenseOfDonationsPct =
    kpis.expenses?.percentOfDonations ??
    (totalDonationsAmount > 0 ? Math.round((Number(expenseThisMonth) / totalDonationsAmount) * 100) : 0);
  const netBalance =
    kpis.netBalance?.amount ?? quickStats.netBalance ?? totalDonationsAmount - Number(expenseThisMonth || 0);

  let memberSub;
  if (typeof kpis.totalMembers?.joinedThisMonth === 'number') {
    memberSub = kpis.totalMembers.joinedThisMonth > 0 ? `+${kpis.totalMembers.joinedThisMonth} this month` : '0 this month';
  } else if (typeof kpis.totalMembers?.monthlyGrowth === 'string' && kpis.totalMembers.monthlyGrowth.includes('this month')) {
    memberSub = kpis.totalMembers.monthlyGrowth;
  } else if (kpis.totalMembers?.monthlyGrowth === 'No prior month') {
    memberSub = Number(kpis.totalMembers?.count || 0) > 0 ? `${kpis.totalMembers.count} total` : '0 this month';
  } else {
    memberSub = `${kpis.totalMembers?.monthlyGrowth || '0'} this month`;
  }

  const healthCardsCount = kpis.healthCards?.count ?? summaryCounts.healthCards;
  const healthCardsActive = kpis.healthCards?.activeCount;
  const partnersCount = kpis.partners?.count ?? summaryCounts.partners;
  const partnersActive = kpis.partners?.activeCount;
  const eventsThisMonth = kpis.upcomingEvents?.thisMonthCount;

  // Band 1 — Primary Overview (one unified navy top accent on every KPI card).
  const primaryKpis = [
    {
      label: 'Total Members',
      value: kpis.totalMembers?.count ?? 0,
      sub: memberSub,
      icon: Users,
      iconCls: 'navy',
      target: 'membership',
    },
    {
      label: 'Total Donations',
      value: formatRs(totalDonationsAmount),
      sub: `${formatCompactRs(kpis.totalDonations?.monthlyTotal)} this month`,
      icon: HandHeart,
      iconCls: 'emerald',
      target: 'donations',
    },
    {
      label: 'Health Cards',
      value: healthCardsCount ?? '—',
      sub: typeof healthCardsActive === 'number' ? `${healthCardsActive} active` : 'Verified network',
      icon: HeartPulse,
      iconCls: 'navy',
      target: 'healthcare',
    },
    {
      label: 'Partner Network',
      value: partnersCount ?? '—',
      sub: typeof partnersActive === 'number' ? `${partnersActive} verified` : 'Partner network',
      icon: Handshake,
      iconCls: 'navy',
      target: 'partners-guidance',
    },
  ];

  // Band 2 — Operations & Finance (flat secondary cards, no top accent).
  const secondaryKpis = [
    {
      label: 'Crowdfunding Campaigns',
      value: kpis.activeCampaigns?.count ?? 0,
      sub: `${formatCompactRs(kpis.activeCampaigns?.totalRaised)} raised`,
      icon: Megaphone,
      target: 'donations',
    },
    {
      label: 'Events & Workshops',
      value: kpis.upcomingEvents?.count ?? 0,
      sub: typeof eventsThisMonth === 'number' ? `${eventsThisMonth} this month` : `${kpis.upcomingEvents?.count ?? 0} upcoming`,
      icon: Calendar,
      target: 'website',
    },
    {
      label: 'Internships & Certs',
      value: kpis.activeInterns?.count ?? 0,
      sub: `${kpis.activeInterns?.certificatesIssued ?? 0} certified`,
      icon: GraduationCap,
      target: 'certificates',
    },
    {
      label: 'Expenses & Net Balance',
      value: formatRs(expenseThisMonth),
      sub: totalDonationsAmount > 0 ? `${expenseOfDonationsPct}% of donations` : 'No donations yet',
      icon: Wallet,
      target: 'operations',
      ariaDetail: `Net balance ${formatRs(netBalance)}`,
    },
  ];

  const pendingApprovals =
    quickStats.pendingReconciliations ??
    (quickStats.pendingIds || 0) + (quickStats.pendingEnquiries || 0) + (quickStats.pendingComplaints || 0);

  const quickStatRows = [
    {
      label: 'Active Members',
      sub: `Last 30 days • ${quickStats.approvedIds} approved IDs`,
      value: quickStats.activeMembersLast30Days,
      target: 'membership',
    },
    {
      label: 'Pending Approvals',
      sub: `${pendingApprovals} item${pendingApprovals === 1 ? '' : 's'} awaiting review`,
      value: pendingApprovals,
      target: 'donations',
      danger: pendingApprovals > 0,
    },
    {
      label: 'Active Projects',
      sub: `${quickStats.completedProjects} completed`,
      value: quickStats.activeProjects,
      target: 'operations',
    },
    {
      label: 'Expenses This Month',
      sub:
        totalDonationsAmount > 0
          ? `${expenseOfDonationsPct}% of donations`
          : quickStats.monthlyBudget > 0
            ? `${expensePct}% of ${formatRs(quickStats.monthlyBudget)} budget`
            : 'No monthly budget set',
      value: formatRs(quickStats.expenseThisMonth),
      target: 'operations',
    },
    {
      label: 'Net Balance',
      sub: 'Donations minus expenses',
      value: formatRs(netBalance),
      target: 'donations',
    },
    {
      label: 'Open Complaints',
      sub: `${quickStats.pendingEnquiries} enquiries pending`,
      value: quickStats.pendingComplaints,
      target: 'support',
      danger: quickStats.pendingComplaints > 0,
    },
  ];

  const rawMaxMonthlyTotal = Math.max(
    1,
    ...(monthlyDonations || []).map((m) => monthlyTotalOf(m))
  );
  // Clean rounded ceiling so axis ticks read 0k/10k/20k/30k/40k (never 9k/17k/26k).
  const niceMax = Math.max(10000, Math.ceil(rawMaxMonthlyTotal / 10000) * 10000);
  const hasNoDonations =
    !monthlyDonations?.length ||
    monthlyDonations.every((m) => monthlyTotalOf(m) === 0);

  function renderKpiCard(card, bandClass) {
    const Icon = card.icon;
    const className = `overview-kpi-card ${bandClass}`;
    const content = (
      <>
        <span className="overview-kpi-top">
          <span className="overview-kpi-top-main">
            <span className={`overview-kpi-icon ${card.iconCls || 'muted'}`}>
              <Icon size={17} aria-hidden="true" />
            </span>
            <span className="overview-kpi-label">{card.label}</span>
          </span>
        </span>
        <span className="overview-kpi-value">{card.value}</span>
        <span className="overview-kpi-sub">{card.sub}</span>
      </>
    );
    const ariaLabel = `${card.label}: ${card.value}. ${card.sub}.${card.ariaDetail ? ` ${card.ariaDetail}.` : ''}`;
    return card.target && onNavigate ? (
      <button
        key={card.label}
        type="button"
        className={className}
        onClick={() => onNavigate(card.target)}
        aria-label={`${ariaLabel} Open module`}
      >
        {content}
      </button>
    ) : (
      <div key={card.label} className={className} aria-label={ariaLabel}>
        {content}
      </div>
    );
  }

  return (
    <div>
      <div className="admin-section-header overview-unified-header">
        <div>
          <div className="overview-header-title-row">
            <h1>Good {greetingWord}, Super Admin</h1>
          </div>
          <p>Here is what is happening across GSDD Foundation today.</p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-ghost"
            onClick={() => {
              loadOverview();
              notify?.('Overview metrics refreshed.');
            }}
          >
            <RefreshCw size={15} /> Refresh Data
          </button>
        </div>
      </div>

      {/* Band 1 — Primary Overview */}
      <div className="overview-kpi-grid overview-band-grid overview-band-primary">
        {primaryKpis.map((card) => renderKpiCard(card, 'overview-kpi-band-1'))}
      </div>

      {/* Band 2 — Operations & Finance */}
      <div className="overview-revenue-grid overview-band-grid overview-band-secondary">
        {secondaryKpis.map((card) => renderKpiCard(card, 'overview-kpi-band-2'))}
      </div>

      {/* Charts & Quick Stats Row */}
      <div className="overview-analytics-grid">
        <div className="overview-panel">
          <div className="overview-chart-head">
            <h2 className="overview-panel-title" style={{ margin: 0 }}>
              {monthlyDonations?.length > 1
                ? `Monthly Donations (${monthlyDonations[0].month}–${monthlyDonations[monthlyDonations.length - 1].month})`
                : 'Monthly Donations'}
            </h2>
            {!hasNoDonations && (
              <div className="overview-chart-legend">
                <span>
                  <span className="overview-legend-dot online" aria-hidden="true" />
                  Online
                </span>
                <span>
                  <span className="overview-legend-dot cash" aria-hidden="true" />
                  Cash / UPI
                </span>
              </div>
            )}
          </div>

          {hasNoDonations ? (
            <div className="overview-empty-state">
              <span className="overview-empty-icon" aria-hidden="true">
                <HandHeart size={22} />
              </span>
              <h3 className="overview-empty-title">No donations recorded yet</h3>
              <p className="overview-empty-text">
                Record the first donation to see monthly trends here.
              </p>
              <div className="overview-empty-actions">
                <button type="button" className="admin-btn-primary" onClick={handleShareDonationLink}>
                  <Share2 size={14} aria-hidden="true" /> Share Donation Link
                </button>
                <button
                  type="button"
                  className="admin-btn-ghost"
                  onClick={() => onNavigate?.('donations')}
                >
                  Record Offline Donation
                </button>
              </div>
            </div>
          ) : (
            <>
              <svg
                viewBox="0 0 600 220"
                className="overview-chart"
                role="img"
                aria-label={`Monthly donations chart from ${monthlyDonations[0]?.month} to ${monthlyDonations[monthlyDonations.length - 1]?.month}`}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 180 - ratio * 150;
                  return (
                    <g key={ratio}>
                      <line className="overview-chart-gridline" x1="40" y1={y} x2="585" y2={y} strokeDasharray="3 3" />
                      <text className="overview-chart-axis-text" x="4" y={y + 4} fontSize="10">
                        {Math.round((niceMax * ratio) / 1000)}k
                      </text>
                    </g>
                  );
                })}
                {monthlyDonations.map((row, idx) => {
                  const groupX = 62 + idx * 88;
                  const onlineH = Math.max(4, Math.round((row.online / niceMax) * 145));
                  const cashH = Math.max(4, Math.round((row.cash / niceMax) * 145));
                  return (
                    <g key={row.month}>
                      <rect
                        x={groupX}
                        y={180 - onlineH}
                        width="24"
                        height={onlineH}
                        rx="4"
                        fill="#2563eb"
                      >
                        <title>{`${row.month} Online: ${formatRs(row.online)}`}</title>
                      </rect>
                      <rect
                        x={groupX + 28}
                        y={180 - cashH}
                        width="24"
                        height={cashH}
                        rx="4"
                        fill="#f59e0b"
                      >
                        <title>{`${row.month} Cash/UPI: ${formatRs(row.cash)}`}</title>
                      </rect>
                      <text
                        className="overview-chart-month-text"
                        x={groupX + 26}
                        y="198"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {row.month}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="overview-payment">
                <div
                  className="overview-payment-bar"
                  role="img"
                  aria-label={`Online donations ${paymentBreakdown.onlinePercent} percent, cash donations ${paymentBreakdown.cashPercent} percent`}
                >
                  <span className="online" style={{ width: `${paymentBreakdown.onlinePercent}%` }} title={`Online: ${paymentBreakdown.onlinePercent}%`} />
                  <span className="cash" style={{ width: `${paymentBreakdown.cashPercent}%` }} title={`Cash: ${paymentBreakdown.cashPercent}%`} />
                </div>
                <div className="overview-payment-labels">
                  <span>
                    <strong className="online">{paymentBreakdown.onlinePercent}% Online</strong>{' '}
                    ({formatRs(paymentBreakdown.onlineAmount)})
                  </span>
                  <span>
                    <strong className="cash">{paymentBreakdown.cashPercent}% Cash</strong> ({formatRs(paymentBreakdown.cashAmount)})
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="overview-panel overview-quick-panel">
          <h2 className="overview-panel-title">Quick Stats</h2>
          {quickStatRows.map((row) => {
            const content = (
              <>
                <span className="overview-quick-stat-main">
                  <span className="overview-quick-stat-label">{row.label}</span>
                  <span className="overview-quick-stat-sub">{row.sub}</span>
                </span>
                <strong className={`overview-quick-stat-value${row.danger ? ' danger' : ''}`}>{row.value}</strong>
              </>
            );
            return onNavigate && row.target ? (
              <button
                key={row.label}
                type="button"
                className="overview-quick-stat-row"
                onClick={() => onNavigate(row.target)}
                aria-label={`${row.label}: ${row.value}. Open module`}
              >
                {content}
              </button>
            ) : (
              <div key={row.label} className="overview-quick-stat-row static">
                {content}
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Feeds Row */}
      <div className="overview-feeds-grid">
        <div className="overview-panel">
          <div className="overview-panel-head">
            <h2 className="overview-panel-title" style={{ margin: 0 }}>
              Recent Members
            </h2>
            {onNavigate && (
              <button
                type="button"
                className="admin-btn-ghost"
                style={{ padding: '6px 10px', fontSize: 12 }}
                onClick={() => onNavigate('membership')}
              >
                Manage All
              </button>
            )}
          </div>
          {recentMembers?.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>District</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentMembers.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.name}</strong>
                        {m.designation && <span className="overview-table-sub">{m.designation}</span>}
                      </td>
                      <td>{m.district}</td>
                      <td>{formatJoinedDate(m.joinedAt)}</td>
                      <td>
                        <span
                          className={`admin-badge ${
                            (m.status || 'Active') === 'Active' ? 'admin-badge-green' : 'admin-badge-amber'
                          }`}
                        >
                          {m.status || 'Active'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-btn-ghost"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={() => onNavigate?.('membership')}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overview-empty-state overview-empty-members">
              <span className="overview-empty-icon" aria-hidden="true">
                <Users size={22} />
              </span>
              <h3 className="overview-empty-title">No members yet</h3>
              <p className="overview-empty-text">
                New member enrolments will appear here.
              </p>
              {onNavigate && (
                <div className="overview-empty-actions">
                  <button
                    type="button"
                    className="admin-btn-primary"
                    onClick={() => onNavigate('membership')}
                  >
                    Add Member
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="overview-panel">
          <h2 className="overview-panel-title">Recent Activity Feed</h2>
          <div className="overview-activity-list">
            {(recentActivity || []).map((act) => (
              <div key={act.id} className="overview-activity-row">
                <span className={`overview-activity-icon ${act.kind || 'other'}`} aria-hidden="true">
                  <CheckCircle2 size={15} />
                </span>
                <div className="overview-activity-text">
                  <div className="overview-activity-title">{act.title}</div>
                  <div className="overview-activity-sub">{act.subtitle}</div>
                </div>
              </div>
            ))}
            {!recentActivity?.length && (
              <p className="overview-activity-empty">No recent activity yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
