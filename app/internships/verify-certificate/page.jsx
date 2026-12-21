'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, CheckCircle2, AlertCircle, Clock, Loader2, ShieldCheck, Zap, Award, Printer, ArrowLeft } from 'lucide-react';
import PageHero from '../../components/PageHero';
import QRCodeSvg from '../../components/QRCodeSvg';

export default function VerifyInternshipCertificatePage() {
  const [certId, setCertId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef(null);

  const runVerify = async (value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setResult(null);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/public/internships/?verifyCert=${encodeURIComponent(trimmed)}`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => null);
      if (res.status === 404) {
        setResult({ found: false });
        return;
      }
      if (!res.ok || res.status >= 500 || res.status === 429 || !data) {
        setErrorMsg('Verification service is temporarily unavailable. Please try again in a moment.');
        setResult(null);
        return;
      }
      setResult(data);
    } catch {
      setErrorMsg('Unable to reach the verification service. Please check your connection and try again.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const initial = (params.get('verifyCert') || params.get('id') || params.get('code') || '').trim();
      if (initial) {
        setCertId(initial);
        runVerify(initial);
      }
    } catch {
      // No certificate id in the URL; wait for the visitor to enter one.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVerify = async (e) => {
    e.preventDefault();
    await runVerify(certId);
  };

  const handleClear = () => {
    setCertId('');
    setResult(null);
    setErrorMsg('');
    inputRef.current?.focus?.();
  };

  const isApproved = Boolean(result && result.found && result.certificate?.status === 'Approved');
  const isPending = Boolean(result && result.found && result.certificate?.status === 'Pending');
  const isNotFound = Boolean(result && !errorMsg && (!result.found || !['Approved', 'Pending'].includes(result.certificate?.status)));

  return (
    <>
      <PageHero
        eyebrow="Credential Check"
        title="Internship certificate verification."
        description="Verify the authenticity of internship completion certificates or check your application reference ID with Global Skills & Digital Development Foundation."
      />
      <section className="section-pad">
        <div className="container" style={{ maxWidth: 680 }}>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, boxShadow: '0 10px 30px rgba(15,23,42,0.08)', padding: '28px clamp(16px, 4vw, 32px)', marginBottom: 22 }}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%)', color: '#FCD34D', display: 'grid', placeItems: 'center', margin: '0 auto 10px', border: '3px double #FCD34D' }}>
                <ShieldCheck size={30} />
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#0F2044' }}>GSDD Foundation</div>
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>Global Skills &amp; Digital Development Foundation</div>
              <h2 style={{ margin: '10px 0 0', fontSize: 20, color: '#0F172A' }}>Verify Internship Certificate</h2>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748B' }}>Enter your Internship / Certificate ID or Application ID to confirm authenticity.</p>
            </div>

            {errorMsg && (
              <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 13px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, color: '#92400e', fontSize: 13, marginBottom: 14 }}>
                <AlertCircle size={17} aria-hidden="true" /> {errorMsg}
              </div>
            )}

            {isNotFound && (
              <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '11px 13px', background: '#fdf2f8', border: '1px solid #fbcfe8', borderRadius: 10, color: '#9d174d', fontSize: 13, marginBottom: 14 }}>
                <AlertCircle size={17} aria-hidden="true" /> No verified certificate found with ID: {certId}
              </div>
            )}

            <form onSubmit={handleVerify}>
              <label htmlFor="verify-cert-id" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#0F172A', marginBottom: 6 }}>Internship / Certificate ID</label>
              <input
                id="verify-cert-id"
                ref={inputRef}
                required
                aria-label="Internship certificate ID or reference ID"
                value={certId}
                onChange={(e) => setCertId(e.target.value)}
                placeholder="Enter Internship ID (e.g. INT-2026-0001)"
                style={{ width: '100%', boxSizing: 'border-box', padding: '12px 14px', borderRadius: 10, border: '1px solid #cbd5e1', marginBottom: 8 }}
              />
              <p style={{ margin: '0 0 14px', fontSize: 12, color: '#64748B' }}>You can also enter your Application ID (intapp-…) or Certificate ID (GSDD-INT-…).</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" disabled={loading} className="button button-blue" style={{ flex: '1 1 160px' }}>
                  {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />} Verify Now
                </button>
                <button type="button" onClick={handleClear} className="button button-outline" style={{ flex: '1 1 120px' }}>
                  Clear
                </button>
              </div>
            </form>

            {isApproved && (
              <div style={{ marginTop: 22, padding: 20, background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#065f46', fontWeight: 800, marginBottom: 12 }}>
                  <CheckCircle2 size={20} aria-hidden="true" /> Authentic Foundation Internship Certificate
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'space-between' }}>
                  <div style={{ flex: '1 1 260px', display: 'grid', gap: 6, fontSize: 14 }}>
                    <div><strong>Certificate ID:</strong> {result.certificate.certificateId}</div>
                    {result.certificate.referenceId && (
                      <div><strong>Reference ID:</strong> {result.certificate.referenceId}</div>
                    )}
                    <div><strong>Intern Name:</strong> {result.certificate.internName}</div>
                    <div><strong>Programme:</strong> {result.certificate.internshipTitle}</div>
                    <div><strong>Qualification:</strong> {result.certificate.qualification || '—'}</div>
                    <div><strong>Issue Date:</strong> {result.certificate.issuedAt}</div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <QRCodeSvg value={result.certificate.certificateId || result.certificate.referenceId || ''} size={120} label="Scan QR for Verification" />
                  </div>
                </div>
                <button type="button" className="button button-outline" onClick={() => window.print()} style={{ marginTop: 14 }}>
                  <Printer size={15} aria-hidden="true" /> Print / Save Summary
                </button>
              </div>
            )}

            {isPending && (
              <div style={{ marginTop: 22, padding: 20, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, color: '#92400e' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, marginBottom: 10 }}>
                  <Clock size={20} aria-hidden="true" /> Application Found — Certificate Pending Approval
                </div>
                <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
                  <div><strong>Reference ID:</strong> {result.certificate.referenceId}</div>
                  <div><strong>Applicant Name:</strong> {result.certificate.internName}</div>
                  <div><strong>Programme:</strong> {result.certificate.internshipTitle}</div>
                  <div><strong>Status:</strong> Pending admin review and certificate issuance</div>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
              <ShieldCheck size={20} color="#1E3A8A" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div><strong style={{ fontSize: 13 }}>Secure Verification</strong><div style={{ fontSize: 12, color: '#64748B' }}>Checked directly against official foundation records.</div></div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
              <Zap size={20} color="#D97706" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div><strong style={{ fontSize: 13 }}>Instant Results</strong><div style={{ fontSize: 12, color: '#64748B' }}>Get a verified result in seconds.</div></div>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
              <Award size={20} color="#15803D" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <div><strong style={{ fontSize: 13 }}>Official Records</strong><div style={{ fontSize: 12, color: '#64748B' }}>Only approved foundation certificates are shown as verified.</div></div>
            </div>
          </div>

          <p style={{ textAlign: 'center', margin: 0 }}>
            <Link href="/internships/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, color: '#0F2044' }}>
              <ArrowLeft size={15} aria-hidden="true" /> Back to Internships
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
