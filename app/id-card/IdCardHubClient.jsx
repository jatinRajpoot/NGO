'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Download, FileText, Loader2, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import QRCodeSvg from '../components/QRCodeSvg';
import { organization } from '../data/site-data';

const TABS = [
  { id: 'download', label: 'Download ID Card', shortLabel: 'Download' },
  { id: 'renew', label: 'Renew ID Card', shortLabel: 'Renew' },
  { id: 'apply', label: 'Apply Card', shortLabel: 'Apply' },
];

const NAVY = '#134E36';
const BLUE = '#135139';
const GOLD = '#2A8A58';
const MUTED = '#5A6960';
const BORDER = '#E2E6E1';

function money(value) {
  const amount = Number(value || 0);
  return `₹${amount.toLocaleString('en-IN')}`;
}

function initials(name) {
  return String(name || 'M')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'M';
}

function absoluteUrl(path) {
  const raw = String(path || '');
  if (!raw) return '';
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;
  if (typeof window !== 'undefined' && raw.startsWith('/')) return `${window.location.origin}${raw}`;
  return raw;
}

function normalizeCard(data) {
  if (!data) return null;
  const card = data.card || data.member || {};
  return { ...data, ...card };
}

const inputStyle = { width: '100%', padding: '11px 12px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 14, background: '#FFFFFF' };
const labelStyle = { display: 'grid', gap: 6, fontSize: 12, fontWeight: 700, color: NAVY };

function ErrorBox({ message }) {
  if (!message) return null;
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: 14, borderRadius: 10, background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }}>
      <AlertCircle size={18} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} />
      <span>{message}</span>
    </div>
  );
}

