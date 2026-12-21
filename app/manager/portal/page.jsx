'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Download,
  FileText,
  HandHeart,
  Handshake,
  LayoutGrid,
  LogOut,
  MapPin,
  Network,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import ReportExportModal from '../../components/ReportExportModal';
import '../../portal-responsive.css';

const PORTAL_CSS = `
.mgr-shell{display:grid;grid-template-columns:244px minmax(0,1fr);min-height:100vh;background:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b}
.mgr-shell *{box-sizing:border-box}
.mgr-sidebar{align-self:stretch;min-height:100%;height:auto;background:#0f172a;border-right:1px solid #1e293b}
.mgr-sidebar-inner{position:sticky;top:0;min-height:100vh;max-height:100vh;overflow-y:auto;overflow-x:hidden;padding:18px 14px 16px;display:flex;flex-direction:column;gap:16px;scrollbar-width:thin;scrollbar-color:#334155 transparent}
.mgr-sidebar-inner::-webkit-scrollbar{width:5px}
.mgr-sidebar-inner::-webkit-scrollbar-track{background:transparent}
.mgr-sidebar-inner::-webkit-scrollbar-thumb{background:#334155;border-radius:4px}
.mgr-sidebar-inner::-webkit-scrollbar-thumb:hover{background:#475569}
.mgr-sb-brand{display:flex;align-items:center;gap:10px;padding:2px 4px 0;min-width:0}
.mgr-sb-logo-wrap{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;padding:2px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28)}
.mgr-sb-logo{display:block;width:28px;height:28px;border-radius:50%;object-fit:contain;background:#fff}
.mgr-sb-title{font-size:16px;font-weight:700;color:#f8fafc;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mgr-sb-role{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#1d4ed8;color:#fff;font-size:11px;font-weight:700;letter-spacing:.03em;white-space:nowrap}
.mgr-sb-level{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#1e293b;border:1px solid #334155;color:#cbd5e1;font-size:11px;font-weight:600;white-space:nowrap}
.mgr-sb-badges{display:flex;flex-wrap:wrap;gap:6px;padding:0 4px}
.mgr-sb-user{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #1e293b;border-radius:12px;background:#111c33;min-width:0}
.mgr-avatar{width:40px;height:40px;flex:0 0 40px;border-radius:50%;display:grid;place-items:center;background:#1d4ed8;border:2px solid rgba(255,255,255,.25);font-size:14px;font-weight:800;color:#fff}
.mgr-sb-user-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.mgr-sb-user-text strong{font-size:13px;line-height:1.35;color:#f1f5f9;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.mgr-sb-user-text small{font-size:11.5px;line-height:1.4;color:#94a3b8;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.mgr-sb-nav{display:flex;flex-direction:column;gap:3px}
.mgr-sb-nav-label{padding:2px 12px 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}
.mgr-sb-link{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:8px;color:#cbd5e1;font-size:13.5px;font-weight:500;text-decoration:none;border:1px solid transparent;transition:background .15s ease,color .15s ease}
.mgr-sb-link:hover{background:#1e293b;color:#fff}
.mgr-sb-link[aria-current="page"]{background:rgba(37,99,235,0.22);color:#93c5fd;font-weight:600}
.mgr-sb-link:focus-visible{outline:2px solid #93c5fd;outline-offset:2px}
.mgr-sb-status{margin-top:24px;padding:12px;border:1px solid #1e293b;border-radius:12px;background:#111c33}
.mgr-sb-status-title{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}
.mgr-sb-status-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;font-size:12.5px;color:#94a3b8}
.mgr-sb-status-row strong{color:#f1f5f9;font-weight:600;text-align:right;overflow-wrap:anywhere}
.mgr-sb-status-row a{color:#93c5fd;font-weight:600;text-decoration:none}
.mgr-sb-status-row a:hover{text-decoration:underline}
.mgr-sb-status-pill{display:inline-flex;padding:2px 9px;border-radius:999px;background:rgba(16,185,129,.16);border:1px solid rgba(52,211,153,.3);color:#6ee7b7;font-size:11px;font-weight:700;white-space:nowrap}
.mgr-sb-foot{display:flex;flex-direction:column;gap:8px;margin-top:24px;border-top:1px solid #1e293b;padding-top:14px}
.mgr-sb-foot-link{display:flex;align-items:center;gap:8px;padding:9px 11px;border-radius:8px;color:#cbd5e1;font-size:13px;font-weight:600;text-decoration:none;border:1px solid #334155;background:#1e293b;cursor:pointer;font-family:inherit;text-align:left;width:100%}
.mgr-sb-foot-link:hover{background:#24334d;color:#fff}
.mgr-sb-foot-link:focus-visible{outline:2px solid #93c5fd;outline-offset:2px}
.mgr-sb-foot-link.signout:hover{color:#fca5a5;border-color:rgba(248,113,113,.4);background:rgba(220,38,38,.18)}
.mgr-main{display:flex;flex-direction:column;min-width:0}
.mgr-topbar{background:#fff;border-bottom:1px solid #e2e8f0;padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;position:sticky;top:0;z-index:20}
.mgr-topbar-left{display:flex;align-items:center;gap:12px;min-width:0}
.mgr-topbar h1{margin:0;font-size:19px;font-weight:700;color:#0f172a;letter-spacing:-.01em;line-height:1.25}
.mgr-topbar-sub{margin:2px 0 0;font-size:12.5px;color:#64748b}
.mgr-pill-demo{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;font-size:11px;font-weight:700;white-space:nowrap}
.mgr-topbar-actions{display:flex;flex-wrap:wrap;gap:9px}
.mgr-content{padding:22px 24px 42px;width:100%;max-width:1280px}
.mgr-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 16px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;border:1px solid transparent;transition:background .15s ease,border-color .15s ease;font-family:inherit}
.mgr-btn-primary{background:#0f2957;border-color:#0f2957;color:#fff}
.mgr-btn-primary:hover{background:#1e3a5f}
.mgr-btn-outline{background:#fff;border-color:#cbd5e1;color:#334155}
.mgr-btn-outline:hover{background:#f8fafc;border-color:#94a3b8}
.mgr-btn:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.mgr-anchor{scroll-margin-top:84px}
.mgr-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
.mgr-kpi{background:#fff;border:1px solid #e2e8f0;border-top:3px solid #0f2957;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.mgr-kpi-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.mgr-kpi-label{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#475569;line-height:1.4;padding-top:3px}
.mgr-ic{width:40px;height:40px;flex-shrink:0;border-radius:10px;display:grid;place-items:center}
.mgr-ic-navy{background:#e8edf5;color:#0f2957}
.mgr-ic-emerald{background:#ecfdf5;color:#047857}
.mgr-ic-slate{background:#f1f5f9;color:#475569}
.mgr-kpi-value{font-size:24px;font-weight:800;color:#0f172a;line-height:1.15;margin-top:10px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.mgr-kpi-sub{font-size:12.5px;color:#475569;margin-top:4px;line-height:1.45}
.mgr-grid2{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,0.85fr);gap:14px;margin-bottom:18px;align-items:start}
.mgr-stack{display:grid;gap:14px}
.mgr-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.mgr-card h2{margin:0 0 12px;font-size:15px;font-weight:700;color:#0f172a}
.mgr-card .mgr-card-sub{margin:-6px 0 12px;font-size:12.5px;color:#64748b;line-height:1.45}
.mgr-links{display:grid;gap:8px}
.mgr-link{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;font-size:13px;font-weight:600;color:#1e3a5f;text-decoration:none;transition:border-color .15s ease,background .15s ease,box-shadow .15s ease}
.mgr-link:hover{background:#fff;border-color:#93c5fd;box-shadow:0 2px 8px rgba(15,41,87,.12)}
.mgr-link:focus-visible{outline:3px solid #93c5fd;outline-offset:2px;border-color:#0f2957;background:#fff}
.mgr-link-icon{width:32px;height:32px;flex-shrink:0;border-radius:8px;display:grid;place-items:center}
.mgr-link-icon-navy{background:#e8edf5;color:#0f2957}
.mgr-link-icon-emerald{background:#ecfdf5;color:#047857}
.mgr-link-icon-slate{background:#f1f5f9;color:#475569}
.mgr-link-label{flex:1;min-width:0}
.mgr-link-chevron{flex-shrink:0;color:#64748b}
.mgr-kv{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#475569}
.mgr-kv:last-child{border-bottom:0}
.mgr-kv strong{color:#0f172a;font-variant-numeric:tabular-nums;text-align:right}
.mgr-bars{display:grid;gap:9px}
.mgr-bar-row{display:flex;align-items:center;gap:12px;font-size:13px}
.mgr-bar-label{width:104px;flex-shrink:0;color:#334155;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mgr-bar-track{flex:1;min-width:0;height:8px;border-radius:999px;background:#f1f5f9;overflow:hidden}
.mgr-bar-fill{display:block;height:100%;border-radius:999px}
.mgr-bar-count{font-variant-numeric:tabular-nums;font-weight:700;color:#0f172a;min-width:28px;text-align:right}
.mgr-recent{margin-top:14px;border-top:1px solid #f1f5f9;padding-top:12px;display:grid;gap:7px;font-size:12.5px;color:#475569}
.mgr-recent-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.mgr-recent-row strong{color:#0f172a;font-variant-numeric:tabular-nums}
.mgr-recent-sub{color:#64748b;font-size:12px;margin-top:1px;overflow-wrap:anywhere}
.mgr-status{display:inline-flex;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;background:#f1f5f9;color:#475569;white-space:nowrap}
.mgr-status.active{background:#dcfce7;color:#15803d}
.mgr-empty{font-size:12.5px;line-height:1.5;color:#475569}
.mgr-table-card{padding:4px 0 0;overflow:hidden}
.mgr-table-head{padding:16px 20px 4px}
.mgr-table-head h2{margin:0;font-size:16px;font-weight:700;color:#0f172a}
.mgr-table-wrap{overflow-x:auto}
.mgr-table{width:100%;border-collapse:collapse;font-size:13px;text-align:left}
.mgr-table th{padding:11px 16px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#64748b;background:#f8fafc;border-bottom:1px solid #e2e8f0;white-space:nowrap}
.mgr-table td{padding:12px 16px;color:#334155;border-bottom:1px solid #f1f5f9;vertical-align:middle}
.mgr-table tbody tr:hover td{background:#f8fafc}
.mgr-table tbody tr:last-child td{border-bottom:0}
.mgr-alert{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:18px;padding:12px 16px;border-radius:10px;font-size:13px}
.mgr-alert.error{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}
.mgr-select{width:100%;height:40px;padding:0 12px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-size:13px;color:#1e293b;cursor:pointer;font-family:inherit}
.mgr-select:focus{outline:none;border-color:#0f2957;box-shadow:0 0 0 3px rgba(15,41,87,.15)}
.mgr-export-label{display:block;font-size:12px;font-weight:700;color:#334155;margin:16px 0 6px}
.mgr-empty-state{min-height:100vh;display:grid;place-items:center;padding:24px;background:#f1f5f9}
.mgr-empty-card{max-width:460px;width:100%;text-align:center;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:30px;box-shadow:0 4px 16px rgba(15,23,42,.06)}
.mgr-empty-card h1{font-size:19px;margin:0 0 8px;color:#0f172a}
.mgr-empty-card p{font-size:13px;color:#64748b;margin:0 0 18px;line-height:1.5}
.mgr-empty-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.mgr-skel{border-radius:12px;background:linear-gradient(100deg,#e8edf4 40%,#f4f7fb 50%,#e8edf4 60%);background-size:200% 100%;animation:mgr-pulse 1.4s ease-in-out infinite}
.mgr-skel-dark{background:linear-gradient(100deg,#1e293b 40%,#24334d 50%,#1e293b 60%);background-size:200% 100%}
@keyframes mgr-pulse{to{background-position:-200% 0}}
.mgr-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:1023px){.mgr-shell{grid-template-columns:minmax(0,1fr)}.mgr-sidebar{position:relative;height:auto;max-height:none;overflow:visible;padding:0}.mgr-sidebar-inner{position:static;min-height:0;max-height:none;overflow:visible;padding:14px 16px;gap:12px}.mgr-sb-user{display:none}.mgr-sb-nav{flex-direction:row;overflow-x:auto;padding-bottom:2px}.mgr-sb-nav-label{display:none}.mgr-sb-link{white-space:nowrap}.mgr-sb-status{display:none}.mgr-sb-foot{flex-direction:row;flex-wrap:wrap;border-top:0;padding-top:0;margin-top:0}.mgr-sb-foot-link{width:auto;flex:1 1 160px}.mgr-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.mgr-grid2{grid-template-columns:minmax(0,1fr)}}
@media(max-width:640px){.mgr-kpis{grid-template-columns:1fr}.mgr-topbar{padding:12px 16px}.mgr-content{padding:16px 14px 32px}.mgr-topbar-actions{width:100%}.mgr-topbar-actions .mgr-btn{flex:1}}
@media(prefers-reduced-motion:reduce){.mgr-skel{animation:none}.mgr-btn,.mgr-link,.mgr-sb-link{transition:none}}
`;

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || '?';
}

