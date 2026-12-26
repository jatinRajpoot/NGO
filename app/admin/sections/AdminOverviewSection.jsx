'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  HandHeart,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Share2,
  ArrowUpRight,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import './admin-system.css';

function formatRs(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN')}`;
}

function formatCompactRs(val) {
  const n = Number(val || 0);
  if (!Number.isFinite(n) || n === 0) return '₹0';
  const abs = Math.abs(n);
  if (abs >= 100000) return `₹${Number((n / 100000).toFixed(2))}L`;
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

function buildSmoothCurvePaths(values, width = 600, topY = 14, baseY = 94) {
  const safe = values.length >= 2 ? values : [0, ...(values.length ? values : [0])];
  const maxVal = Math.max(1, ...safe);
  const hasValues = safe.some((v) => v > 0);
  const stepX = width / (safe.length - 1);

  const pts = safe.map((v, i) => ({
    x: Number((i * stepX).toFixed(1)),
    y: hasValues
      ? Number((baseY - (v / maxVal) * (baseY - topY)).toFixed(1))
      : Number((baseY - 4).toFixed(1)),
  }));

  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = Number(((p0.x + p1.x) / 2).toFixed(1));
    d += ` C${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const area = `${d} L${width} ${baseY} L0 ${baseY} Z`;
  return { line: d, area, pts, hasValues };
}

export default function AdminOverviewSection({ onNavigate, notify }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [timeframe, setTimeframe] = useState('30d');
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

  const monthlySeries = useMemo(() => {
    const raw = Array.isArray(data?.monthlyDonations) ? data.monthlyDonations : [];
    if (timeframe === '7d') return raw.slice(-3);
    if (timeframe === '30d') return raw.slice(-4);
    return raw;
  }, [data, timeframe]);

  const curveData = useMemo(
    () => buildSmoothCurvePaths(monthlySeries.map((m) => monthlyTotalOf(m))),
    [monthlySeries]
  );

  if (loading) {
    return (
      <div aria-busy="true" className="ct-overview">
        <span className="overview-sr-only" role="status">
          Loading foundation KPIs and analytics…
        </span>
        <div className="overview-skel" style={{ height: 42, width: 320, marginBottom: 4 }} />
        <div className="ct-pastel-row">
          {[0, 1, 2].map((i) => (
            <div key={i} className="overview-skel" style={{ height: 148, borderRadius: 16 }} />
          ))}
        </div>
        <div className="ct-bottom-grid">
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
  const partnersCount = kpis.partners?.count ?? summaryCounts.partners;
  const hospitalsCount = summaryCounts.hospitals;
  const activeCampaignsCount = kpis.activeCampaigns?.count ?? 0;
  const upcomingEventsCount = kpis.upcomingEvents?.count ?? 0;
  const membersCount = kpis.totalMembers?.count ?? 0;

  const pendingIds = Number(quickStats.pendingIds || 0);
  const pendingReconciliations = Number(quickStats.pendingReconciliations || 0);
  const pendingComplaints = Number(quickStats.pendingComplaints || 0);
  const pendingEnquiries = Number(quickStats.pendingEnquiries || 0);
  const openSupportTotal = pendingComplaints + pendingEnquiries;
  const totalPendingActions = pendingIds + pendingReconciliations + openSupportTotal;

  const periodMetricValue = timeframe === '1y'
    ? totalDonationsAmount
    : timeframe === '7d'
      ? monthlyDonationsTotal
      : monthlyDonationsTotal || totalDonationsAmount;

  const periodRangeLabel = monthlySeries.length > 1
    ? `${monthlySeries[0].month} – ${monthlySeries[monthlySeries.length - 1].month}`
    : timeframe === '7d'
      ? 'Recent window'
      : timeframe === '30d'
        ? 'Last 30 days'
        : 'Last 12 months';

  const quickStatRows = [
    {
      label: 'Active Members (30d)',
      sub: `${quickStats.approvedIds || 0} approved IDs`,
      value: quickStats.activeMembersLast30Days ?? 0,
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
      label: 'Empanelled Hospitals',
      sub: summaryCounts.hospitalsError
        ? 'Directory stats unavailable'
        : `${summaryCounts.activeHospitals ?? 0} active · ${summaryCounts.hospitalServers ?? 0} servers`,
      value: hospitalsCount ?? '—',
      target: 'hospitals',
    },
    {
      label: 'Active Projects & Events',
      sub: `${quickStats.completedProjects || 0} completed · ${upcomingEventsCount} upcoming camps`,
      value: quickStats.activeProjects ?? 0,
      target: 'operations',
    },
    {
      label: 'Expenses This Month',
      sub: totalDonationsAmount > 0 ? `${expenseOfDonationsPct}% of donations` : 'Monthly operational spend',
      value: formatRs(expenseThisMonth),
      target: 'operations',
    },
    {
      label: 'Certificates & Interns',
      sub: `${kpis.activeInterns?.count ?? 0} active interns · ${partnersCount ?? 0} partners`,
      value: kpis.activeInterns?.certificatesIssued ?? 0,
      target: 'certificates',
    },
  ];

  const actionQueueItems = [
    {
      id: 'queue-members',
      title: `${pendingIds} Member ID Approval${pendingIds === 1 ? '' : 's'}`,
      detail: `${quickStats.approvedIds || 0} approved IDs · ${quickStats.activeMembersLast30Days || 0} active members in last 30 days`,
      cta: 'Review',
      target: 'membership',
      urgent: pendingIds > 0,
    },
    {
      id: 'queue-donations',
      title: `${pendingReconciliations} Donation Reconciliation${pendingReconciliations === 1 ? '' : 's'}`,
      detail: `${formatCompactRs(monthlyDonationsTotal)} received this month · verify UPI UTR & issue 80G receipts`,
      cta: 'Reconcile',
      target: 'donations',
      urgent: pendingReconciliations > 0,
    },
    {
      id: 'queue-support',
      title: `${pendingComplaints} Complaint${pendingComplaints === 1 ? '' : 's'} & ${pendingEnquiries} Enquir${pendingEnquiries === 1 ? 'y' : 'ies'}`,
      detail: 'Beneficiary applications, public grievances & support desk messages awaiting response',
      cta: 'Open',
      target: 'support',
      urgent: openSupportTotal > 0,
    },
  ];

  return (
    <div className="ct-overview">
      {/* Editorial Greeting Header */}
      <div className="ct-greeting-row">
        <h2 className="ct-greeting">Welcome, Super Admin</h2>
        <button
          type="button"
          className="ct-refresh-btn"
          onClick={() => loadOverview({ announce: true })}
        >
          <RefreshCw size={13} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* 3 Signature Pastel Editorial Action Cards (Contra Palette) */}
      <section className="ct-pastel-row" aria-label="Primary actions">
        <div className="ct-pastel-card ct-pastel-lavender">
          <div>
            <h3>Approve member IDs</h3>
            <p>
              {pendingIds > 0
                ? `${pendingIds} new enrolment${pendingIds === 1 ? '' : 's'} ready for verification and QR ID cards.`
                : `${membersCount} verified member${membersCount === 1 ? '' : 's'} · ${quickStats.approvedIds || 0} approved IDs active.`}
            </p>
          </div>
          <div className="ct-pastel-cta-row">
            <button
              type="button"
              className="ct-dark-pill-btn"
              onClick={() => onNavigate?.('membership')}
            >
              Review members
            </button>
          </div>
        </div>

        <div className="ct-pastel-card ct-pastel-sage">
          <div>
            <h3>Swasthya health network</h3>
            <p>
              {summaryCounts.hospitalsError
                ? `Manage ${healthCardsCount ?? 0} issued health cards and hospital directory.`
                : `Manage ${healthCardsCount ?? 0} active health cards across ${hospitalsCount ?? 0} empanelled hospital${hospitalsCount === 1 ? '' : 's'}.`}
            </p>
          </div>
          <div className="ct-pastel-cta-row">
            <button
              type="button"
              className="ct-dark-pill-btn"
              onClick={() => onNavigate?.('healthcare')}
            >
              Open healthcare
            </button>
          </div>
        </div>

        <div className="ct-pastel-card ct-pastel-citrus">
          <div>
            <h3>Record donation &amp; 80G</h3>
            <p>
              {pendingReconciliations > 0
                ? `Reconcile ${pendingReconciliations} UPI transfer${pendingReconciliations === 1 ? '' : 's'} and send instant 80G tax receipts.`
                : `${formatCompactRs(totalDonationsAmount)} verified total · issue instant 80G tax-exempt receipts.`}
            </p>
          </div>
          <div className="ct-pastel-cta-row">
            <button
              type="button"
              className="ct-dark-pill-btn"
              onClick={() => onNavigate?.('donations')}
            >
              Record receipt
            </button>
          </div>
        </div>
      </section>

      {/* All-in-One Workspace Summary Row */}
      <section className="ct-workspace-row" aria-label="Workspace summary">
        <div className="ct-ws-intro">
          <h3>Your all-in-one<br />NGO workspace</h3>
          <p>Use GSDD Admin to keep track of donations, verified members, and healthcare camps.</p>
        </div>

        <button
          type="button"
          className="ct-ws-card"
          onClick={() => onNavigate?.('donations')}
        >
          <div className="ct-ws-top">
            <span className="ct-ws-title">Donations</span>
            <span className="ct-ws-stat">{formatCompactRs(totalDonationsAmount)}</span>
          </div>
          <div className="ct-ws-bottom">
            <span className="ct-ws-sub">{formatCompactRs(monthlyDonationsTotal)} verified this month</span>
            <ArrowUpRight size={17} className="ct-ws-arrow" aria-hidden="true" />
          </div>
        </button>

        <button
          type="button"
          className="ct-ws-card"
          onClick={() => onNavigate?.('membership')}
        >
          <div className="ct-ws-top">
            <span className="ct-ws-title">Members</span>
            <span className="ct-ws-stat">{membersCount.toLocaleString('en-IN')}</span>
          </div>
          <div className="ct-ws-bottom">
            <span className="ct-ws-sub">{memberSub} · {pendingIds} pending</span>
            <ArrowUpRight size={17} className="ct-ws-arrow" aria-hidden="true" />
          </div>
        </button>

        <button
          type="button"
          className="ct-ws-card"
          onClick={() => onNavigate?.('support')}
        >
          <div className="ct-ws-top">
            <span className="ct-ws-title">Support</span>
            <span className="ct-ws-stat">{openSupportTotal} open</span>
          </div>
          <div className="ct-ws-bottom">
            <span className="ct-ws-sub">
              {openSupportTotal > 0 ? 'Beneficiary enquiries awaiting' : 'All support queues clear'}
            </span>
            <ArrowUpRight size={17} className="ct-ws-arrow" aria-hidden="true" />
          </div>
        </button>
      </section>

      {/* Timeframe Filter Pills */}
      <div className="ct-filter-pills" role="group" aria-label="Inflow timeframe">
        {[
          { key: '7d', label: '7d' },
          { key: '30d', label: '30d' },
          { key: '1y', label: '1y' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={`ct-t-pill${timeframe === item.key ? ' is-active' : ''}`}
            aria-pressed={timeframe === item.key}
            onClick={() => setTimeframe(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <h3 className="ct-section-kicker">Donations &amp; Inflow</h3>

      {/* Bottom Primary Analytics & Programs Spotlight Row */}
      <section className="ct-bottom-grid" aria-label="Inflow analytics and active programs">
        <div className="ct-chart-card">
          <div className="ct-chart-head">
            <div>
              <div className="ct-chart-label">Verified inflow &middot; {periodRangeLabel}</div>
              <div className="ct-chart-big">{formatRs(periodMetricValue)}</div>
            </div>
            <div className="ct-chart-meta">
              <span>Online <b>{paymentBreakdown.onlinePercent}%</b></span>
              <span>Cash / UPI <b>{paymentBreakdown.cashPercent}%</b></span>
              <span>Net <b>{formatCompactRs(netBalance)}</b></span>
            </div>
          </div>

          <div className="ct-chart-svg-wrap">
            <svg
              viewBox="0 0 600 108"
              width="100%"
              height="108"
              className="ct-chart-svg"
              role="img"
              aria-label={`Monthly donations inflow trend across ${periodRangeLabel}`}
            >
              <defs>
                <linearGradient id="ctInflowFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2D5BFF" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#2D5BFF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line className="ct-chart-baseline" x1="0" y1="94" x2="600" y2="94" strokeWidth="1" />
              <path d={curveData.area} fill="url(#ctInflowFill)" />
              <path
                d={curveData.line}
                fill="none"
                stroke="#2D5BFF"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
            <button
              type="button"
              className="ct-chart-float-pill"
              onClick={handleShareDonationLink}
            >
              <Share2 size={12} aria-hidden="true" />
              <span>Share donate link</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ct-spotlight-card">
          <div>
            <div className="ct-spot-top">
              <span className="ct-spot-brand">
                <Sparkles size={12} className="ct-verified-spark" aria-hidden="true" />
                <span>GSDD PROGRAMS</span>
              </span>
              <span className="ct-spot-tag">
                {activeCampaignsCount} active campaign{activeCampaignsCount === 1 ? '' : 's'}
              </span>
            </div>
            <h4 className="ct-spot-title">Foundation reach across active districts</h4>
          </div>

          <div className="ct-spot-body">
            <div className="ct-orb-stack" aria-hidden="true">
              <span className="ct-orb ct-orb-1">{healthCardsCount ?? 0}</span>
              <span className="ct-orb ct-orb-2">{hospitalsCount ?? 0}</span>
              <span className="ct-orb ct-orb-3">{partnersCount ?? 0}</span>
            </div>
            <p className="ct-spot-copy">
              <strong>{healthCardsCount ?? 0} health cards</strong>,{' '}
              <strong>{hospitalsCount ?? 0} hospitals</strong>, and{' '}
              <strong>{partnersCount ?? 0} institutional partners</strong> active across campaigns &amp; camps.
            </p>
          </div>

          <div className="ct-spot-footer">
            <button
              type="button"
              className="ct-link-action"
              onClick={() => onNavigate?.('operations')}
            >
              Open operations suite <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Secondary Operations Row: Needs Your Action + Operational Ledger */}
      <div className="overview-analytics-grid ct-secondary-grid">
        <div className="overview-panel">
          <div className="mc-queue-head">
            <strong>Needs Your Action</strong>
            <span className={`mc-queue-pill${totalPendingActions > 0 ? ' is-pending' : ' is-clear'}`}>
              {totalPendingActions > 0
                ? `${totalPendingActions} PENDING`
                : 'ALL CLEAR'}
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
        </div>

        <div className="overview-panel overview-quick-panel">
          <div className="overview-panel-head">
            <h3 className="overview-panel-title" style={{ margin: 0 }}>Operational Snapshot</h3>
            <span className="mc-ledger-tag">LIVE METRICS</span>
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

      {/* Bottom Tabular Ledgers Row */}
      <div className="overview-feeds-grid">
        <div className="overview-panel mc-ledger-panel">
          <div className="mc-ledger-head">
            <h3 className="overview-panel-title" style={{ margin: 0 }}>Recent Members</h3>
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
              <h4 className="overview-empty-title">No members yet</h4>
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
            <h3 className="overview-panel-title" style={{ margin: 0 }}>Recent Activity</h3>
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
              <div className="overview-empty-state" style={{ padding: '20px 12px' }}>
                <span className="overview-empty-icon" aria-hidden="true">
                  <HandHeart size={18} />
                </span>
                <p className="overview-activity-empty">
                  Recent donations, member approvals, and camp updates will stream here live.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
