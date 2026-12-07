'use client';

import { useEffect, useState } from 'react';
import { Search, CheckCircle2, AlertCircle, Clock, Loader2 } from 'lucide-react';
import PageHero from '../../components/PageHero';

export default function VerifyInternshipCertificatePage() {
  const [certId, setCertId] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const runVerify = async (value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        `/api/public/internships/?verifyCert=${encodeURIComponent(trimmed)}`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ found: false });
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
    } catch {}
  }, []);

  const handleVerify = async (e) => {
    e.preventDefault();
    await runVerify(certId);
  };

  return (
    <>
      <PageHero
        eyebrow="Credential Check"
        title="Internship certificate verification."
        description="Verify the authenticity of internship completion certificates or check your application reference ID with Global Skills & Digital Development Foundation."
      />
      <section className="section-pad">
        <div className="container" style={{ maxWidth: 680 }}>
          <form onSubmit={handleVerify} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
            <input
              required
              aria-label="Internship certificate ID or reference ID"
              value={certId}
              onChange={(e) => setCertId(e.target.value)}
              placeholder="Enter Certificate ID or Reference ID (e.g. GSDD-INT-2026-001 or intapp-...)"
              style={{ flex: '1 1 260px', padding: '12px 14px', borderRadius: 10, border: '1px solid #cbd5e1' }}
            />
            <button type="submit" disabled={loading} className="button button-blue">
              {loading ? <Loader2 size={16} className="spin" /> : <Search size={16} />} Verify Certificate
            </button>
          </form>

          {result && result.found && result.certificate?.status === 'Approved' && (
            <div style={{ padding: 24, background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#065f46', fontWeight: 800, marginBottom: 12 }}>
                <CheckCircle2 size={20} /> Authentic Foundation Internship Certificate
              </div>
              <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
                <div><strong>Certificate ID:</strong> {result.certificate.certificateId}</div>
                {result.certificate.referenceId && (
                  <div><strong>Reference ID:</strong> {result.certificate.referenceId}</div>
                )}
                <div><strong>Intern Name:</strong> {result.certificate.internName}</div>
                <div><strong>Programme:</strong> {result.certificate.internshipTitle}</div>
                <div><strong>Qualification:</strong> {result.certificate.qualification || '—'}</div>
                <div><strong>Issue Date:</strong> {result.certificate.issuedAt}</div>
              </div>
            </div>
          )}

          {result && result.found && result.certificate?.status === 'Pending' && (
            <div style={{ padding: 24, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, color: '#92400e' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, marginBottom: 10 }}>
                <Clock size={20} /> Application Found — Certificate Pending Approval
              </div>
              <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
                <div><strong>Reference ID:</strong> {result.certificate.referenceId}</div>
                <div><strong>Applicant Name:</strong> {result.certificate.internName}</div>
                <div><strong>Programme:</strong> {result.certificate.internshipTitle}</div>
                <div><strong>Status:</strong> Pending admin review and certificate issuance</div>
              </div>
            </div>
          )}

          {result && (!result.found || !['Approved', 'Pending'].includes(result.certificate?.status)) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 18, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, color: '#991b1b' }}>
              <AlertCircle size={18} /> No matching internship certificate found for ID &quot;{certId}&quot;.
            </div>
          )}
        </div>
      </section>
    </>
  );
}