function MemberIdCard({ member }) {
  const verifyValue = absoluteUrl(member.verifyUrl || member.verificationUrl || `/verify/?id=${encodeURIComponent(member.membershipId || '')}`);
  const location = [member.district, member.state].filter(Boolean).join(', ') || 'India';
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <article className="printable-frame" aria-label="Professional member ID card front" style={{ maxWidth: 620, margin: '0 auto', width: '100%', border: `2px solid ${NAVY}`, borderRadius: 14, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 10px 30px rgba(9,21,47,0.12)' }}>
        <div style={{ background: `linear-gradient(120deg, ${NAVY}, ${BLUE})`, color: '#FFFFFF', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', color: '#F4D99A' }}>GSDD FOUNDATION</p>
            <h3 style={{ margin: '4px 0 0', fontSize: 19, color: '#FFFFFF' }}>Member Identity Card</h3>
            <p style={{ margin: '3px 0 0', fontSize: 10, color: '#BFDBFE' }}>Global Skills &amp; Digital Development Foundation</p>
          </div>
          <span style={{ padding: '6px 12px', borderRadius: 999, background: GOLD, color: NAVY, fontSize: 10, fontWeight: 900, letterSpacing: '0.08em' }}>OFFICIAL ID</span>
        </div>
        <div style={{ display: 'flex', gap: 18, padding: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
            {member.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- member photo comes from the internal photo API
              <img src={member.photo} alt={`Photograph of ${member.name || 'member'}`} style={{ width: 104, height: 128, objectFit: 'cover', borderRadius: 10, border: `1px solid ${BORDER}` }} />
            ) : (
              <div aria-hidden="true" style={{ width: 104, height: 128, display: 'grid', placeItems: 'center', borderRadius: 10, background: '#EFF6FF', border: `1px solid ${BORDER}`, fontSize: 30, fontWeight: 800, color: BLUE }}>{initials(member.name)}</div>
            )}
            <p style={{ margin: '8px 0 0', fontSize: 10, color: MUTED }}>{member.bloodGroup ? `Blood ${member.bloodGroup}` : 'GSDD Member'}</p>
          </div>
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: '#92600A' }}>MEMBER NAME</p>
            <h4 style={{ margin: '4px 0 10px', fontSize: 22, color: NAVY, overflowWrap: 'anywhere' }}>{member.name}</h4>
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '10px 14px', margin: 0, fontSize: 12 }}>
              <div><dt style={{ color: MUTED }}>Membership ID</dt><dd style={{ margin: '2px 0 0', fontWeight: 800, color: NAVY, overflowWrap: 'anywhere' }}>{member.membershipId}</dd></div>
              <div><dt style={{ color: MUTED }}>Designation</dt><dd style={{ margin: '2px 0 0', fontWeight: 700, color: NAVY }}>{member.designation}</dd></div>
              <div><dt style={{ color: MUTED }}>Valid From</dt><dd style={{ margin: '2px 0 0', fontWeight: 700, color: NAVY }}>{member.validFrom || '—'}</dd></div>
              <div><dt style={{ color: MUTED }}>Valid Until</dt><dd style={{ margin: '2px 0 0', fontWeight: 700, color: NAVY }}>{member.validUntil || '—'}</dd></div>
              <div><dt style={{ color: MUTED }}>District / State</dt><dd style={{ margin: '2px 0 0', fontWeight: 700, color: NAVY }}>{location}</dd></div>
              <div><dt style={{ color: MUTED }}>Status</dt><dd style={{ margin: '2px 0 0', fontWeight: 700, color: '#15803D' }}>Verified Registry</dd></div>
            </dl>
          </div>
          <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
            <QRCodeSvg value={verifyValue} size={112} label="Scan to verify" />
          </div>
        </div>
        <div style={{ padding: '10px 20px', borderTop: `1px solid ${BORDER}`, display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: 10, color: MUTED }}>
          <span>CIN {organization.cin}</span><span>{organization.email}</span><span>{organization.phone}</span>
        </div>
      </article>

      <article aria-label="Professional member ID card back" style={{ maxWidth: 620, margin: '0 auto', width: '100%', border: `1px solid ${BORDER}`, borderRadius: 14, padding: 20, background: '#FFFBEB' }}>
        <h4 style={{ margin: '0 0 8px', fontSize: 15, color: NAVY }}>ID Card — Back</h4>
        <p style={{ margin: '0 0 10px', fontSize: 12, lineHeight: 1.7, color: '#334155' }}>
          This card identifies <strong>{member.name}</strong> ({member.membershipId}) as a <strong>{member.designation}</strong> of Global Skills &amp; Digital Development Foundation. Please verify the membership ID by scanning the QR code or visiting the foundation verification page before relying on this document.
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ fontSize: 11, color: MUTED, display: 'grid', gap: 3 }}>
            <span>Issued: {member.validFrom || '—'} · Valid until: {member.validUntil || '—'}</span>
            <span>District / State: {location}</span>
            <span>Helpline: {organization.phone} · {organization.email}</span>
            <span style={{ fontFamily: 'monospace', letterSpacing: '0.12em', color: NAVY }}>{member.membershipId}</span>
          </div>
          <QRCodeSvg value={verifyValue} size={84} label={null} />
        </div>
      </article>
    </div>
  );
}