const COMPLAINT_BAR_COLORS = {
  Pending: '#d97706',
  'In Progress': '#1d4ed8',
  'On Hold': '#64748b',
  Resolved: '#047857',
  Rejected: '#e11d48',
};

function Skeleton() {
  return (
    <div className="role-portal-app mgr-shell" aria-busy="true">
      <span className="mgr-sr-only" role="status">Loading your manager workspace…</span>
      <aside className="mgr-sidebar role-portal-sidebar" aria-hidden="true">
        <div className="mgr-sidebar-inner role-portal-sidebar-inner">
          <div className="mgr-skel mgr-skel-dark" style={{ height: 36, borderRadius: 10 }} />
          <div className="mgr-skel mgr-skel-dark" style={{ height: 64, borderRadius: 12 }} />
          <div className="mgr-skel mgr-skel-dark" style={{ height: 120, borderRadius: 12 }} />
          <div className="mgr-skel mgr-skel-dark" style={{ height: 38, borderRadius: 10, marginTop: 'auto' }} />
        </div>
      </aside>
      <div className="mgr-main">
        <div className="mgr-topbar">
          <div className="mgr-skel" style={{ height: 28, width: 220, borderRadius: 8 }} />
          <div className="mgr-skel" style={{ height: 38, width: 300, borderRadius: 9 }} />
        </div>
        <div className="mgr-content">
          <div className="mgr-kpis">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="mgr-skel" style={{ height: 118 }} />
            ))}
          </div>
          <div className="mgr-grid2">
            <div className="mgr-skel" style={{ height: 260 }} />
            <div className="mgr-skel" style={{ height: 260 }} />
          </div>
          <div className="mgr-skel" style={{ height: 220 }} />
        </div>
      </div>
    </div>
  );
}

