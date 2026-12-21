'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Copy,
  HandHeart,
  Handshake,
  LayoutGrid,
  Link2,
  LogOut,
  Network,
  RefreshCw,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import '../../portal-responsive.css';

const PORTAL_CSS = `
.prt-shell{display:grid;grid-template-columns:244px minmax(0,1fr);min-height:100vh;background:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b}
.prt-shell *{box-sizing:border-box}
.prt-sidebar{align-self:stretch;min-height:100%;height:auto;background:#0f172a;border-right:1px solid #1e293b}
.prt-sidebar-inner{position:sticky;top:0;min-height:100vh;max-height:100vh;overflow-y:auto;overflow-x:hidden;padding:18px 14px 16px;display:flex;flex-direction:column;gap:16px;scrollbar-width:thin;scrollbar-color:#334155 transparent}
.prt-sidebar-inner::-webkit-scrollbar{width:5px}
.prt-sidebar-inner::-webkit-scrollbar-track{background:transparent}
.prt-sidebar-inner::-webkit-scrollbar-thumb{background:#334155;border-radius:4px}
.prt-sidebar-inner::-webkit-scrollbar-thumb:hover{background:#475569}
.prt-sb-brand{display:flex;align-items:center;gap:10px;padding:2px 4px 0;min-width:0}
.prt-sb-logo-wrap{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;padding:2px;border-radius:50%;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28)}
.prt-sb-logo{display:block;width:28px;height:28px;border-radius:50%;object-fit:contain;background:#fff}
.prt-sb-title{font-size:16px;font-weight:700;color:#f8fafc;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.prt-sb-role{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#1d4ed8;color:#fff;font-size:11px;font-weight:700;letter-spacing:.03em;white-space:nowrap}
.prt-sb-level{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#1e293b;border:1px solid #334155;color:#cbd5e1;font-size:11px;font-weight:600;white-space:nowrap}
.prt-sb-badges{display:flex;flex-wrap:wrap;gap:6px;padding:0 4px}
.prt-sb-user{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #1e293b;border-radius:12px;background:#111c33;min-width:0}
.prt-avatar{width:40px;height:40px;flex:0 0 40px;border-radius:50%;display:grid;place-items:center;background:#1d4ed8;border:2px solid rgba(255,255,255,.25);font-size:14px;font-weight:800;color:#fff}
.prt-sb-user-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.prt-sb-user-text strong{font-size:13px;line-height:1.35;color:#f1f5f9;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.prt-sb-user-text small{font-size:11.5px;line-height:1.4;color:#94a3b8;white-space:normal;overflow:visible;overflow-wrap:anywhere}
.prt-sb-nav{display:flex;flex-direction:column;gap:3px}
.prt-sb-nav-label{padding:2px 12px 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}
.prt-sb-link{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:8px;color:#cbd5e1;font-size:13.5px;font-weight:500;text-decoration:none;border:1px solid transparent;transition:background .15s ease,color .15s ease}
.prt-sb-link:hover{background:#1e293b;color:#fff}
.prt-sb-link[aria-current="page"]{background:rgba(37,99,235,0.22);color:#93c5fd;font-weight:600}
.prt-sb-link:focus-visible{outline:2px solid #93c5fd;outline-offset:2px}
.prt-sb-status{margin-top:24px;padding:12px;border:1px solid #1e293b;border-radius:12px;background:#111c33}
.prt-sb-status-title{margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}
.prt-sb-status-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;font-size:12.5px;color:#94a3b8}
.prt-sb-status-row strong{color:#f1f5f9;font-weight:600;text-align:right;overflow-wrap:anywhere}
.prt-sb-status-row a{color:#93c5fd;font-weight:600;text-decoration:none}
.prt-sb-status-row a:hover{text-decoration:underline}
.prt-sb-status-pill{display:inline-flex;padding:2px 9px;border-radius:999px;background:rgba(16,185,129,.16);border:1px solid rgba(52,211,153,.3);color:#6ee7b7;font-size:11px;font-weight:700;white-space:nowrap}
.prt-sb-foot{display:flex;flex-direction:column;gap:8px;margin-top:24px;border-top:1px solid #1e293b;padding-top:14px}
.prt-sb-foot-link{display:flex;align-items:center;gap:8px;padding:9px 11px;border-radius:8px;color:#cbd5e1;font-size:13px;font-weight:600;text-decoration:none;border:1px solid #334155;background:#1e293b;cursor:pointer;font-family:inherit;text-align:left;width:100%}
.prt-sb-foot-link:hover{background:#24334d;color:#fff}
.prt-sb-foot-link:focus-visible{outline:2px solid #93c5fd;outline-offset:2px}
.prt-sb-foot-link.signout:hover{color:#fca5a5;border-color:rgba(248,113,113,.4);background:rgba(220,38,38,.18)}
.prt-main{display:flex;flex-direction:column;min-width:0}
.prt-topbar{background:#fff;border-bottom:1px solid #e2e8f0;padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;position:sticky;top:0;z-index:20}
.prt-topbar-left{display:flex;align-items:center;gap:12px;min-width:0}
.prt-topbar h1{margin:0;font-size:19px;font-weight:700;color:#0f172a;letter-spacing:-.01em;line-height:1.25}
.prt-topbar-sub{margin:2px 0 0;font-size:12.5px;color:#64748b}
.prt-pill-demo{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;font-size:11px;font-weight:700;white-space:nowrap}
.prt-topbar-actions{display:flex;flex-wrap:wrap;gap:9px}
.prt-content{padding:22px 24px 42px;width:100%;max-width:1280px}
.prt-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 16px;border-radius:9px;font-size:13px;font-weight:600;cursor:pointer;text-decoration:none;border:1px solid transparent;transition:background .15s ease,border-color .15s ease;font-family:inherit}
.prt-btn-outline{background:#fff;border-color:#cbd5e1;color:#334155}
.prt-btn-outline:hover{background:#f0fdf4;border-color:#6ee7b7}
.prt-btn-primary{background:#047857;border-color:#047857;color:#fff}
.prt-btn-primary:hover{background:#065f46}
.prt-btn:focus-visible{outline:3px solid #6ee7b7;outline-offset:2px}
.prt-anchor{scroll-margin-top:84px}
.prt-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
.prt-kpi{background:#fff;border:1px solid #e2e8f0;border-top:3px solid #0f2957;border-radius:12px;padding:18px;box-shadow:0 1px 3px rgba(15,23,42,.04)}
.prt-kpi-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.prt-kpi-label{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#475569;line-height:1.4;padding-top:3px}
.prt-ic{width:40px;height:40px;flex-shrink:0;border-radius:10px;display:grid;place-items:center}
.prt-ic-navy{background:#e8edf5;color:#0f2957}
.prt-ic-emerald{background:#ecfdf5;color:#047857}
.prt-ic-slate{background:#f1f5f9;color:#475569}
.prt-kpi-value{font-size:24px;font-weight:800;color:#0f172a;line-height:1.15;margin-top:10px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.prt-kpi-value.sm{font-size:17px;padding-top:4px}
.prt-kpi-sub{font-size:12.5px;color:#475569;margin-top:4px;line-height:1.45}
.prt-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px;box-shadow:0 1px 3px rgba(15,23,42,.04);margin-bottom:18px}
.prt-card h2{margin:0 0 6px;font-size:16px;font-weight:700;color:#0f172a}
.prt-card .prt-card-sub{margin:0 0 16px;font-size:12.5px;line-height:1.5;color:#64748b}
.prt-ref-row{padding:14px 0;border-top:1px solid #f1f5f9}
.prt-ref-row:first-of-type{border-top:0;padding-top:2px}
.prt-ref-head{margin-bottom:9px}
.prt-ref-label{font-size:13px;font-weight:700;color:#0f172a}
.prt-ref-desc{margin:3px 0 0;font-size:12.5px;line-height:1.45;color:#475569}
.prt-ref-line{display:flex;align-items:center;gap:10px}
.prt-ref-input{flex:1;min-width:0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13.5px;color:#0f172a;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:9px 12px;height:42px;white-space:nowrap;overflow:hidden;text-overflow:clip}
.prt-ref-input:focus{outline:none;border-color:#047857;box-shadow:0 0 0 3px rgba(4,120,87,.15)}
.prt-copy-btn{flex-shrink:0;min-width:116px;height:40px}
.prt-copy-btn.copied{background:#047857;border-color:#047857;color:#fff}
.prt-copy-btn.copied:hover{background:#065f46}
.prt-copy-toast{display:flex;align-items:center;gap:6px;margin:9px 0 0;font-size:12.5px;font-weight:600;color:#047857;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;padding:7px 10px}
.prt-note{margin:16px 0 0;font-size:12.5px;line-height:1.55;color:#475569;border-top:1px solid #f1f5f9;padding-top:14px}
.prt-note code{background:#f1f5f9;border:1px solid #e2e8f0;border-radius:5px;padding:1px 6px;font-size:11px;color:#065f46}
.prt-grid2{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-items:start}
.prt-grid2>.prt-card{margin-bottom:0}
.prt-activity{display:grid;gap:16px;font-size:13px}
.prt-activity h3{margin:0 0 7px;font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#475569}
.prt-activity-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #f1f5f9;color:#334155;min-width:0}
.prt-activity-row:last-child{border-bottom:0}
.prt-activity-row .amt{font-weight:700;color:#0f172a;font-variant-numeric:tabular-nums;white-space:nowrap}
.prt-activity-main{min-width:0}
.prt-activity-sub{color:#475569;font-size:12.5px;margin-top:2px;line-height:1.45}
.prt-activity-side{display:grid;justify-items:end;gap:4px;flex-shrink:0;text-align:right}
.prt-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:11px;font-weight:700;white-space:nowrap}
.prt-status{display:inline-flex;padding:2px 8px;border-radius:999px;background:#f1f5f9;color:#475569;font-size:11px;font-weight:700;white-space:nowrap}
.prt-status.ok{background:#dcfce7;color:#15803d}
.prt-empty{font-size:12.5px;line-height:1.5;color:#475569;padding:4px 0}
.prt-subhead{margin:18px 0 8px;font-size:13px;font-weight:700;color:#0f172a}
.prt-subhead:first-of-type{margin-top:2px}
.prt-net-list{display:grid;gap:2px}
.prt-net-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#334155;min-width:0}
.prt-net-row:last-child{border-bottom:0}
.prt-net-row .sub{color:#64748b;font-size:12px;margin-top:1px;line-height:1.45}
.prt-table-wrap{overflow-x:auto;border:1px solid #e2e8f0;border-radius:10px}
.prt-table{width:100%;border-collapse:collapse;font-size:13.5px;text-align:left}
.prt-table th{padding:12px 16px;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#64748b;background:#f8fafc;border-bottom:1px solid #e2e8f0;white-space:nowrap}
.prt-table th:nth-child(1){width:38%}
.prt-table th:nth-child(2){width:28%}
.prt-table th:nth-child(3){width:34%}
.prt-table td{padding:13px 16px;color:#334155;border-bottom:1px solid #f1f5f9;vertical-align:middle;line-height:1.45}
.prt-table tbody tr:hover td{background:#f8fafc}
.prt-table tbody tr:last-child td{border-bottom:0}
.prt-alert{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:18px;padding:12px 16px;border-radius:10px;font-size:13px}
.prt-alert.error{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}
.prt-alert.success{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46}
.prt-empty-state{min-height:100vh;display:grid;place-items:center;padding:24px;background:#f1f5f9}
.prt-empty-card{max-width:460px;width:100%;text-align:center;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:30px;box-shadow:0 4px 16px rgba(15,23,42,.06)}
.prt-empty-card h1{font-size:19px;margin:0 0 8px;color:#0f172a}
.prt-empty-card p{font-size:13px;color:#64748b;margin:0 0 18px;line-height:1.5}
.prt-empty-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.prt-skel{border-radius:12px;background:linear-gradient(100deg,#e8edf4 40%,#f4f7fb 50%,#e8edf4 60%);background-size:200% 100%;animation:prt-pulse 1.4s ease-in-out infinite}
.prt-skel-dark{background:linear-gradient(100deg,#1e293b 40%,#24334d 50%,#1e293b 60%);background-size:200% 100%}
@keyframes prt-pulse{to{background-position:-200% 0}}
.prt-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:1023px){.prt-shell{grid-template-columns:minmax(0,1fr)}.prt-sidebar{position:relative;height:auto;max-height:none;overflow:visible;padding:0}.prt-sidebar-inner{position:static;min-height:0;max-height:none;overflow:visible;padding:14px 16px;gap:12px}.prt-sb-user{display:none}.prt-sb-nav{flex-direction:row;overflow-x:auto;padding-bottom:2px}.prt-sb-nav-label{display:none}.prt-sb-link{white-space:nowrap}.prt-sb-status{display:none}.prt-sb-foot{flex-direction:row;flex-wrap:wrap;border-top:0;padding-top:0;margin-top:0}.prt-sb-foot-link{width:auto;flex:1 1 160px}.prt-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.prt-grid2{grid-template-columns:minmax(0,1fr)}.prt-grid2 .prt-card{margin-bottom:18px}.prt-grid2 .prt-card:last-child{margin-bottom:0}}
@media(max-width:640px){.prt-kpis{grid-template-columns:1fr}.prt-topbar{padding:12px 16px}.prt-content{padding:16px 14px 32px}.prt-topbar-actions{width:100%}.prt-topbar-actions .prt-btn{flex:1}.prt-copy-btn{min-width:96px;padding:0 10px;font-size:12px}.prt-ref-input{font-size:0.8rem}}
@media(prefers-reduced-motion:reduce){.prt-skel{animation:none}.prt-btn,.prt-sb-link{transition:none}}
`;

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('') || '?';
}