function AppointmentLetter({ member }) {
  const letter = member.appointmentLetter || member;
  const verifyValue = absoluteUrl(letter.verifyUrl || letter.verificationUrl || member.verifyUrl || `/verify/?id=${encodeURIComponent(member.membershipId || '')}`);
  const issuedDate = letter.issuedDate || member.validFrom || '';
  const location = [member.district, member.state].filter(Boolean).join(', ') || 'India';
  return (
    <article className="printable-frame" aria-label="Official appointment letter" style={{ maxWidth: 760, margin: '0 auto', width: '100%', background: '#FFFFFF', border: '4px double #84641D', padding: 'clamp(18px, 4vw, 38px)', boxShadow: '0 8px 24px rgba(0,0,0,0.06)' }}>
      <div style={{ textAlign: 'center', borderBottom: '1px solid #E8E4DB', paddingBottom: 16, marginBottom: 18 }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 900, letterSpacing: '0.18em', color: '#84641D' }}>GSDD FOUNDATION</p>
        <h3 style={{ margin: '6px 0 4px', fontSize: 'clamp(20px, 3vw, 28px)', color: NAVY }}>{organization.legalName}</h3>
        <p style={{ margin: 0, fontSize: 11, color: MUTED }}>CIN {organization.cin} · Darpan ID {organization.darpan} · {organization.address}</p>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', fontSize: 12, color: MUTED, marginBottom: 16 }}>
        <span>Ref. No: <strong style={{ color: NAVY }}>{letter.referenceNo || member.membershipId}</strong></span>
        <span>Date: <strong style={{ color: NAVY }}>{issuedDate || '—'}</strong></span>
      </div>
      <h4 style={{ margin: '0 0 14px', fontSize: 20, color: NAVY, textAlign: 'center' }}>Official Appointment Letter</h4>
      <p style={{ fontSize: 13, lineHeight: 1.8, color: '#1E293B' }}>To,</p>
      <p style={{ fontSize: 15, lineHeight: 1.7, color: NAVY, margin: '0 0 4px' }}><strong>{member.name}</strong></p>
      <p style={{ fontSize: 12, color: MUTED, margin: '0 0 16px' }}>Membership ID: {member.membershipId} · {location}</p>
      <p style={{ fontSize: 13, lineHeight: 1.85, color: '#1E293B' }}>
        Global Skills &amp; Digital Development Foundation is pleased to record the appointment of <strong>{member.name}</strong> as <strong>{member.designation}</strong>, valid from <strong>{member.validFrom || issuedDate || '—'}</strong> until <strong>{member.validUntil || '—'}</strong>. This appointment is subject to the foundation&apos;s code of conduct, programme guidelines, and verification of the membership record reflected in the QR code below.
      </p>
      <p style={{ fontSize: 13, lineHeight: 1.85, color: '#1E293B' }}>
        The member is requested to carry the official ID card in foundation activities, represent the foundation responsibly in the assigned district / state ({location}), and renew the credential before its validity expires. Any person verifying this letter may scan the QR code or use reference <strong>{member.membershipId}</strong> on the foundation verification page.
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, flexWrap: 'wrap', marginTop: 28 }}>
        <div>
          <p style={{ fontSize: 12, color: MUTED, margin: '0 0 28px' }}>For Global Skills &amp; Digital Development Foundation</p>
          <p style={{ margin: 0, borderTop: '1px solid #475569', paddingTop: 6, fontSize: 13, fontWeight: 700, color: NAVY }}>Authorized Signatory</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: MUTED }}>President, GSDD Foundation</p>
        </div>
        <QRCodeSvg value={verifyValue} size={120} label="Scan to verify letter" />
      </div>
      <p style={{ margin: '18px 0 0', fontSize: 10, color: '#94A3B8', textAlign: 'center' }}>Verify at /verify/ with reference {member.membershipId} · {organization.email} · {organization.phone}</p>
    </article>
  );
}

