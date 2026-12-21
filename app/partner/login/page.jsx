'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, LogIn } from 'lucide-react';

const LOGIN_CSS = `
.plogin-page{min-height:62vh;display:grid;place-items:center;padding:44px 16px;background:radial-gradient(720px 360px at 50% -8%,#d1fae5 0%,rgba(209,250,229,0) 60%),linear-gradient(180deg,#f1f7f4 0%,#e9f3ee 100%);font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;box-sizing:border-box}
.plogin-page *{box-sizing:border-box}
.plogin-card{width:min(440px,100%);background:#fff;border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 18px 40px -12px rgba(6,78,59,.2),0 4px 12px rgba(9,21,47,.06);padding:34px 30px 28px}
.plogin-brand{display:flex;align-items:center;gap:12px;margin-bottom:20px}
.plogin-logo{width:54px;height:54px;flex-shrink:0;padding:4px;border-radius:50%;background:#fff;border:1px solid #e2e8f0;box-shadow:0 2px 8px rgba(15,23,42,.12);overflow:hidden;display:grid;place-items:center}
.plogin-logo img{width:100%;height:100%;object-fit:contain;display:block}
.plogin-org{display:block;font-size:14px;font-weight:800;letter-spacing:.07em;color:#18223b;line-height:1.25}
.plogin-org-sub{display:block;font-size:9px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#64748b;margin-top:2px}
.plogin-title{margin:0 0 6px;font-size:22px;font-weight:700;letter-spacing:-.01em;color:#0f172a}
.plogin-subtitle{margin:0 0 22px;font-size:13px;line-height:1.5;color:#52627a}
.plogin-alert{margin-bottom:18px;padding:11px 14px;border-radius:9px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:13px;line-height:1.45}
.plogin-form{display:grid;gap:16px}
.plogin-field{display:grid;gap:6px}
.plogin-label{font-size:12px;font-weight:700;letter-spacing:.01em;color:#334155}
.plogin-input{width:100%;height:44px;padding:0 14px;border:1px solid #cbd5e1;border-radius:9px;background:#f8fafc;color:#0f172a;font-size:14px;transition:border-color .15s ease,background .15s ease,box-shadow .15s ease}
.plogin-input:hover:not(:disabled){background:#fff;border-color:#94a3b8}
.plogin-input:focus{outline:none;background:#fff;border-color:#059669;box-shadow:0 0 0 3px rgba(5,150,105,.18)}
.plogin-input:disabled{background:#f1f5f9;color:#94a3b8;cursor:not-allowed}
.plogin-submit{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;height:46px;margin-top:2px;border:0;border-radius:9px;background:#059669;color:#fff;font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 2px 8px rgba(5,150,105,.3);transition:background .15s ease,transform .05s ease}
.plogin-submit:hover:not(:disabled){background:#047857}
.plogin-submit:active:not(:disabled){transform:translateY(1px)}
.plogin-submit:focus-visible{outline:3px solid #6ee7b7;outline-offset:2px}
.plogin-submit:disabled{background:#94a3b8;box-shadow:none;cursor:not-allowed}
.plogin-spin{animation:plogin-spin .8s linear infinite}
@keyframes plogin-spin{to{transform:rotate(360deg)}}
.plogin-foot{margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;text-align:center;font-size:12px}
.plogin-back{color:#059669;font-weight:600;text-decoration:none}
.plogin-back:hover{text-decoration:underline}
.plogin-back:focus-visible{outline:2px solid #059669;outline-offset:2px;border-radius:4px}
@media(max-width:480px){.plogin-card{padding:28px 20px 24px}.plogin-input{font-size:16px}}
@media(prefers-reduced-motion:reduce){.plogin-submit,.plogin-input{transition:none}.plogin-spin{animation:none}}
`;

export default function PartnerLoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/partner/login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data?.error || 'Invalid credentials. Please check your Partner Email/Code and password.');
        setBusy(false);
        return;
      }
      // Hard navigation: guarantees the fresh session cookie is sent to the
      // portal on first load (no client-router cache race).
      window.location.assign('/partner/portal/');
    } catch {
      setError('Network error signing in. Please check your connection and retry.');
      setBusy(false);
    }
  };

  return (
    <div className="plogin-page">
      <style>{LOGIN_CSS}</style>
      <div className="plogin-card">
        <div className="plogin-brand">
          <span className="plogin-logo">
            <img src="/logo.png" alt="GSDD Foundation" width={46} height={46} />
          </span>
          <span>
            <span className="plogin-org">GSDD FOUNDATION</span>
            <span className="plogin-org-sub">Partner Network</span>
          </span>
        </div>
        <h1 className="plogin-title">Partner Sign In</h1>
        <p className="plogin-subtitle">
          Partner / Franchise / DSA / Affiliate sign-in with your Partner Email or Partner Code and the password issued by the Admin Panel.
        </p>
        {error && (
          <div role="alert" className="plogin-alert">
            {error}
          </div>
        )}
        <form method="post" onSubmit={handleSubmit} className="plogin-form" aria-busy={busy}>
          <div className="plogin-field">
            <label htmlFor="partner-identifier" className="plogin-label">Partner Email or Code</label>
            <input
              id="partner-identifier"
              name="identifier"
              type="text"
              required
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={busy}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@partner.org or GSDD-PRT-X008"
              className="plogin-input"
              aria-invalid={Boolean(error)}
            />
          </div>
          <div className="plogin-field">
            <label htmlFor="partner-password" className="plogin-label">Password</label>
            <input
              id="partner-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              disabled={busy}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="plogin-input"
              aria-invalid={Boolean(error)}
            />
          </div>
          <button type="submit" disabled={busy} className="plogin-submit">
            {busy ? <Loader2 size={16} className="plogin-spin" aria-hidden="true" /> : <LogIn size={16} aria-hidden="true" />}
            {busy ? 'Signing in…' : 'Sign In to Partner Portal'}
          </button>
        </form>
        <div className="plogin-foot">
          <Link href="/" className="plogin-back">&larr; Back to Main Website</Link>
        </div>
      </div>
    </div>
  );
}