const PRODUCTION_SITE_URL = 'https://gsddfoundation.org';

// Canonical production base URL for referral links. On localhost /
// 127.0.0.1 always use the production site — never build shareable
// referral URLs from the current (development) origin.
function getPublicSiteUrl() {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return PRODUCTION_SITE_URL;
  }
  const envUrl = String(process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) return PRODUCTION_SITE_URL;
  try {
    const parsed = new URL(envUrl);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return PRODUCTION_SITE_URL;
    return parsed.origin;
  } catch { return PRODUCTION_SITE_URL; }
}

function sanitizeReferralUrl(value, path, publicSiteUrl) {
  const text = String(value || '').trim();
  if (text && !text.includes('localhost') && !text.includes('127.0.0.1')) {
    try {
      const parsed = new URL(text);
      if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') return `${publicSiteUrl}${parsed.pathname}${parsed.search}`;
    } catch { /* fall through to canonical rebuild */ }
  }
  return `${publicSiteUrl}${path}`;
}

function CopyRow({ label, description, value }) {
  const [copied, setCopied] = useState(false);
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const markCopied = () => {
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const copy = async () => {
    const text = String(value || '');
    try {
      await navigator.clipboard.writeText(text);
      markCopied();
      return;
    } catch {
      // Fallback for browsers/contexts without asynchronous clipboard access.
      const input = inputRef.current;
      if (input) {
        input.select();
        try {
          document.execCommand('copy');
          markCopied();
        } catch { /* clipboard unavailable */ }
      }
    }
  };

  const safeValue = String(value || '');
  const inputId = `copy-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <div className="prt-ref-row">
      <div className="prt-ref-head">
        <label htmlFor={inputId} className="prt-ref-label">{label}</label>
        {description && <p className="prt-ref-desc">{description}</p>}
      </div>
      <div className="prt-ref-line">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          readOnly
          value={safeValue}
          className="prt-ref-input"
          aria-label={label}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          onClick={copy}
          className={`prt-btn prt-btn-outline prt-copy-btn${copied ? ' copied' : ''}`}
          aria-live="polite"
        >
          {copied ? <><Check size={14} aria-hidden="true" /> Copied ✓</> : <><Copy size={14} aria-hidden="true" /> Copy Link</>}
        </button>
      </div>
      {copied && (
        <p role="status" className="prt-copy-toast">
          <Check size={13} aria-hidden="true" /> Link copied to clipboard — share it anywhere.
        </p>
      )}
    </div>
  );
}

function Skeleton() {
  return (
    <div className="role-portal-app prt-shell" aria-busy="true">
      <span className="prt-sr-only" role="status">Loading your partner workspace…</span>
      <aside className="prt-sidebar role-portal-sidebar" aria-hidden="true">
        <div className="prt-sidebar-inner role-portal-sidebar-inner">
          <div className="prt-skel prt-skel-dark" style={{ height: 36, borderRadius: 10 }} />
          <div className="prt-skel prt-skel-dark" style={{ height: 64, borderRadius: 12 }} />
          <div className="prt-skel prt-skel-dark" style={{ height: 150, borderRadius: 12 }} />
          <div className="prt-skel prt-skel-dark" style={{ height: 38, borderRadius: 10, marginTop: 'auto' }} />
        </div>
      </aside>
      <div className="prt-main">
        <div className="prt-topbar">
          <div className="prt-skel" style={{ height: 28, width: 220, borderRadius: 8 }} />
          <div className="prt-skel" style={{ height: 38, width: 220, borderRadius: 9 }} />
        </div>
        <div className="prt-content">
          <div className="prt-kpis">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="prt-skel" style={{ height: 118 }} />
            ))}
          </div>
          <div className="prt-skel" style={{ height: 260, marginBottom: 18 }} />
          <div className="prt-skel" style={{ height: 240 }} />
        </div>
      </div>
    </div>
  );
}

export default function PartnerPortalPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const meRes = await fetch('/api/partner/me/', { cache: 'no-store' });
      if (!meRes.ok) { window.location.assign('/partner/login/'); return; }
      const res = await fetch('/api/partner/overview/', { cache: 'no-store' });
      if (!res.ok) { window.location.assign('/partner/login/'); return; }
      const json = await res.json().catch(() => ({}));
      if (!json.partner) { setLoadError('Unable to load your partner profile. Please retry.'); return; }
      setData(json);
    } catch {
      setLoadError('Network error loading your partner workspace. Please check your connection and retry.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/partner/logout/', { method: 'POST' });
      if (!res.ok) { const d = await res.json().catch(() => ({})); setMsg(d?.error || 'Sign-out failed. Please try again.'); return; }
    } catch { setMsg('Network error signing out. Please try again.'); return; }
    window.location.assign('/partner/login/');
  };

  if (loading) {
    return (
      <>
        <style>{PORTAL_CSS}</style>
        <Skeleton />
      </>
    );
  }

  if (!data?.partner) {
    return (
      <>
        <style>{PORTAL_CSS}</style>
        <div className="role-portal-app prt-shell" style={{ display: 'block' }}>
          <div className="prt-empty-state">
            <div role="alert" className="prt-empty-card">
              <h1>Unable to Load Workspace</h1>
              <p>{loadError || 'Something went wrong. Please retry.'}</p>
              <div className="prt-empty-actions">
                <button type="button" className="prt-btn prt-btn-primary" onClick={load}>
                  <RefreshCw size={15} aria-hidden="true" /> Retry
                </button>
                <a href="/partner/login/" className="prt-btn prt-btn-outline">Go to Sign-In</a>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const { partner, referralLinks = {}, network = [], healthcareNetwork = [], recentReferrals = { members: [], donations: [] }, recentActivity = [] } = data;
  const summary = data.summary || {};
  const kpis = [
    { label: 'Referred Members', value: summary.referredMembers ?? '—', sub: 'Members who joined via your links', icon: Users, cls: 'prt-ic-navy' },
    { label: 'Referred Donations', value: summary.referredDonations ?? '—', sub: 'Donations credited to your account', icon: HandHeart, cls: 'prt-ic-emerald' },
    { label: 'Referred Amount', value: `Rs. ${Number(summary.referredDonationTotal || 0).toLocaleString('en-IN')}`, sub: 'Total referred donation value', icon: Wallet, cls: 'prt-ic-emerald' },
    { label: 'Est. Commission', value: `Rs. ${Number(summary.estimatedCommission || 0).toLocaleString('en-IN')}`, sub: `At your ${summary.commissionRate ?? 0}% commission rate`, icon: TrendingUp, cls: 'prt-ic-emerald' },
    { label: 'Network Partners', value: summary.networkPartners ?? '—', sub: 'Partners in your network directory', icon: Handshake, cls: 'prt-ic-slate' },
    { label: 'Partner Type', value: partner.partnerType || '—', sub: `Code ${partner.partnerCode || '—'}`, icon: UserCheck, cls: 'prt-ic-navy', small: true },
  ];

  const PUBLIC_SITE_URL = getPublicSiteUrl();
  const refCode = encodeURIComponent(partner.partnerCode || '');
  const displayReferralLinks = {
    membership: sanitizeReferralUrl(referralLinks.membership?.replace(/\/membership\/?/, '/member/register/'), `/member/register/?ref=${refCode}`, PUBLIC_SITE_URL),
    donation: sanitizeReferralUrl(referralLinks.donation, `/donate/?ref=${refCode}`, PUBLIC_SITE_URL),
    healthCard: sanitizeReferralUrl(referralLinks.healthCard?.replace(/\/healthcare\/?/, '/healthcard/'), `/healthcard/?ref=${refCode}`, PUBLIC_SITE_URL),
  };

  return (
    <>
      <style>{PORTAL_CSS}</style>
      <div className="role-portal-app prt-shell">
        <aside className="prt-sidebar role-portal-sidebar" aria-label="Partner workspace navigation">
          <div className="prt-sidebar-inner role-portal-sidebar-inner">
          <div className="prt-sb-brand">
            <span className="prt-sb-logo-wrap" aria-hidden="true">
              <img className="prt-sb-logo" src="/logo.png" alt="" width={28} height={28} />
            </span>
            <span className="prt-sb-title">GSDD Partner</span>
          </div>
          <div className="prt-sb-badges">
            <span className="prt-sb-role">Partner</span>
            {partner.partnerType && <span className="prt-sb-level">{partner.partnerType}</span>}
            {summary.commissionRate != null && <span className="prt-sb-level">Commission {summary.commissionRate}%</span>}
          </div>
          <div className="prt-sb-user">
            <span className="prt-avatar" aria-hidden="true">{initials(partner.organizationName)}</span>
            <span className="prt-sb-user-text">
              <strong>{partner.organizationName}</strong>
              <small>{partner.partnerCode}</small>
              <small>{partner.contactPerson} · {partner.district}, {partner.state}</small>
            </span>
          </div>
          <nav className="prt-sb-nav" aria-label="Partner sections">
            <span className="prt-sb-nav-label">Workspace</span>
            <a className="prt-sb-link" href="#prt-overview" aria-current="page"><LayoutGrid size={16} aria-hidden="true" /> Overview</a>
            <a className="prt-sb-link" href="#prt-referrals"><Link2 size={16} aria-hidden="true" /> Referral Links</a>
            <a className="prt-sb-link" href="#prt-network"><Network size={16} aria-hidden="true" /> Network Directory</a>
            <a className="prt-sb-link" href="#prt-activity"><Activity size={16} aria-hidden="true" /> Referral Activity</a>
          </nav>
          <div className="prt-sb-status">
            <p className="prt-sb-status-title">Workspace Status</p>
            <div className="prt-sb-status-row"><span>Region</span><strong>{partner.district}, {partner.state}</strong></div>
            <div className="prt-sb-status-row"><span>Category</span><strong>{partner.partnerType || 'Partner'}</strong></div>
            <div className="prt-sb-status-row"><span>Verification</span><span className="prt-sb-status-pill">Active</span></div>
            <div className="prt-sb-status-row"><span>Helpline</span><a href="tel:+919546752915">+91 9546752915</a></div>
          </div>
          <div className="prt-sb-foot">
            <a className="prt-sb-foot-link" href="/"><span style={{ flex: 1 }}>Public Website</span><ArrowUpRight size={15} aria-hidden="true" /></a>
            <button type="button" className="prt-sb-foot-link signout" onClick={handleLogout}>
              <LogOut size={15} aria-hidden="true" /><span style={{ flex: 1 }}>Sign Out</span>
            </button>
          </div>
          </div>
        </aside>

        <div className="prt-main">
          <header className="prt-topbar">
            <div className="prt-topbar-left">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h1>Partner Overview</h1>
                </div>
                <p className="prt-topbar-sub">{partner.organizationName} · {partner.partnerCode} · {partner.district}, {partner.state}</p>
              </div>
            </div>
            <div className="prt-topbar-actions">
              <button type="button" onClick={load} className="prt-btn prt-btn-outline">
                <RefreshCw size={15} aria-hidden="true" /> Refresh
              </button>
            </div>
          </header>

          <div className="prt-content">
            {loadError && <div role="alert" className="prt-alert error">{loadError}</div>}
            {msg && (
              <div role="alert" className="prt-alert success">
                <Check size={16} aria-hidden="true" />{msg}
              </div>
            )}

            <section id="prt-overview" className="prt-anchor prt-kpis" aria-label="Referral key figures">
              {kpis.map((k) => {
                const Icon = k.icon;
                return (
                  <div key={k.label} className="prt-kpi">
                    <div className="prt-kpi-top">
                      <span className="prt-kpi-label">{k.label}</span>
                      <span className={`prt-ic ${k.cls}`} aria-hidden="true"><Icon size={19} /></span>
                    </div>
                    <div className={`prt-kpi-value${k.small ? ' sm' : ''}`}>{k.value}</div>
                    <div className="prt-kpi-sub">{k.sub}</div>
                  </div>
                );
              })}
            </section>

            <section id="prt-referrals" className="prt-anchor prt-card" aria-label="Your referral links">
              <h2>Your Referral Links</h2>
              <p className="prt-card-sub">Share a link — sign-ups and donations carrying your referral code are credited to your partner account.</p>
              <CopyRow label="Membership Referral Link" description="New members who register through this link are credited to your partner account." value={displayReferralLinks.membership} />
              <CopyRow label="Donation Referral Link" description="One-time donations made through this link are credited to your partner account." value={displayReferralLinks.donation} />
              <CopyRow label="Health Card Referral Link" description="Health card enquiries and enrolments through this link are credited to your partner account." value={displayReferralLinks.healthCard} />
              <p className="prt-note">
                Share these links — sign-ups and donations carrying <code>?ref={partner.partnerCode}</code> are credited to your partner account.
              </p>
            </section>

            <div className="prt-grid2">
              <section id="prt-activity" className="prt-anchor prt-card" aria-label="Recent referral activity">
                <h2>Recent Referral Activity</h2>
                <p className="prt-card-sub">Latest members and donations credited through your links.</p>
                <div className="prt-activity">
                  {recentActivity.length > 0 ? (
                    <div>
                      <h3>Latest Referrals</h3>
                      {recentActivity.map((r, i) => {
                        const credit = Number(r.creditAmount ?? r.amount ?? 0);
                        const dateText = String(r.date || r.createdAt || '').slice(0, 10);
                        const okStatus = ['approved', 'verified'].includes(String(r.status || '').toLowerCase());
                        return (
                          <div key={`${r.name || 'referral'}-${i}`} className="prt-activity-row">
                            <span className="prt-activity-main">
                              <strong style={{ color: '#0f172a' }}>{r.name || r.receiptNo || 'Referral'}</strong>{' '}
                              {r.type && <span className="prt-badge">{r.type}</span>}
                              <div className="prt-activity-sub">
                                {[dateText, r.receiptNo, [r.district, r.state].filter(Boolean).join(', ')].filter(Boolean).join(' • ')}
                              </div>
                            </span>
                            <span className="prt-activity-side">
                              {credit > 0 && <span className="amt">Rs. {credit.toLocaleString('en-IN')} credit</span>}
                              {r.status && <span className={`prt-status${okStatus ? ' ok' : ''}`}>{r.status}</span>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3>Members</h3>
                        {recentReferrals.members.length === 0 ? (
                          <div className="prt-empty">No referred members yet. Share your membership link to get started — new sign-ups will appear here with their approval status.</div>
                        ) : recentReferrals.members.map((m, i) => (
                          <div key={`${m.name || 'member'}-${i}`} className="prt-activity-row">
                            <span>{m.name}</span>
                            <span style={{ color: '#475569', fontSize: 12.5 }}>{m.district}, {m.state}</span>
                          </div>
                        ))}
                      </div>
                      <div>
                        <h3>Donations</h3>
                        {recentReferrals.donations.length === 0 ? (
                          <div className="prt-empty">No referred donations yet. Share your donation link to get started — credited donations will appear here.</div>
                        ) : recentReferrals.donations.map((d, i) => (
                          <div key={d.receiptNo || i} className="prt-activity-row">
                            <span>{d.receiptNo} • {d.status}</span>
                            <span className="amt">Rs. {Number(d.amount || 0).toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </section>

              <section id="prt-network" className="prt-anchor prt-card" aria-label="Network directory">
                <h2>Network Directory</h2>
                <p className="prt-card-sub">Partner organisations and healthcare providers in your network.</p>
                <h3 className="prt-subhead">Partner Network Directory</h3>
                <div className="prt-table-wrap">
                  <table className="prt-table">
                    <thead><tr><th>Organization</th><th>Category</th><th>Region</th></tr></thead>
                    <tbody>
                      {network.length === 0 ? (
                        <tr><td colSpan={3} className="prt-empty" style={{ padding: '16px' }}>No network partners listed yet.</td></tr>
                      ) : network.map((p) => (
                        <tr key={p.partnerCode}>
                          <td><strong>{p.organizationName}</strong></td>
                          <td>{p.category}</td>
                          <td>{p.district}, {p.state}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3 className="prt-subhead">Healthcare Partner Network</h3>
                {healthcareNetwork.length === 0 ? (
                  <p className="prt-empty">No healthcare partners listed yet.</p>
                ) : (
                  <div className="prt-net-list">
                    {healthcareNetwork.map((p, i) => (
                      <div key={`${p.name || 'provider'}-${i}`} className="prt-net-row">
                        <span>
                          <strong style={{ color: '#0f172a' }}>{p.name}</strong>
                          <div className="sub">{[p.category, [p.district, p.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</div>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
