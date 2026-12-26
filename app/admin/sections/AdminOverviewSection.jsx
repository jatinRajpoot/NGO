'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Users,
  HandHeart,
  Megaphone,
  Calendar,
  HeartPulse,
  Handshake,
  Wallet,
  Building2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Share2,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import './admin-system.css';

function formatRs(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`;
}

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
  const [summaryCounts, setSummaryCounts] = useState({
    healthCards: null,
    partners: null,
    hospitals: null,
    activeHospitals: null,
    hospitalServers: null,
    hospitalsError: false,
  });
  const abortControllerRef = useRef(null);
  const requestSeqRef = useRef(0);

  const loadOverview = useCallback(async ({ announce = false } = {}) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const seq = ++requestSeqRef.current;

    setLoading(true);
    setErrorMsg('');

    const fetchJson = async (url) => {
      const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
      const json = await res.json().catch(() => null);
      return { ok: res.ok, json };
    };

    try {
      const [overviewResult, healthResult, partnersResult, hospitalsResult] = await Promise.allSettled([
        fetchJson('/api/admin/overview/'),
        fetchJson('/api/admin/healthcare/'),
        fetchJson('/api/admin/partners/'),
        fetchJson('/api/admin/hospitals/?pageSize=1'),
      ]);

      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      if (overviewResult.status !== 'fulfilled') {
        const err = overviewResult.reason;
        if (err?.name === 'AbortError') return;
        setErrorMsg('Network error loading overview metrics.');
        return;
      }

      const { ok: overviewOk, json: overviewJson } = overviewResult.value;
      if (!overviewOk || !overviewJson?.ok || !overviewJson.overview) {
        setErrorMsg(overviewJson?.error || 'Unable to load overview analytics.');
        return;
      }

      setData(overviewJson.overview);

      const healthJson = healthResult.status === 'fulfilled' && healthResult.value.ok ? healthResult.value.json : null;
      const partnersJson = partnersResult.status === 'fulfilled' && partnersResult.value.ok ? partnersResult.value.json : null;
      const hospOk =
        hospitalsResult.status === 'fulfilled' &&
        hospitalsResult.value.ok &&
        hospitalsResult.value.json?.ok !== false &&
        hospitalsResult.value.json?.stats &&
        typeof hospitalsResult.value.json.stats.totalHospitals === 'number';
      const hospStats = hospOk ? hospitalsResult.value.json.stats : null;

      setSummaryCounts({
        healthCards: Array.isArray(healthJson?.cards) ? healthJson.cards.length : null,
        partners: Array.isArray(partnersJson?.partners) ? partnersJson.partners.length : null,
        hospitals: hospStats ? hospStats.totalHospitals : null,
        activeHospitals:
          hospStats && typeof hospStats.activeHospitals === 'number'
            ? hospStats.activeHospitals
            : null,
        hospitalServers:
          hospStats && typeof hospStats.totalServers === 'number'
            ? hospStats.totalServers
            : null,
        hospitalsError: !hospOk,
      });

      if (announce) {
        notify?.('Overview metrics refreshed.');
      }
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted || seq !== requestSeqRef.current) return;
      setErrorMsg('Network error loading overview metrics.');
    } finally {
      if (!controller.signal.aborted && seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [notify]);

  useEffect(() => {
    loadOverview();
    return () => {
      abortControllerRef.current?.abort();
    };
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
      <div aria-busy="true" className="mc-overview">
        <span className="overview-sr-only" role="status">
          Loading foundation KPIs and analytics…
        </span>
        <div className="overview-skel" style={{ height: 136, marginBottom: 16 }} />
        <div className="mc-kpi-row-3" style={{ marginBottom: 16 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="overview-skel overview-skel-kpi" />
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

  const totalDonationsAmount = Number(kpis.totalDonations?.amount || 0);
  const monthlyDonationsTotal = Number(kpis.totalDonations?.monthlyTotal || 0);
  const expenseThisMonth =
    kpis.expenses?.thisMonth ?? kpis.expenses?.amount ?? quickStats.expenseThisMonth ?? 0;
  const expenseOfDonationsPct =
    kpis.expenses?.percentOfDonations ??
    (totalDonationsAmount > 0 ? Math.round((Number(expenseThisMonth) / totalDonationsAmount) * 100) : 0);
  const netBalance =
    kpis.netBalance?.amount ?? quickStats.netBalance ?? totalDonationsAmount - Number(expenseThisMonth || 0);

  let memberSub;
  if (typeof kpis.totalMembers?.joinedThisMonth === 'number') {
    memberSub = kpis.totalMembers.joinedThisMonth > 0 ? `+${kpis.totalMembers.joinedThisMonth} this month` : '0 joined this month';
  } else if (typeof kpis.totalMembers?.monthlyGrowth === 'string' && kpis.totalMembers.monthlyGrowth.includes('this month')) {
    memberSub = kpis.totalMembers.monthlyGrowth;
  } else if (kpis.totalMembers?.monthlyGrowth === 'No prior month') {
    memberSub = Number(kpis.totalMembers?.count || 0) > 0 ? `${kpis.totalMembers.count} verified total` : '0 this month';
  } else {
    memberSub = `${kpis.totalMembers?.monthlyGrowth || '0'} this month`;
  }

  const healthCardsCount = kpis.healthCards?.count ?? summaryCounts.healthCards;
  const healthCardsActive = kpis.healthCards?.activeCount;
  const partnersCount = kpis.partners?.count ?? summaryCounts.partners;
  const partnersActive = kpis.partners?.activeCount;
  const hospitalsCount = summaryCounts.hospitals;
  const eventsThisMonth = kpis.upcomingEvents?.thisMonthCount;

  const primaryKpis = [
    {
      label: 'Active Health Cards',
      value: healthCardsCount ?? '—',
      sub: typeof healthCardsActive === 'number'
        ? `${healthCardsActive} active cards`
        : hospitalsCount !== null
          ? `${hospitalsCount} empanelled hospital${hospitalsCount === 1 ? '' : 's'}`
          : 'Swasthya Suraksha network',
      icon: HeartPulse,
      target: 'healthcare',
    },
    {
      label: 'Verified Members',
      value: kpis.totalMembers?.count ?? 0,
      sub: memberSub,
      icon: Users,
      target: 'membership',
    },
    {
      label: 'Empanelled Hospitals',
      value: hospitalsCount ?? '—',
      sub: summaryCounts.hospitalsError
        ? 'Directory stats unavailable'
        : hospitalsCount === 0
          ? 'No empanelled hospitals yet'
          : summaryCounts.activeHospitals !== null
            ? `${summaryCounts.activeHospitals} active · ${summaryCounts.hospitalServers ?? 0} servers`
            : 'Hospital directory',
      icon: Building2,
      target: 'hospitals',
    },
  ];

  const secondaryKpis = [
    {
      label: 'Partner Network',
      value: partnersCount ?? '—',
      sub: typeof partnersActive === 'number' ? `${partnersActive} verified` : 'Institutional partners',
      icon: Handshake,
      target: 'partners-guidance',
    },
    {
      label: 'Active Campaigns',
      value: kpis.activeCampaigns?.count ?? 0,
      sub: `${formatCompactRs(kpis.activeCampaigns?.totalRaised)} raised`,
      icon: Megaphone,
      target: 'donations',
    },
    {
      label: 'Events & Camps',
      value: kpis.upcomingEvents?.count ?? 0,
      sub: typeof eventsThisMonth === 'number' ? `${eventsThisMonth} this month` : `${kpis.upcomingEvents?.count ?? 0} scheduled`,
      icon: Calendar,
      target: 'website',
    },
    {
      label: 'Interns & Expenses',
      value: formatRs(expenseThisMonth),
      sub: `${kpis.activeInterns?.count ?? 0} interns · ${expenseOfDonationsPct}% spend`,
      icon: Wallet,
      target: 'operations',
    },
  ];

  const pendingIds = Number(quickStats.pendingIds || 0);
  const pendingReconciliations = Number(quickStats.pendingReconciliations || 0);
  const pendingComplaints = Number(quickStats.pendingComplaints || 0);
  const pendingEnquiries = Number(quickStats.pendingEnquiries || 0);
  const totalPendingActions = pendingIds + pendingReconciliations + pendingComplaints + pendingEnquiries;

  const actionQueueItems = [
    {
      id: 'queue-members',
      title: `${pendingIds} Member ID Approval${pendingIds === 1 ? '' : 's'}`,
      detail: `${quickStats.approvedIds || 0} approved IDs · ${quickStats.activeMembersLast30Days || 0} active members in last 30 days`,
      cta: 'Review Members',
      target: 'membership',
      urgent: pendingIds > 0,
    },
    {
      id: 'queue-hospitals',
      title: summaryCounts.hospitalsError
        ? 'Hospital & Healthcare Network (directory unavailable)'
        : `Hospital & Healthcare Network (${hospitalsCount ?? 0} hospital${hospitalsCount === 1 ? '' : 's'})`,
      detail: summaryCounts.hospitalsError
        ? 'Hospital counts could not be loaded — open Hospitals to verify or retry'
        : hospitalsCount === 0
          ? `${healthCardsCount ?? 0} issued health cards · add your first empanelled hospital`
          : `${healthCardsCount ?? 0} issued health cards · manage empanelled hospitals, servers & users`,
      cta: 'Manage Hospitals',
      target: 'hospitals',
      urgent: false,
    },
    {
      id: 'queue-donations',
      title: `${pendingReconciliations} Donation Reconciliation${pendingReconciliations === 1 ? '' : 's'}`,
      detail: `${formatCompactRs(monthlyDonationsTotal)} received this month · verify UPI/bank UTR & issue 80G receipts`,
      cta: 'Reconcile Ledger',
      target: 'donations',
      urgent: pendingReconciliations > 0,
    },
    {
      id: 'queue-support',
      title: `${pendingComplaints} Open Complaint${pendingComplaints === 1 ? '' : 's'} & ${pendingEnquiries} Enquir${pendingEnquiries === 1 ? 'y' : 'ies'}`,
      detail: 'Beneficiary applications, public grievances & support desk messages awaiting response',
      cta: 'Open Support',
      target: 'support',
      urgent: pendingComplaints + pendingEnquiries > 0,
    },
  ];

  const quickStatRows = [
    {
      label: 'Active Members',
      sub: `Last 30 days · ${quickStats.approvedIds} approved IDs`,
      value: quickStats.activeMembersLast30Days,
      target: 'membership',
    },
    {
      label: 'Pending Approvals',
      sub: `${totalPendingActions} item${totalPendingActions === 1 ? '' : 's'} awaiting review`,
      value: totalPendingActions,
      target: 'donations',
      danger: totalPendingActions > 0,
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
      label: 'Certificates Issued',
      sub: `${kpis.activeInterns?.count ?? 0} active interns`,
      value: kpis.activeInterns?.certificatesIssued ?? 0,
      target: 'certificates',
    },
  ];

  const rawMaxMonthlyTotal = Math.max(
    1,
    ...(monthlyDonations || []).map((m) => monthlyTotalOf(m))
  );
  const niceMax = Math.max(10000, Math.ceil(rawMaxMonthlyTotal / 10000) * 10000);
  const hasNoDonations =
    !monthlyDonations?.length ||
    monthlyDonations.every((m) => monthlyTotalOf(m) === 0);

  // Sparkline bars for Mercury Verdict Card (use live monthlyDonations or calm baseline)
  const sparkPoints = (monthlyDonations?.length ? monthlyDonations : []).slice(-7);
  const sparkMax = Math.max(1, ...sparkPoints.map((m) => monthlyTotalOf(m)));

  return (
    <div className="mc-overview">
      {/* Mercury Calm Header */}
      <div className="admin-section-header overview-unified-header">
        <div>
          <div className="overview-header-title-row">
            <h1>Foundation Overview</h1>
          </div>
          <p>
            Good {greetingWord}, Super Admin &middot; Financial calm, healthcare operations &amp; pending approvals
          </p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-ghost"
            onClick={() => loadOverview({ announce: true })}
          >
            <RefreshCw size={14} /> Refresh Data
          </button>
          {onNavigate && (
            <button
              type="button"
              className="admin-btn-primary"
              onClick={() => onNavigate('donations')}
            >
              <Plus size={14} /> Record Receipt
            </button>
          )}
        </div>
      </div>

      {/* Mercury Hero Verdict Card */}
      <section className="mc-verdict-card" aria-label="Total verified donations overview">
        <div className="mc-verdict-main">
          <div className="mc-verdict-label">Total Verified Donations</div>
          <div className="mc-verdict-num">{formatRs(totalDonationsAmount)}</div>
          <div className="mc-verdict-delta">
            <b>{formatCompactRs(monthlyDonationsTotal)} this month</b>
            <span>&middot; Net balance {formatRs(netBalance)} &middot; Live synced</span>
          </div>
        </div>

        <div className="mc-spark-wrap">
          {hasNoDonations ? (
            <div className="mc-spark-empty">
              <span>No monthly inflow trend yet</span>
              <button type="button" className="mc-q-act" onClick={handleShareDonationLink}>
                <Share2 size={12} /> Copy Donate Link
              </button>
            </div>
          ) : (
            <div className="mc-spark" role="img" aria-label="Monthly donation trend">
              {sparkPoints.map((pt, idx) => {
                const total = monthlyTotalOf(pt);
                const pct = Math.max(16, Math.round((total / sparkMax) * 100));
                const isLast = idx === sparkPoints.length - 1;
                const isPrev = idx === sparkPoints.length - 2;
                return (
                  <div
                    key={pt.month}
                    className={`mc-spark-bar${isLast ? ' is-latest' : isPrev ? ' is-prev' : ''}`}
                    title={`${pt.month}: ${formatRs(total)}`}
                  >
                    <i style={{ height: `${pct}%` }} />
                    <span>{pt.month}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Primary 3 Calm KPI Cards */}
      <section className="mc-kpi-row-3" aria-label="Core foundation metrics">
        {primaryKpis.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className="mc-kpi-card"
              onClick={() => onNavigate?.(card.target)}
              aria-label={`${card.label}: ${card.value}. ${card.sub}. Open module`}
            >
              <span className="mc-kpi-top">
                <small>{card.label}</small>
                <Icon size={15} className="mc-kpi-ico" aria-hidden="true" />
              </span>
              <strong>{card.value}</strong>
              <span className="mc-kpi-sub">{card.sub}</span>
            </button>
          );
        })}
      </section>

      {/* Secondary 4 Operations Metrics */}
      <section className="mc-kpi-row-4" aria-label="Operations metrics">
        {secondaryKpis.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className="mc-kpi-mini"
              onClick={() => onNavigate?.(card.target)}
              aria-label={`${card.label}: ${card.value}. ${card.sub}. Open module`}
            >
              <span className="mc-kpi-mini-head">
                <Icon size={14} aria-hidden="true" />
                <small>{card.label}</small>
              </span>
              <strong>{card.value}</strong>
              <span>{card.sub}</span>
            </button>
          );
        })}
      </section>

      {/* Ramp-Style "Needs Your Action" Approval Queue */}
      <section className="mc-queue-card" aria-labelledby="mc-queue-heading">
        <div className="mc-queue-head">
          <strong id="mc-queue-heading">Needs Your Action</strong>
          <span className={`mc-queue-pill${totalPendingActions > 0 ? ' is-pending' : ' is-clear'}`}>
            {totalPendingActions > 0
              ? `${totalPendingActions} ITEM${totalPendingActions === 1 ? '' : 'S'} PENDING`
              : 'ALL QUEUES CLEAR'}
          </span>
        </div>
        <div className="mc-queue-list">
          {actionQueueItems.map((item) => (
            <div key={item.id} className="mc-queue-row">
              <div className="mc-queue-copy">
                <b>
                  {item.urgent && <span className="mc-urgent-dot" aria-hidden="true" />}
                  {item.title}
                </b>
                <small>{item.detail}</small>
              </div>
              <button
                type="button"
                className="mc-q-act"
                onClick={() => onNavigate?.(item.target)}
              >
                {item.cta} <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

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
                <HandHeart size={20} />
              </span>
              <h3 className="overview-empty-title">No donations recorded yet</h3>
              <p className="overview-empty-text">
                Record the first donation or share the public giving link to see monthly inflow trends here.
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
                        fill="#135139"
                      >
                        <title>{`${row.month} Online: ${formatRs(row.online)}`}</title>
                      </rect>
                      <rect
                        x={groupX + 28}
                        y={180 - cashH}
                        width="24"
                        height={cashH}
                        rx="4"
                        fill="#B84A27"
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
                    <strong className="cash">{paymentBreakdown.cashPercent}% Cash / UPI</strong> ({formatRs(paymentBreakdown.cashAmount)})
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="overview-panel overview-quick-panel">
          <div className="overview-panel-head">
            <h2 className="overview-panel-title" style={{ margin: 0 }}>Operational Ledger</h2>
            <span className="mc-ledger-tag">SNAPSHOT</span>
          </div>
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

      {/* Stripe-Style Tabular Ledgers Row */}
      <div className="overview-feeds-grid">
        <div className="overview-panel mc-ledger-panel">
          <div className="mc-ledger-head">
            <div>
              <h2 className="overview-panel-title" style={{ margin: 0 }}>Recent Members</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="mc-ledger-tag">LIVE LEDGER</span>
              {onNavigate && (
                <button
                  type="button"
                  className="mc-q-act"
                  onClick={() => onNavigate('membership')}
                >
                  Manage All
                </button>
              )}
            </div>
          </div>
          {recentMembers?.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Member</th>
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
                      <td className="mc-mono-cell">{formatJoinedDate(m.joinedAt)}</td>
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
                          className="mc-q-act"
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
                <Users size={20} />
              </span>
              <h3 className="overview-empty-title">No members yet</h3>
              <p className="overview-empty-text">
                New member enrolments will appear in this live ledger automatically.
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
          <div className="overview-panel-head">
            <h2 className="overview-panel-title" style={{ margin: 0 }}>Recent Activity</h2>
            <span className="mc-ledger-tag">AUDIT LOG</span>
          </div>
          <div className="overview-activity-list">
            {(recentActivity || []).map((act) => (
              <div key={act.id} className="overview-activity-row">
                <span className={`overview-activity-icon ${act.kind || 'other'}`} aria-hidden="true">
                  <CheckCircle2 size={14} />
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