export default function IdCardHubClient({ initialTab = 'download' }) {
  const startingTab = TABS.some((tab) => tab.id === initialTab) ? initialTab : 'download';
  const [tab, setTab] = useState(startingTab);
  const [viewMode, setViewMode] = useState('card');

  const [downloadForm, setDownloadForm] = useState({ membershipId: '', method: 'mobile', mobile: '', dob: '' });
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [cardData, setCardData] = useState(null);

  const [renewForm, setRenewForm] = useState({ membershipId: '', mobile: '' });
  const [renewVerifyBusy, setRenewVerifyBusy] = useState(false);
  const [renewError, setRenewError] = useState('');
  const [verifiedMember, setVerifiedMember] = useState(null);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [utrNumber, setUtrNumber] = useState('');
  const [renewBusy, setRenewBusy] = useState(false);
  const [renewalResult, setRenewalResult] = useState(null);

  const renewalFee = useMemo(() => Number(verifiedMember?.renewalFee ?? verifiedMember?.fee ?? 200), [verifiedMember]);
  const upiValue = useMemo(() => {
    const params = new URLSearchParams({
      pa: 'foundationgsdd@okaxis',
      pn: 'GSDD FOUNDATION',
      am: String(Math.max(0, renewalFee)),
      cu: 'INR',
      tn: `ID Card Renewal ${verifiedMember?.membershipId || renewForm.membershipId || ''}`.trim(),
    });
    return `upi://pay?${params.toString()}`;
  }, [renewalFee, verifiedMember, renewForm.membershipId]);

  async function postIdCard(payload) {
    const res = await fetch('/api/public/id-card/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    return { res, data };
  }

  async function handleDownload(e) {
    e.preventDefault();
    setDownloadBusy(true);
    setDownloadError('');
    setCardData(null);
    try {
      const payload = {
        action: 'lookup',
        membershipId: downloadForm.membershipId.trim(),
        ...(downloadForm.method === 'dob' ? { dob: downloadForm.dob } : { mobile: downloadForm.mobile.trim() }),
      };
      const { res, data } = await postIdCard(payload);
      if (!res.ok || !data?.ok) {
        setDownloadError(data?.error || 'We could not verify those details. Please check your Membership ID and registered mobile / date of birth.');
        return;
      }
      setCardData(normalizeCard(data));
      setViewMode('card');
    } catch {
      setDownloadError('Unable to reach the ID card service. Please check your connection and try again.');
    } finally {
      setDownloadBusy(false);
    }
  }

  async function handleRenewVerify(e) {
    e.preventDefault();
    setRenewVerifyBusy(true);
    setRenewError('');
    setRenewalResult(null);
    try {
      const { res, data } = await postIdCard({
        action: 'lookup',
        membershipId: renewForm.membershipId.trim(),
        mobile: renewForm.mobile.trim(),
      });
      if (!res.ok || !data?.ok) {
        setVerifiedMember(null);
        setRenewError(data?.error || 'We could not verify those details for renewal. Please enter the full registered mobile number.');
        return;
      }
      setVerifiedMember(normalizeCard(data));
    } catch {
      setRenewError('Unable to reach the renewal service. Please check your connection and try again.');
    } finally {
      setRenewVerifyBusy(false);
    }
  }

  async function handleRenewSubmit(e) {
    e.preventDefault();
    setRenewBusy(true);
    setRenewError('');
    try {
      const { res, data } = await postIdCard({
        action: 'renew',
        membershipId: (verifiedMember?.membershipId || renewForm.membershipId).trim(),
        mobile: renewForm.mobile.trim(),
        paymentMode,
        utrNumber: utrNumber.trim(),
      });
      if (!res.ok || !data?.ok) {
        setRenewError(data?.error || 'Renewal could not be submitted. Please check your UTR / transaction reference and try again.');
        return;
      }
      setRenewalResult(data);
    } catch {
      setRenewError('Unable to reach the renewal service. Please check your connection and try again.');
    } finally {
      setRenewBusy(false);
    }
  }

  const receipt = renewalResult?.renewalReceipt || renewalResult?.renewal || renewalResult;

  return (
    <div>
      <div className="membership-view-tabs id-card-view-tabs" role="tablist" aria-label="ID card options" style={{ marginBottom: 28 }}>
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-label={item.label}
            className={`tab-btn${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.id === 'download' ? <Download size={15} aria-hidden="true" /> : item.id === 'renew' ? <RefreshCw size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}
            {item.shortLabel}
          </button>
        ))}
      </div>

      {tab === 'download' && (
        <section aria-labelledby="download-id-card-title">
          <div className="card-surface" style={{ maxWidth: 860, margin: '0 auto 28px' }}>
            <div className="form-header">
              <p className="eyebrow"><span /> Download ID Card</p>
              <h2 id="download-id-card-title">Verify, then print your card or letter.</h2>
              <p>For your security, download requires your Membership ID plus your registered mobile number or date of birth. We never list member details publicly from this page.</p>
            </div>
            <form onSubmit={handleDownload} style={{ display: 'grid', gap: 16 }}>
              <div className="form-grid" style={{ marginBottom: 0 }}>
                <label>
                  Membership ID *
                  <input required value={downloadForm.membershipId} onChange={(e) => setDownloadForm({ ...downloadForm, membershipId: e.target.value })} placeholder="e.g. NGO-2026-0032 or GSDD-M-2026-001" autoComplete="off" />
                </label>
                <label>
                  Verify using *
                  <select value={downloadForm.method} onChange={(e) => setDownloadForm({ ...downloadForm, method: e.target.value })}>
                    <option value="mobile">Registered Mobile Number</option>
                    <option value="dob">Date of Birth</option>
                  </select>
                </label>
                {downloadForm.method === 'mobile' ? (
                  <label>
                    Registered Mobile *
                    <input required type="tel" inputMode="tel" value={downloadForm.mobile} onChange={(e) => setDownloadForm({ ...downloadForm, mobile: e.target.value })} placeholder="Full 10-digit mobile, or last 4 digits" autoComplete="tel" />
                  </label>
                ) : (
                  <label>
                    Date of Birth *
                    <input required type="date" value={downloadForm.dob} onChange={(e) => setDownloadForm({ ...downloadForm, dob: e.target.value })} />
                  </label>
                )}
              </div>
              <p style={{ margin: 0, fontSize: 12, color: MUTED }}>Use the mobile number registered with the foundation. If your record has no date of birth on file, choose the mobile option.</p>
              <ErrorBox message={downloadError} />
              <div>
                <button type="submit" className="button button-blue" disabled={downloadBusy}>
                  {downloadBusy ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
                  Verify &amp; Show My {viewMode === 'letter' ? 'Appointment Letter' : 'ID Card'}
                </button>
              </div>
            </form>
          </div>

          {cardData && (
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 18 }} role="tablist" aria-label="Document preview">
                <button type="button" role="tab" aria-selected={viewMode === 'card'} onClick={() => setViewMode('card')} className="button button-blue" style={{ opacity: viewMode === 'card' ? 1 : 0.55 }}>Professional ID Card</button>
                <button type="button" role="tab" aria-selected={viewMode === 'letter'} onClick={() => setViewMode('letter')} className="button button-outline" style={{ opacity: viewMode === 'letter' ? 0.75 : 1 }}>Appointment Letter</button>
                <button type="button" className="button button-gold" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print / Save PDF</button>
              </div>
              <p style={{ textAlign: 'center', fontSize: 12, color: MUTED, margin: '0 0 16px' }}>
                {viewMode === 'card' ? 'Front and back of your professional ID card with QR verification.' : 'Official appointment letter with QR verification.'} Renewal fee for this designation: <strong style={{ color: NAVY }}>{money(cardData.renewalFee ?? cardData.fee ?? 200)}</strong> — use the Renew tab when due.
              </p>
              {viewMode === 'card' ? <MemberIdCard member={cardData} /> : <AppointmentLetter member={cardData} />}
            </div>
          )}
        </section>
      )}

      {tab === 'renew' && (
        <section aria-labelledby="renew-id-card-title">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 24, alignItems: 'start' }}>
            <div className="card-surface">
              <div className="form-header">
                <p className="eyebrow"><span /> Renew ID Card</p>
                <h2 id="renew-id-card-title">Verify your membership.</h2>
                <p>Enter your Membership ID and full registered mobile number. Your designation renewal fee and payment QR will appear after verification.</p>
              </div>
              <form onSubmit={handleRenewVerify} style={{ display: 'grid', gap: 14 }}>
                <label style={labelStyle}>
                  Membership ID *
                  <input required style={inputStyle} value={renewForm.membershipId} onChange={(e) => setRenewForm({ ...renewForm, membershipId: e.target.value })} placeholder="e.g. NGO-2026-0032" autoComplete="off" />
                </label>
                <label style={labelStyle}>
                  Registered Mobile (full 10-digit) *
                  <input required type="tel" inputMode="tel" style={inputStyle} value={renewForm.mobile} onChange={(e) => setRenewForm({ ...renewForm, mobile: e.target.value })} placeholder="Registered mobile number" autoComplete="tel" />
                </label>
                <ErrorBox message={renewError} />
                <button type="submit" className="button button-blue" disabled={renewVerifyBusy} style={{ justifyContent: 'center' }}>
                  {renewVerifyBusy ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />}
                  Verify for Renewal
                </button>
              </form>
            </div>

            <div className="card-surface">
              <div className="form-header">
                <p className="eyebrow"><span /> Payment &amp; Confirmation</p>
                <h2>Pay the renewal fee, then submit UTR.</h2>
                <p>Scan the UPI QR for the exact fee shown, or pay via bank / UPI and enter the transaction reference below. Renewals are confirmed instantly on screen and verified by the office.</p>
              </div>
              {verifiedMember ? (
                <form onSubmit={handleRenewSubmit} style={{ display: 'grid', gap: 14 }}>
                  <div style={{ padding: 14, borderRadius: 10, background: '#F0FDF4', border: '1px solid #BBF7D0', fontSize: 13, color: '#14532D', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <CheckCircle2 size={18} aria-hidden="true" style={{ flex: '0 0 auto', marginTop: 1 }} />
                    <span><strong>Verified:</strong> {verifiedMember.name} · {verifiedMember.designation} · {verifiedMember.membershipId} (valid until {verifiedMember.validUntil || '—'})</span>
                  </div>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ textAlign: 'center' }}>
                      <QRCodeSvg value={upiValue} size={132} label={`Pay ${money(renewalFee)} via UPI`} />
                      <p style={{ margin: '6px 0 0', fontSize: 11, color: MUTED }}>UPI ID: foundationgsdd@okaxis</p>
                    </div>
                    <div style={{ flex: '1 1 200px', display: 'grid', gap: 8, fontSize: 13 }}>
                      <p style={{ margin: 0 }}><span style={{ color: MUTED }}>Designation renewal fee:</span> <strong style={{ color: NAVY, fontSize: 18 }}>{money(renewalFee)}</strong></p>
                      <p style={{ margin: 0, color: MUTED }}>Amount is pre-filled in the UPI QR. Keep your UPI / bank UTR reference after payment.</p>
                      {renewalFee === 0 && <p style={{ margin: 0, color: MUTED }}>Lifetime credentials have no renewal fee — submit the form to record confirmation.</p>}
                    </div>
                  </div>
                  <label style={labelStyle}>
                    Payment Mode *
                    <select required style={inputStyle} value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                      <option value="UPI">UPI</option>
                      <option value="NEFT">NEFT / Bank Transfer</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash">Cash (office receipt)</option>
                      <option value="Card">Card</option>
                    </select>
                  </label>
                  <label style={labelStyle}>
                    UTR / Transaction Reference *
                    <input required style={inputStyle} value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} placeholder="e.g. UPI123456789012" autoComplete="off" />
                  </label>
                  <button type="submit" className="button button-blue" disabled={renewBusy} style={{ justifyContent: 'center' }}>
                    {renewBusy ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <RefreshCw size={16} aria-hidden="true" />}
                    Confirm Renewal
                  </button>
                </form>
              ) : (
                <div style={{ padding: 18, borderRadius: 10, background: '#F8FAFC', border: `1px dashed ${BORDER}`, color: MUTED, fontSize: 13 }}>
                  Verify your Membership ID and registered mobile on the left to display your renewal fee and payment QR here.
                </div>
              )}
            </div>
          </div>

          {renewalResult && receipt && (
            <article className="printable-frame" aria-label="Renewal receipt" style={{ maxWidth: 720, margin: '28px auto 0', background: '#FFFFFF', border: `2px solid ${NAVY}`, borderRadius: 12, padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', borderBottom: `2px solid ${NAVY}`, paddingBottom: 12, marginBottom: 14 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: '0.14em', color: '#92600A' }}>GSDD FOUNDATION</p>
                  <h3 style={{ margin: '4px 0 0', fontSize: 20, color: NAVY }}>ID Card Renewal Receipt</h3>
                </div>
                <span style={{ padding: '5px 10px', borderRadius: 999, background: '#DCFCE7', color: '#166534', fontSize: 11, fontWeight: 800 }}>{receipt.status || 'Pending Verification'}</span>
              </div>
              <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                {[
                  ['Renewal Receipt Ref', receipt.receiptRef || receipt.renewalReceiptRef || receipt.id || '—'],
                  ['Member', `${receipt.name || verifiedMember?.name || ''} (${receipt.membershipId || verifiedMember?.membershipId || ''})`],
                  ['Designation', receipt.designation || verifiedMember?.designation || '—'],
                  ['Renewal Fee', money(receipt.fee ?? receipt.amount ?? renewalFee)],
                  ['Payment Mode', receipt.paymentMode || paymentMode],
                  ['UTR / Reference', receipt.utrNumber || receipt.utr || utrNumber],
                  ['New Valid Until', receipt.newValidUntil || '—'],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0', borderBottom: '1px dashed #E2E8F0' }}>
                    <span style={{ color: MUTED }}>{label}</span><strong style={{ color: NAVY, textAlign: 'right', overflowWrap: 'anywhere' }}>{value}</strong>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: 12, color: MUTED, lineHeight: 1.7, margin: '14px 0 0' }}>Renewal submitted successfully. The office will verify the UTR against the foundation statement; your renewed card can then be downloaded from the Download tab. Quote the receipt reference above for any enquiry.</p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                <button type="button" className="button button-blue" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print Renewal Receipt</button>
                <button type="button" className="button button-outline" onClick={() => { setTab('download'); if (verifiedMember) setCardData(verifiedMember); }}>Go to Download ID Card</button>
              </div>
            </article>
          )}
        </section>
      )}

      {tab === 'apply' && (
        <section aria-labelledby="apply-card-title">
          <div style={{ maxWidth: 760, marginBottom: 24 }}>
            <p className="eyebrow"><span /> Apply Card</p>
            <h2 id="apply-card-title" style={{ fontSize: 'clamp(26px, 3vw, 36px)', color: NAVY }}>Choose the card you need.</h2>
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.8 }}>New to the foundation? Start an application below. Existing members can download or renew from the other tabs — no new application is needed.</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 20 }}>
            {[
              {
                title: 'Apply Member ID Card',
                badge: 'For members & volunteers',
                text: 'Register as a GSDD member or volunteer, complete fee reconciliation with the office, and receive your official Membership ID for download above.',
                href: '/member/register/',
                cta: 'Apply for Membership',
                dark: false,
              },
              {
                title: 'Apply Health Card',
                badge: 'For families & beneficiaries',
                text: 'Apply for a GSDD Health Card to access foundation health camps, screening drives, and partner clinic support linked to your household.',
                href: '/healthcard/',
                cta: 'Apply for Health Card',
                dark: false,
              },
              {
                title: 'Get Donor Card',
                badge: 'For donors & patrons',
                text: 'Supporters receive a Donor Privilege Card summarising cumulative verified contributions, tier recognition, and receipt references.',
                href: '/donor-card/',
                cta: 'Get Donor Card',
                dark: true,
              },
            ].map((card) => (
              <article key={card.title} style={{ background: card.dark ? NAVY : '#FFFFFF', color: card.dark ? '#FFFFFF' : NAVY, border: card.dark ? `1px solid ${NAVY}` : `1px solid ${BORDER}`, borderRadius: 12, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <span style={{ alignSelf: 'flex-start', padding: '4px 10px', borderRadius: 999, background: card.dark ? GOLD : '#FEF3C7', color: card.dark ? NAVY : '#92400E', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{card.badge}</span>
                <h3 style={{ margin: 0, fontSize: 20, color: card.dark ? '#FFFFFF' : NAVY }}>{card.title}</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.75, color: card.dark ? '#BFDBFE' : MUTED, flex: 1 }}>{card.text}</p>
                <Link href={card.href} className={card.dark ? 'button button-gold' : 'button button-blue'} style={{ justifyContent: 'center' }}>{card.cta} <ArrowRight size={16} aria-hidden="true" /></Link>
              </article>
            ))}
          </div>
          <p style={{ marginTop: 20, fontSize: 12, color: MUTED }}>Already applied? <Link href="/member-verification/" style={{ color: BLUE, fontWeight: 700 }}>Verify an active membership</Link> or <Link href="/verify/" style={{ color: BLUE, fontWeight: 700 }}>verify a document with the QR registry</Link>.</p>
        </section>
      )}
    </div>
  );
}
