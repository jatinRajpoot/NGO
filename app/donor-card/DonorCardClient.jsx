'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, Loader2, Printer, ShieldCheck } from 'lucide-react';
import QRCodeSvg from '../components/QRCodeSvg';

const NAVY = '#134E36';
const BLUE = '#135139';
const GOLD = '#2A8A58';
const MUTED = '#5A6960';
const BORDER = '#E2E6E1';

const inputStyle = { width: '100%', padding: '11px 12px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 14, background: '#FFFFFF' };
const labelStyle = { display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: NAVY };

function money(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function absoluteUrl(path) {
  const raw = String(path || '');
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  if (typeof window !== 'undefined' && raw.startsWith('/')) return `${window.location.origin}${raw}`;
  return raw;
}

function normalizeDonor(data) {
  if (!data) return null;
  const card = data.card || data.donor || {};
  return { ...data, ...card };
}

export default function DonorCardClient() {
  const [form, setForm] = useState({ emailOrMobile: '', receiptNo: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [donor, setDonor] = useState(null);

  const donations = useMemo(() => (Array.isArray(donor?.donations) ? donor.donations : []), [donor]);

  async function handleLookup(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setDonor(null);
    try {
      const payload = { emailOrMobile: form.emailOrMobile.trim() };
      if (form.receiptNo.trim()) payload.receiptNo = form.receiptNo.trim();
      const res = await fetch('/api/public/donor-card/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'We could not verify a donor card for those details. Please check your registered email / mobile and latest receipt number.');
        return;
      }
      setDonor(normalizeDonor(data));
    } catch {
      setError('Unable to reach the donor card service. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const verifyValue = donor ? absoluteUrl(donor.verifyUrl || donor.verificationUrl || '') : '';
  const maskedContact = donor?.maskedEmail || donor?.maskedMobile || donor?.maskedContact || '';
  const location = [donor?.city, donor?.state].filter(Boolean).join(', ');

  return (
    <div>
      <div className="card-surface" style={{ maxWidth: 820, margin: '0 auto 28px' }}>
        <div className="form-header">
          <p className="eyebrow"><span /> Donor Privilege Card</p>
          <h2>Look up your donor card.</h2>
          <p>Enter the email or mobile used for your donations. For security, email lookups must also include your latest receipt number; a full registered mobile number can be used on its own. Only verified donation records are summarised.</p>
        </div>
        <form onSubmit={handleLookup} style={{ display: 'grid', gap: 16 }}>
          <div className="form-grid" style={{ marginBottom: 0 }}>
            <label>
              Registered Email or Mobile *
              <input
                required
                style={inputStyle}
                value={form.emailOrMobile}
                onChange={(e) => setForm({ ...form, emailOrMobile: e.target.value })}
                placeholder=" donor@example.org or 98XXXXXXXX"
                autoComplete="off"
              />
            </label>
            <label>
              Latest Receipt No. <span style={{ fontWeight: 400, color: MUTED }}>(required with email)</span>
              <input
                style={inputStyle}
                value={form.receiptNo}
                onChange={(e) => setForm({ ...form, receiptNo: e.target.value })}
                placeholder="e.g. GSDD-REC-2026-4401"
                autoComplete="off"
              />
            </label>
          </div>
          {error && (
            <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 14, borderRadius: 10, background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }}>
              <AlertCircle size={18} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}
          <div>
            <button type="submit" className="button button-blue" disabled={busy}>
              {busy ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
              View My Donor Card
            </button>
          </div>
        </form>
      </div>

      {donor && (
        <div style={{ display: 'grid', gap: 20 }}>
          <article className="printable-frame" aria-label="GSDD Foundation donor privilege card" style={{ maxWidth: 680, margin: '0 auto', width: '100%', borderRadius: 16, overflow: 'hidden', border: `2px solid ${NAVY}`, background: '#FFFFFF', boxShadow: '0 12px 32px rgba(9,21,47,0.14)' }}>
            <div style={{ background: `linear-gradient(120deg, ${NAVY}, ${BLUE})`, color: '#FFFFFF', padding: '20px 22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: '0.16em', color: '#F4D99A' }}>GSDD FOUNDATION</p>
                  <h3 style={{ margin: '6px 0 2px', fontSize: 22, color: '#FFFFFF' }}>Donor Privilege Card</h3>
                  <p style={{ margin: 0, fontSize: 11, color: '#BFDBFE' }}>Thank you for standing with rural communities.</p>
                </div>
                <span style={{ padding: '7px 14px', borderRadius: 999, background: GOLD, color: NAVY, fontSize: 11, fontWeight: 900, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{donor.donorTier || donor.tier || 'Supporter'}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 18, padding: 22, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: '#92600A' }}>DONOR NAME</p>
                <h4 style={{ margin: '5px 0 12px', fontSize: 24, color: NAVY, overflowWrap: 'anywhere' }}>{donor.donorName}</h4>
                <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '12px 14px', margin: 0, fontSize: 12 }}>
                  <div><dt style={{ color: MUTED }}>Cumulative Contribution</dt><dd style={{ margin: '3px 0 0', fontSize: 17, fontWeight: 900, color: NAVY }}>{money(donor.totalDonated)}</dd></div>
                  <div><dt style={{ color: MUTED }}>Verified Donations</dt><dd style={{ margin: '3px 0 0', fontSize: 17, fontWeight: 900, color: NAVY }}>{Number(donor.donationCount || 0)}</dd></div>
                  <div><dt style={{ color: MUTED }}>Donor Tier</dt><dd style={{ margin: '3px 0 0', fontWeight: 800, color: BLUE }}>{donor.donorTier || 'Supporter'}{donor.legacyTier ? <span style={{ display: 'block', fontSize: 11, fontWeight: 600, color: MUTED }}>{donor.legacyTier}</span> : null}</dd></div>
                  <div><dt style={{ color: MUTED }}>Latest Receipt</dt><dd style={{ margin: '3px 0 0', fontWeight: 800, color: NAVY, overflowWrap: 'anywhere' }}>{donor.latestReceiptNo || '—'}</dd></div>
                  {maskedContact && <div><dt style={{ color: MUTED }}>Registered Contact</dt><dd style={{ margin: '3px 0 0', fontWeight: 700, color: NAVY }}>{maskedContact}</dd></div>}
                  {location && <div><dt style={{ color: MUTED }}>Location</dt><dd style={{ margin: '3px 0 0', fontWeight: 700, color: NAVY }}>{location}</dd></div>}
                  {donor.latestDonationDate && <div><dt style={{ color: MUTED }}>Latest Donation</dt><dd style={{ margin: '3px 0 0', fontWeight: 700, color: NAVY }}>{donor.latestDonationDate}</dd></div>}
                  {donor.donorId && <div><dt style={{ color: MUTED }}>Donor ID</dt><dd style={{ margin: '3px 0 0', fontWeight: 700, color: NAVY }}>{donor.donorId}</dd></div>}
                </dl>
              </div>
              {verifyValue && (
                <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
                  <QRCodeSvg value={verifyValue} size={124} label="Scan to verify" />
                </div>
              )}
            </div>
            <div style={{ padding: '12px 22px', borderTop: `1px solid ${BORDER}`, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: 11, color: MUTED }}>
              <span>With gratitude — GSDD Foundation, Araria (Bihar)</span>
              <span>{donor.latestReceiptNo ? `Ref ${donor.latestReceiptNo}` : 'Verified donor record'}</span>
            </div>
          </article>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
            <button type="button" className="button button-blue" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print / Save PDF</button>
            <Link href="/donation-history/" className="button button-outline">Donor Receipts &amp; Donation History <ArrowRight size={15} aria-hidden="true" /></Link>
            <Link href="/donate/" className="button button-donate">Donate Now <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>

          {donations.length > 0 && (
            <div className="card-surface" style={{ maxWidth: 820, margin: '0 auto', width: '100%' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 17, color: NAVY }}>Recent verified contributions</h3>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 520 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: MUTED, borderBottom: `1px solid ${BORDER}` }}>
                      <th style={{ padding: '8px 10px' }}>Date</th><th style={{ padding: '8px 10px' }}>Receipt No</th><th style={{ padding: '8px 10px' }}>Purpose</th><th style={{ padding: '8px 10px', textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donations.slice(0, 5).map((row, index) => (
                      <tr key={`${row.receiptNo || 'donation'}-${index}`} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '9px 10px', color: MUTED }}>{row.date || '—'}</td>
                        <td style={{ padding: '9px 10px', fontWeight: 700, color: NAVY }}>{row.receiptNo || '—'}</td>
                        <td style={{ padding: '9px 10px', color: '#334155' }}>{row.purpose || 'General Fund'}</td>
                        <td style={{ padding: '9px 10px', textAlign: 'right', fontWeight: 800, color: NAVY }}>{money(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ margin: '12px 0 0', fontSize: 12, color: MUTED }}>Full receipt downloads are available in <Link href="/donation-history/" style={{ color: BLUE, fontWeight: 700 }}>Donation History</Link>.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