export default function ManagerPortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [msg, setMsg] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportSet, setExportSet] = useState('coordinators');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const meRes = await fetch('/api/manager/me/', { cache: 'no-store' });
      if (!meRes.ok) { window.location.assign('/manager/login/'); return; }
      const res = await fetch('/api/manager/overview/', { cache: 'no-store' });
      if (!res.ok) { window.location.assign('/manager/login/'); return; }
      const json = await res.json().catch(() => ({}));
      if (!json.manager) { setLoadError('Unable to load your manager profile. Please retry.'); return; }
      setData(json);
    } catch {
      setLoadError('Network error loading your manager workspace. Please check your connection and retry.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/manager/logout/', { method: 'POST' });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setMsg(d?.error || 'Sign-out failed. Please try again.'); return; }
    } catch { setMsg('Network error signing out. Please try again.'); return; }
    window.location.assign('/manager/login/');
  };

  if (loading) {
    return (
      <>
        <style>{PORTAL_CSS}</style>
        <Skeleton />
      </>
    );
  }

  if (!data?.manager) {
    return (
      <>
        <style>{PORTAL_CSS}</style>
        <div className="role-portal-app mgr-shell" style={{ display: 'block' }}>
          <div className="mgr-empty-state">
            <div role="alert" className="mgr-empty-card">
              <h1>Unable to Load Workspace</h1>
              <p>{loadError || 'Something went wrong. Please retry.'}</p>
              <div className="mgr-empty-actions">
                <button type="button" className="mgr-btn mgr-btn-primary" onClick={load}>
                  <RefreshCw size={15} aria-hidden="true" /> Retry
                </button>
                <a href="/manager/login/" className="mgr-btn mgr-btn-outline">Go to Sign-In</a>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const { manager, coordinators = [], complaintsByStatus = {}, recentComplaints = [], exportRows = {} } = data;
  const summary = data.summary || {};
  const healthByStatus = Object.entries(summary.healthCardsByStatus || {});
  const complaintsSub = Object.entries(complaintsByStatus).map(([k, v]) => `${k}: ${v}`).join(' • ');
  const complaintsTotal = Object.values(complaintsByStatus).reduce((acc, v) => acc + Number(v || 0), 0);
  const donationsTotal = Number(summary.donationsTotal ?? summary.totalAmount ?? 0);
  const hasDonations = donationsTotal > 0;
  const coordinatorCollectionAmount = Number(summary.coordinatorCollectionAmount ?? summary.coordinatorDonationsTotal ?? 0);
  const kpis = [
    { label: 'Coordinators', value: summary.coordinators ?? '—', sub: `${summary.activeCoordinators ?? 0} active in your region`, icon: Users, cls: 'mgr-ic-navy' },
    { label: 'Members', value: summary.members ?? '—', sub: `${summary.activeMembers ?? 0} active members`, icon: UserCheck, cls: 'mgr-ic-navy' },
    { label: 'Health Cards', value: summary.healthCards ?? '—', sub: healthByStatus.length ? healthByStatus.map(([k, v]) => `${k}: ${v}`).join(' • ') : 'Issued across your region', icon: CreditCard, cls: 'mgr-ic-slate' },
    { label: 'Partners', value: summary.partners ?? '—', sub: `${summary.activePartners ?? 0} active • ${summary.partnerAccounts ?? 0} portal accounts`, icon: Handshake, cls: 'mgr-ic-slate' },
    { label: 'Donations (Total)', value: hasDonations ? `Rs. ${donationsTotal.toLocaleString('en-IN')}` : '—', sub: hasDonations ? (summary.donationsThisMonth ? `Rs. ${Number(summary.donationsThisMonth).toLocaleString('en-IN')} this month • ${summary.donationsCount ?? 0} records` : `${summary.donationsCount ?? 0} records • Rs. ${Number(summary.donationsSuccessTotal || 0).toLocaleString('en-IN')} successful`) : 'No donations recorded yet', icon: HandHeart, cls: 'mgr-ic-emerald' },
    { label: 'Complaints', value: summary.complaintsTotal ?? '—', sub: complaintsSub || 'No open complaints', icon: AlertCircle, cls: 'mgr-ic-slate' },
  ];
  const exportConfig = {
    coordinators: { title: 'Coordinators', columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'district', label: 'District' }, { key: 'state', label: 'State' }, { key: 'designation', label: 'Designation' }, { key: 'status', label: 'Status' }], rows: exportRows.coordinators || [], statuses: ['Active', 'Inactive'] },
    complaints: { title: 'Complaints', columns: [{ key: 'ticketNo', label: 'Ticket' }, { key: 'complainantName', label: 'Complainant' }, { key: 'category', label: 'Category' }, { key: 'subject', label: 'Subject' }, { key: 'status', label: 'Status' }, { key: 'createdAt', label: 'Created' }], rows: exportRows.complaints || [], statuses: ['Pending', 'In Progress', 'On Hold', 'Resolved', 'Rejected'] },
    donations: { title: 'Donations', columns: [{ key: 'receiptNo', label: 'Receipt' }, { key: 'donorName', label: 'Donor' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'purpose', label: 'Purpose' }, { key: 'createdAt', label: 'Created' }], rows: exportRows.donations || [], statuses: ['Success', 'Pending', 'Failed'] },
  }[exportSet];

  const shortcuts = [
    { href: '/healthcard/', label: 'Inspect Health Cards', icon: ClipboardCheck, tint: 'navy' },
    { href: '/partners/', label: 'Browse Partner Network', icon: Network, tint: 'emerald' },
    { href: '/audit-report/', label: 'View Audit Reports', icon: FileText, tint: 'slate' },
    { href: '/jobs/', label: 'Public Job Openings', icon: Briefcase, tint: 'navy' },
    { href: '/donation-history/', label: 'Donation Ledger', icon: BookOpen, tint: 'emerald' },
  ];

  return (
    <>
      <style>{PORTAL_CSS}</style>
      <div className="role-portal-app mgr-shell">
        <aside className="mgr-sidebar role-portal-sidebar" aria-label="Manager workspace navigation">
          <div className="mgr-sidebar-inner role-portal-sidebar-inner">
          <div className="mgr-sb-brand">
            <span className="mgr-sb-logo-wrap" aria-hidden="true">
              <img className="mgr-sb-logo" src="/logo.png" alt="" width={28} height={28} />
            </span>
            <span className="mgr-sb-title">GSDD Manager</span>
          </div>
          <div className="mgr-sb-badges">
            <span className="mgr-sb-role">Manager</span>
            {manager.level && <span className="mgr-sb-level">{manager.level}</span>}
          </div>
          <div className="mgr-sb-user">
            <span className="mgr-avatar" aria-hidden="true">{initials(manager.name)}</span>
            <span className="mgr-sb-user-text">
              <strong>{manager.name}</strong>
              <small>{manager.managerCode}</small>
              <small>{manager.district}, {manager.state}</small>
            </span>
          </div>
          <nav className="mgr-sb-nav" aria-label="Manager sections">
            <span className="mgr-sb-nav-label">Workspace</span>
            <a className="mgr-sb-link" href="#mgr-overview" aria-current="page"><LayoutGrid size={16} aria-hidden="true" /> Overview</a>
            <a className="mgr-sb-link" href="#mgr-regional"><MapPin size={16} aria-hidden="true" /> Regional Summary</a>
            <a className="mgr-sb-link" href="#mgr-coordinators"><Users size={16} aria-hidden="true" /> Coordinators</a>
          </nav>
          <div className="mgr-sb-status">
            <p className="mgr-sb-status-title">Workspace Status</p>
            <div className="mgr-sb-status-row"><span>Region</span><strong>{manager.district}, {manager.state}</strong></div>
            {manager.level && <div className="mgr-sb-status-row"><span>Level</span><strong>{manager.level}</strong></div>}
            <div className="mgr-sb-status-row"><span>Verification</span><span className="mgr-sb-status-pill">Active</span></div>
            <div className="mgr-sb-status-row"><span>Helpline</span><a href="tel:+919546752915">+91 9546752915</a></div>
          </div>
          <div className="mgr-sb-foot">
            <a className="mgr-sb-foot-link" href="/" ><span style={{ flex: 1 }}>Public Website</span><ArrowUpRight size={15} aria-hidden="true" /></a>
            <button type="button" className="mgr-sb-foot-link signout" onClick={handleLogout}>
              <LogOut size={15} aria-hidden="true" /><span style={{ flex: 1 }}>Sign Out</span>
            </button>
          </div>
          </div>
        </aside>

        <div className="mgr-main">
          <header className="mgr-topbar">
            <div className="mgr-topbar-left">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1>Manager Overview</h1>
                </div>
                <p className="mgr-topbar-sub">Welcome, {manager.name} · {manager.managerCode} · {manager.district}, {manager.state}</p>
              </div>
            </div>
            <div className="mgr-topbar-actions">
              <button type="button" onClick={load} className="mgr-btn mgr-btn-outline">
                <RefreshCw size={15} aria-hidden="true" /> Refresh
              </button>
              <button type="button" onClick={() => setExportOpen(true)} className="mgr-btn mgr-btn-primary">
                <Download size={15} aria-hidden="true" /> Export Report
              </button>
            </div>
          </header>

          <div className="mgr-content">
            {loadError && (
              <div role="alert" className="mgr-alert error">
                <span>{loadError}</span>
                <button type="button" className="mgr-btn mgr-btn-outline" onClick={load} style={{ height: 32, padding: '0 12px', fontSize: 12 }}>
                  <RefreshCw size={13} aria-hidden="true" /> Retry
                </button>
              </div>
            )}
            {msg && <div role="alert" className="mgr-alert error">{msg}</div>}

            <section id="mgr-overview" className="mgr-anchor mgr-kpis" aria-label="Regional key figures">
              {kpis.map((k) => {
                const Icon = k.icon;
                return (
                  <div key={k.label} className="mgr-kpi">
                    <div className="mgr-kpi-top">
                      <span className="mgr-kpi-label">{k.label}</span>
                      <span className={`mgr-ic ${k.cls}`} aria-hidden="true"><Icon size={19} /></span>
                    </div>
                    <div className="mgr-kpi-value">{k.value}</div>
                    <div className="mgr-kpi-sub">{k.sub}</div>
                  </div>
                );
              })}
            </section>

            <section id="mgr-regional" className="mgr-anchor mgr-grid2" aria-label="Regional summary and shortcuts">
              <div className="mgr-stack">
                <div className="mgr-card">
                  <h2>Health Cards &amp; Donations Summary</h2>
                  {healthByStatus.length > 0 ? (
                    healthByStatus.map(([status, count]) => (
                      <div key={status} className="mgr-kv"><span>Health Cards — {status}</span><strong>{count}</strong></div>
                    ))
                  ) : (
                    <div className="mgr-kv"><span>Health Cards issued</span><strong>{summary.healthCards ?? '—'}</strong></div>
                  )}
                  <div className="mgr-kv"><span>Donations total</span><strong>{hasDonations ? `Rs. ${donationsTotal.toLocaleString('en-IN')}` : '—'}</strong></div>
                  {summary.donationsThisMonth ? <div className="mgr-kv"><span>Donations this month</span><strong>Rs. {Number(summary.donationsThisMonth).toLocaleString('en-IN')}</strong></div> : null}
                  <div className="mgr-kv"><span>Successful donations</span><strong>{Number(summary.donationsSuccessTotal || summary.successfulAmount || 0) > 0 ? `Rs. ${Number(summary.donationsSuccessTotal || summary.successfulAmount || 0).toLocaleString('en-IN')}` : '—'}</strong></div>
                  <div className="mgr-kv"><span>Coordinator collections</span><strong>{summary.coordinatorDonationsCount ?? 0} records</strong></div>
                  <div className="mgr-kv"><span>Coordinator collection amount</span><strong>{coordinatorCollectionAmount > 0 ? `Rs. ${coordinatorCollectionAmount.toLocaleString('en-IN')}` : '—'}</strong></div>
                </div>

                <div className="mgr-card">
                  <h2>Complaints Status Breakdown</h2>
                  {Object.entries(complaintsByStatus).length === 0 ? (
                    <p className="mgr-empty">No complaint activity yet.</p>
                  ) : (
                    <div className="mgr-bars" role="list" aria-label="Complaints by status">
                      {Object.entries(complaintsByStatus).map(([status, count]) => {
                        const n = Number(count || 0);
                        const pct = n === 0 || complaintsTotal <= 0 ? 0 : Math.max(4, Math.round((n / complaintsTotal) * 100));
                        return (
                          <div key={status} className="mgr-bar-row" role="listitem">
                            <span className="mgr-bar-label">{status}</span>
                            <span className="mgr-bar-track" aria-hidden="true">
                              {n > 0 && <span className="mgr-bar-fill" style={{ width: `${pct}%`, background: COMPLAINT_BAR_COLORS[status] || '#475569' }} />}
                            </span>
                            <span className="mgr-bar-count">{n}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {recentComplaints.length > 0 && (
                    <div className="mgr-recent">
                      {recentComplaints.slice(0, 4).map((c) => (
                        <div key={c.ticketNo} className="mgr-recent-row">
                          <span>
                            <strong>{c.ticketNo}</strong>
                            {c.subject && <div className="mgr-recent-sub">{c.subject}</div>}
                          </span>
                          <span className="mgr-status">{c.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mgr-card">
                <h2>Operational Shortcuts</h2>
                <p className="mgr-card-sub">Jump straight to the regional records and public pages you review most.</p>
                <nav className="mgr-links" aria-label="Manager operational shortcuts">
                  {shortcuts.map((l) => {
                    const LinkIcon = l.icon;
                    return (
                      <Link key={l.href} href={l.href} className="mgr-link">
                        <span className={`mgr-link-icon mgr-link-icon-${l.tint}`} aria-hidden="true"><LinkIcon size={16} /></span>
                        <span className="mgr-link-label">{l.label}</span>
                        <ChevronRight size={16} color="#64748b" className="mgr-link-chevron" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </nav>
                <label htmlFor="mgr-export-set" className="mgr-export-label">Export dataset</label>
                <select id="mgr-export-set" value={exportSet} onChange={(e) => setExportSet(e.target.value)} className="mgr-select">
                  <option value="coordinators">Coordinators</option>
                  <option value="complaints">Complaints</option>
                  <option value="donations">Donations</option>
                </select>
              </div>
            </section>

            <section id="mgr-coordinators" className="mgr-anchor mgr-card mgr-table-card" aria-label="Coordinator oversight">
              <div className="mgr-table-head">
                <h2>Coordinator Oversight ({coordinators.length})</h2>
              </div>
              <div className="mgr-table-wrap">
                <table className="mgr-table">
                  <thead>
                    <tr>
                      <th>Code</th><th>Name</th><th>Region</th><th>Designation</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coordinators.length === 0 ? (
                      <tr><td colSpan={5} className="mgr-empty" style={{ padding: '28px 16px', textAlign: 'center' }}>No coordinators in your region yet. Coordinators you oversee will appear here once they are appointed.</td></tr>
                    ) : coordinators.map((c) => (
                      <tr key={c.code || c.name}>
                        <td><strong>{c.code}</strong></td>
                        <td>{c.name}<div style={{ color: '#475569', fontSize: 12.5 }}>{c.email}</div></td>
                        <td>{c.district}, {c.state}</td>
                        <td>{c.designation}</td>
                        <td><span className={`mgr-status${String(c.status).toLowerCase() === 'active' ? ' active' : ''}`}>{c.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>

        <ReportExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          title={exportConfig.title}
          subtitle={`Manager regional report — ${manager.district}, ${manager.state}`}
          columns={exportConfig.columns}
          rows={exportConfig.rows}
          statuses={exportConfig.statuses}
          summaryCards={[{ label: 'Coordinators', value: String(summary.coordinators ?? '—') }, { label: 'Members', value: String(summary.members ?? '—') }, { label: 'Health Cards', value: String(summary.healthCards ?? '—') }]}
          filenameBase={`manager-${exportSet}`}
        />
      </div>
    </>
  );
}
