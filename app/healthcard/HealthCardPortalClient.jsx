'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import QRCodeSvg from '../components/QRCodeSvg';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const PLAN_META = {
  single: { label: 'Individual Health Card', feeRs: 201, validity: '6 Months', members: 'Cardholder only' },
  family: { label: 'Family Health Card', feeRs: 499, validity: '6 Months', members: 'Up to 5 Members (Holder + 4)' },
};

const BLOOD_GROUPS = ['Not Known', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const GENDERS = ['Male', 'Female', 'Other'];
const TABS = [
  { id: 'apply', label: 'Apply Health Card', hindi: 'कार्ड बनवाएं', Icon: CreditCard },
  { id: 'download', label: 'Download Old Card', hindi: 'पुराना कार्ड डाउनलोड', Icon: Download },
  { id: 'renew', label: 'Renew Health Card', hindi: 'कार्ड नवीनीकरण', Icon: RefreshCw },
  { id: 'verify', label: 'Verify Card', hindi: 'कार्ड सत्यापित करें', Icon: ShieldCheck },
];
const FAMILY_RELATIONS = ['Father', 'Mother', 'Child 1', 'Child 2'];

const inputStyle = {
  width: '100%', minHeight: 42, padding: '9px 10px', color: 'var(--gsdd-text-body)',
  background: '#fff', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14,
};
const labelStyle = { display: 'grid', gap: 5, color: '#0f172a', fontSize: 14, fontWeight: 600, textAlign: 'left' };
const fieldsetStyle = { display: 'grid', gap: 12, minWidth: 0, padding: 0, margin: '0 0 18px', border: 0 };
const legendStyle = {
  width: '100%', padding: '0 0 8px', marginBottom: 4, color: 'var(--gsdd-navy-dark)',
  borderBottom: '1px solid #E8E9EB', fontFamily: 'var(--display)', fontSize: 14, fontWeight: 800,
};
const grid2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 12 };
const grid3 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 };
const errorBox = { margin: '12px 0 0', padding: '10px 12px', fontSize: 13, lineHeight: 1.55, color: '#87382D', background: '#FFF1ED', borderLeft: '2px solid #A54835' };
const okBox = { margin: '12px 0 0', padding: '10px 12px', fontSize: 13, lineHeight: 1.55, color: '#1C5A2E', background: '#ECF7EE', borderLeft: '2px solid var(--gsdd-verified-green)' };

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initialsOf(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
}

function maskedAadhaar(card) {
  const last4 = String(card?.aadhaarLast4 || '').replace(/\D/g, '').slice(-4);
  return last4 ? `XXXX-XXXX-${last4}` : 'Not provided';
}

/** Front + back printable GSDD Health Card (A4 / PVC via browser print). */
export function PrintableHealthCard({ card }) {
  if (!card) return null;
  const plan = PLAN_META[card.planType] || PLAN_META.single;
  const members = Array.isArray(card.familyMembers) ? card.familyMembers : [];
  const qrValue = `HEALTH-ID:${card.healthId}`;
  const cardShell = {
    maxWidth: 760, margin: '0 auto 18px', background: '#fff', border: '2px solid var(--gsdd-navy-dark)',
    borderRadius: 14, overflow: 'hidden', boxShadow: '0 10px 30px rgba(9,21,47,0.12)',
  };
  const headStyle = {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap',
    padding: '14px 20px', color: '#fff', background: 'var(--gsdd-navy-dark)', borderBottom: '3px solid var(--gsdd-gold-accent)',
  };
  const row = (label, value) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '6px 0', borderBottom: '1px dashed #E2E8F0', fontSize: 13 }}>
      <span style={{ color: '#64748B', fontWeight: 700 }}>{label}</span>
      <span style={{ color: '#0F172A', fontWeight: 600, textAlign: 'right' }}>{value || '—'}</span>
    </div>
  );

  return (
    <div className="printable-frame">
      <div style={cardShell}>
        <div style={headStyle}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: '#F4D99A' }}>GSDD FOUNDATION · SWASTHYA SURAKSHA YOJANA</div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 800 }}>Health Card · स्वास्थ्य कार्ड</div>
            <div style={{ fontSize: 11, color: '#CBD5E1' }}>Global Skills &amp; Digital Development Foundation</div>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: 'var(--gsdd-gold-accent)', color: '#09152F', fontSize: 12, fontWeight: 800 }}>
            <BadgeCheck size={15} aria-hidden="true" /> {plan.label}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 18, padding: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            {card.photoDataUrl
              ? <img src={card.photoDataUrl} alt={card.holderName || 'Card holder'} style={{ width: 130, height: 150, objectFit: 'cover', borderRadius: 10, border: '2px solid #E2E8F0' }} />
              : <div aria-hidden="true" style={{ width: 130, height: 150, display: 'grid', placeItems: 'center', borderRadius: 10, background: '#E9F0FB', color: 'var(--gsdd-blue-primary)', border: '2px solid #DAE3F0', fontFamily: 'var(--display)', fontSize: 34, fontWeight: 800 }}>{initialsOf(card.holderName)}</div>}
            <QRCodeSvg value={qrValue} size={118} label="Scan to Verify" />
            <code style={{ fontSize: 11, fontWeight: 700, background: '#F1F5F9', padding: '3px 8px', borderRadius: 4 }}>{card.healthId}</code>
          </div>
          <div>
            <h3 style={{ margin: '0 0 4px', fontFamily: 'var(--display)', fontSize: 20, color: 'var(--gsdd-navy-dark)' }}>{card.holderName}</h3>
            <p style={{ margin: '0 0 10px', fontSize: 11, color: '#64748B' }}>{card.fatherOrSpouseName ? `S/O · D/O · W/O ${card.fatherOrSpouseName}` : 'Card Holder · कार्डधारक'}</p>
            {row('Health ID', card.healthId)}
            {row('Plan · योजना', `${plan.label} (₹${card.feeRs || plan.feeRs})`)}
            {row('Blood Group · रक्त समूह', card.bloodGroup || 'Not Known')}
            {row('Gender · लिंग', card.gender)}
            {row('Date of Birth · जन्म तिथि', fmtDate(card.dob))}
            {row('Mobile · मोबाइल', card.mobile)}
            {row('Aadhaar (Masked)', maskedAadhaar(card))}
            {row('Issued · जारी तिथि', fmtDate(card.issuedAt))}
            {row('Valid Until · वैधता', fmtDate(card.validUntil))}
            {row('Status · स्थिति', card.status ? `${card.status} (${card.paymentStatus || 'Paid'})` : '—')}
          </div>
        </div>
        <div style={{ padding: '10px 20px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0', fontSize: 11, color: '#475569' }}>
          Show this card at any GSDD partner hospital, clinic, lab or pharmacy to claim your discount. Verify anytime at gsddfoundation.org/healthcard — QR: <strong>{qrValue}</strong>
        </div>
      </div>

      <div style={cardShell}>
        <div style={{ ...headStyle, background: '#fff', color: 'var(--gsdd-navy-dark)', borderBottom: '2px solid var(--gsdd-gold-accent)' }}>
          <div style={{ fontFamily: 'var(--display)', fontSize: 17, fontWeight: 800 }}>Residential &amp; Emergency Details · निवास विवरण</div>
          <code style={{ fontSize: 11, fontWeight: 700 }}>{card.healthId}</code>
        </div>
        <div style={{ padding: 20 }}>
          {row('Address · पता', card.address)}
          {row('Panchayat · पंचायत', card.panchayat)}
          {row('Block · प्रखंड', card.block)}
          {row('District · जिला', card.district)}
          {row('State · राज्य', card.state)}
          {row('Pincode · पिन कोड', card.pincode)}
          {row('Payment Reference', card.paymentRef)}

          {card.planType === 'family' && (
            <div style={{ marginTop: 18 }}>
              <h4 style={{ margin: '0 0 8px', fontFamily: 'var(--display)', fontSize: 15, color: 'var(--gsdd-navy-dark)' }}>Family Members · पारिवारिक सदस्य</h4>
              {members.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: '#64748B' }}>No family members recorded.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr>
                        {['Member Name · नाम', 'Relation · संबंध', 'Age · आयु', 'Gender · लिंग'].map((h) => (
                          <th key={h} style={{ textAlign: 'left', padding: '8px 10px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m, i) => (
                        <tr key={`${m.name}-${i}`}>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9', fontWeight: 700, color: '#0F172A' }}>{m.name}</td>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9' }}>{m.relation || '—'}</td>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9' }}>{m.age || '—'}</td>
                          <td style={{ padding: '8px 10px', borderBottom: '1px solid #F1F5F9' }}>{m.gender || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <p style={{ margin: '18px 0 0', fontSize: 11, lineHeight: 1.7, color: '#64748B' }}>
            In an emergency, please contact the card holder on the mobile number printed on the front and inform the nearest GSDD partner facility.
            This is a digital identity &amp; discount card — it is not an insurance policy. · यह डिजिटल पहचान व छूट कार्ड है, बीमा पॉलिसी नहीं है।
          </p>
        </div>
      </div>
    </div>
  );
}

async function fetchJson(url, options) {
  try {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
  } catch {
    return { status: 0, ok: false, data: null };
  }
}

export default function HealthCardPortalClient({ initialTab = 'apply' }) {
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // ---- Apply form state ----
  const [planType, setPlanType] = useState('family');
  const [form, setForm] = useState({
    holderName: '', fatherOrSpouseName: '', dob: '', gender: '', bloodGroup: 'Not Known',
    mobile: '', email: '', aadhaar: '', address: '', panchayat: '', block: '',
    state: 'Bihar', district: '', pincode: '', paymentRef: '',
  });
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [members, setMembers] = useState([]);
  const [issuedCard, setIssuedCard] = useState(null);
  const photoInputRef = useRef(null);

  // ---- Download state ----
  const [dlForm, setDlForm] = useState({ healthId: '', mobile: '', dob: '' });
  const [dlCard, setDlCard] = useState(null);
  const [dlError, setDlError] = useState('');

  // ---- Renew state ----
  const [renewLookup, setRenewLookup] = useState({ healthId: '', mobile: '' });
  const [renewCard, setRenewCard] = useState(null);
  const [renewRef, setRenewRef] = useState('');
  const [renewResult, setRenewResult] = useState(null);
  const [renewError, setRenewError] = useState('');

  // ---- Verify state ----
  const [verifyId, setVerifyId] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const districts = getDistrictsForState(form.state);
  const plan = PLAN_META[planType];

  function switchTab(next) {
    setTab(next);
    setError('');
    setNotice('');
    if (typeof window !== 'undefined') {
      const url = `${window.location.pathname}?tab=${next}`;
      window.history.replaceState(null, '', url);
    }
  }

  async function runVerification(idValue) {
    const healthId = String(idValue || '').trim();
    setVerifyError('');
    setVerifyResult(null);
    if (!healthId) {
      setVerifyError('Please enter a Health ID to verify. · कृपया स्वास्थ्य कार्ड आईडी डालें।');
      return;
    }
    setBusy(true);
    const params = new URLSearchParams({ healthId });
    const { data, ok } = await fetchJson(`/api/health-cards/?${params.toString()}`, { cache: 'no-store' });
    setBusy(false);
    if (!ok || !data?.verified) {
      setVerifyError(data?.error || 'Health card not found. · यह कार्ड नहीं मिला।');
      return;
    }
    setVerifyResult(data.summary || null);
  }

  // Deep links: ?tab=apply|download|renew|verify and optional ?healthId=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wantedTab = params.get('tab');
    if (wantedTab && TABS.some((t) => t.id === wantedTab)) setTab(wantedTab);
    const healthId = params.get('healthId') || params.get('healthID') || '';
    if (healthId) {
      setVerifyId(healthId.toUpperCase());
      setDlForm((p) => ({ ...p, healthId: healthId.toUpperCase() }));
      setRenewLookup((p) => ({ ...p, healthId: healthId.toUpperCase() }));
      if (wantedTab === 'verify') runVerification(healthId);
    }
    // runVerification is stable for this mount-only deep-link effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setField(key, value) {
    setForm((p) => {
      const next = { ...p, [key]: value };
      if (key === 'state') next.district = '';
      return next;
    });
  }

  function choosePlan(next) {
    setPlanType(next);
    if (next === 'family' && members.length === 0) {
      setMembers(FAMILY_RELATIONS.map((relation) => ({ name: '', relation, age: '', gender: '' })));
    }
  }

  function updateMember(index, key, value) {
    setMembers((prev) => prev.map((m, i) => (i === index ? { ...m, [key]: value } : m)));
  }

  function handlePhoto(file) {
    setPhotoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file (JPG / PNG). · कृपया तस्वीर चुनें।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxSide = 480;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          if (compressed.length > 410000) {
            setPhotoError('Photo is still too large after compression. Please choose a smaller image (under 300 KB).');
            setPhotoDataUrl('');
            return;
          }
          setPhotoDataUrl(compressed);
        } catch {
          if (raw.length <= 410000) setPhotoDataUrl(raw);
          else setPhotoError('Photo is too large. Please upload an image under 300 KB.');
        }
      };
      img.onerror = () => setPhotoError('Could not read that image. Please try another file.');
      img.src = raw;
    };
    reader.onerror = () => setPhotoError('Could not read that file. Please try again.');
    reader.readAsDataURL(file);
  }

  async function submitApply(event) {
    event.preventDefault();
    if (submittingRef.current) return;
    setError('');
    setNotice('');
    setIssuedCard(null);
    if (!form.holderName.trim() || form.mobile.replace(/\D/g, '').length < 10) {
      setError('Full name and a valid 10-digit mobile number are required. · पूरा नाम और सही 10 अंकों का मोबाइल अनिवार्य है।');
      return;
    }
    if (!form.gender) {
      setError('Please select the card holder gender. · कृपया लिंग चुनें।');
      return;
    }
    if (planType === 'family') {
      const named = members.filter((m) => m.name.trim());
      if (named.length > 4) {
        setError('Family plan covers up to 4 additional members.');
        return;
      }
    }
    submittingRef.current = true;
    setBusy(true);
    try {
      const payload = {
        ...form,
        holderName: form.holderName.trim(),
        planType,
        photoDataUrl,
        familyMembers: planType === 'family' ? members.filter((m) => m.name.trim()).map((m) => ({ ...m, age: Number(m.age) || '' })) : [],
        aadhaarLast4: form.aadhaar.replace(/\D/g, ''),
      };
      delete payload.aadhaar;
      const { data, ok } = await fetchJson('/api/health-cards/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!ok || !data?.healthCard) {
        setError(data?.error || 'Could not generate your health card. Please try again.');
        return;
      }
      setIssuedCard(data.healthCard);
      setNotice('Your digital Health Card is ready. Print it on A4 or PVC below. · आपका डिजिटल स्वास्थ्य कार्ड तैयार है।');
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function submitDownload(event) {
    event.preventDefault();
    setDlError('');
    setDlCard(null);
    const healthId = dlForm.healthId.trim();
    if (!healthId) {
      setDlError('Please enter your Health ID. · कृपया अपना स्वास्थ्य कार्ड आईडी डालें।');
      return;
    }
    setBusy(true);
    const params = new URLSearchParams({ healthId });
    if (dlForm.mobile.trim()) params.set('mobile', dlForm.mobile.trim());
    if (dlForm.dob) params.set('dob', dlForm.dob);
    const { data, ok } = await fetchJson(`/api/health-cards/?${params.toString()}`, { cache: 'no-store' });
    setBusy(false);
    if (!ok || !data?.verified) {
      setDlError(data?.error || 'Health card not found. · यह कार्ड नहीं मिला।');
      return;
    }
    if (data.authenticated && data.healthCard) {
      setDlCard(data.healthCard);
      return;
    }
    setDlError('Verification incomplete — the mobile number or date of birth did not match this card, so full details are hidden. You can still verify the card in the Verify tab.');
  }

  async function lookupForRenew(event) {
    event.preventDefault();
    setRenewError('');
    setRenewResult(null);
    setRenewCard(null);
    if (!renewLookup.healthId.trim() || renewLookup.mobile.replace(/\D/g, '').length < 10) {
      setRenewError('Health ID and registered mobile are required. · आईडी और पंजीकृत मोबाइल अनिवार्य है।');
      return;
    }
    setBusy(true);
    const params = new URLSearchParams({ healthId: renewLookup.healthId.trim(), mobile: renewLookup.mobile.trim() });
    const { data, ok } = await fetchJson(`/api/health-cards/?${params.toString()}`, { cache: 'no-store' });
    setBusy(false);
    if (!ok || !data?.authenticated || !data.healthCard) {
      setRenewError(data?.error || 'Could not verify this card with the mobile number provided.');
      return;
    }
    setRenewCard(data.healthCard);
  }

  async function submitRenew(event) {
    event.preventDefault();
    if (submittingRef.current) return;
    setRenewError('');
    if (!renewRef.trim()) {
      setRenewError('Please enter your UPI / gateway payment reference. · कृपया भुगतान संदर्भ डालें।');
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    try {
      const { data, ok } = await fetchJson('/api/health-cards/renew/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ healthId: renewLookup.healthId.trim(), mobile: renewLookup.mobile.trim(), paymentRef: renewRef.trim() }),
      });
      if (!ok || !data?.healthCard) {
        setRenewError(data?.error || 'Renewal failed. Please try again.');
        return;
      }
      setRenewResult(data);
      setRenewCard(data.healthCard);
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  function resetApply() {
    setIssuedCard(null);
    setForm({
      holderName: '', fatherOrSpouseName: '', dob: '', gender: '', bloodGroup: 'Not Known',
      mobile: '', email: '', aadhaar: '', address: '', panchayat: '', block: '',
      state: 'Bihar', district: '', pincode: '', paymentRef: '',
    });
    setPhotoDataUrl('');
    setMembers([]);
    setPlanType('family');
    setError('');
    setNotice('');
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  const renewPlan = renewCard ? (PLAN_META[renewCard.planType] || PLAN_META.single) : null;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 22 }} role="tablist" aria-label="Health Card services">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => switchTab(id)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 44, padding: '10px 16px', borderRadius: 8,
              cursor: 'pointer', transition: 'all 0.2s', textAlign: 'left',
              border: tab === id ? '1px solid var(--gsdd-navy-dark)' : '1px solid #D5CEBE',
              background: tab === id ? 'var(--gsdd-navy-dark)' : '#fff',
              color: tab === id ? '#fff' : 'var(--gsdd-navy-dark)',
              fontSize: 14, fontWeight: 700, lineHeight: 1.25,
            }}
          >
            <Icon size={16} aria-hidden="true" style={{ flex: '0 0 16px' }} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'apply' && (
        <div className="card-surface">
          {!issuedCard ? (
            <form onSubmit={submitApply} className="no-print">
              <div style={{ marginBottom: 22 }}>
                <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--display)', fontSize: 22, color: 'var(--gsdd-navy-dark)' }}>
                  Apply for Health Card
                </h2>
                <p style={{ margin: 0, fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>
                  Swasthya Suraksha Yojana — get verified discounts at GSDD partner hospitals, clinics, labs and pharmacies. Validity: 6 months.
                </p>
              </div>

              <fieldset style={fieldsetStyle}>
                <legend style={legendStyle}>1. Choose Card Type</legend>
                <div style={grid2}>
                  {Object.entries(PLAN_META).map(([id, meta]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => choosePlan(id)}
                      aria-pressed={planType === id}
                      style={{
                        textAlign: 'left', padding: 18, borderRadius: 10, cursor: 'pointer', transition: 'all 0.2s',
                        border: planType === id ? '2px solid var(--gsdd-blue-primary)' : '1px solid #D5CEBE',
                        background: planType === id ? '#E9F0FB' : '#fff',
                      }}
                    >
                      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontFamily: 'var(--display)', fontSize: 16, fontWeight: 800, color: 'var(--gsdd-navy-dark)' }}>{meta.label}</span>
                        {id === 'family' && (
                          <span style={{ display: 'inline-flex', padding: '2px 9px', borderRadius: 999, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 11, fontWeight: 800 }}>Best Value</span>
                        )}
                      </span>
                      <span style={{ display: 'block', marginTop: 4, fontSize: 24, fontWeight: 800, color: id === 'family' ? '#047857' : '#0f2957', fontFamily: 'var(--display)' }}>
                        ₹{meta.feeRs} <span style={{ fontSize: 13, color: '#475569', fontWeight: 600 }}>/ {meta.validity}</span>
                      </span>
                      <span style={{ display: 'block', marginTop: 6, fontSize: 13, color: '#475569', lineHeight: 1.45 }}>{meta.members}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset style={fieldsetStyle}>
                <legend style={legendStyle}>2. Holder Details</legend>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 14 }}>
                  <div style={{ textAlign: 'center' }}>
                    <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload holder photo" style={{ display: 'none' }} onChange={(e) => handlePhoto(e.target.files?.[0])} />
                    <button
                      type="button"
                      aria-label={photoDataUrl ? 'Change passport photo' : 'Add passport photo'}
                      onClick={() => photoInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); handlePhoto(e.dataTransfer?.files?.[0]); }}
                      style={{
                        width: 150, height: 150, display: 'grid', placeItems: 'center', padding: 10, cursor: 'pointer',
                        border: '1.5px dashed #94a3b8', borderRadius: 12, background: '#f8fafc', overflow: 'hidden',
                      }}
                    >
                      {photoDataUrl ? (
                        <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL preview */}
                          <img src={photoDataUrl} alt="Holder preview" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                          <span style={{ position: 'absolute', left: '50%', bottom: 8, transform: 'translateX(-50%)', display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 999, background: 'rgba(15,41,87,0.88)', color: '#fff', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                            <Upload size={12} aria-hidden="true" /> Change photo
                          </span>
                        </span>
                      ) : (
                        <span style={{ display: 'grid', justifyItems: 'center', gap: 6, color: '#475569' }}>
                          <Camera size={28} aria-hidden="true" style={{ color: '#64748b' }} />
                          <strong style={{ fontSize: 13, color: '#0f2957' }}>Add Passport Photo</strong>
                          <span style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.35 }}>JPG/PNG · Optional</span>
                        </span>
                      )}
                    </button>
                    <p style={{ margin: '6px 0 0', fontSize: 13, color: '#475569', lineHeight: 1.4 }}>{photoDataUrl ? 'Tap the frame to change your photo.' : 'Clear portrait · max 300 KB'}</p>
                    {photoError && <p style={{ ...errorBox, textAlign: 'left', maxWidth: 220 }}>{photoError}</p>}
                  </div>
                  <div style={{ flex: '1 1 320px', minWidth: 0, display: 'grid', gap: 12 }}>
                    <label style={labelStyle}><span>Full Name (as per Aadhaar) *</span>
                      <input required style={inputStyle} value={form.holderName} onChange={(e) => setField('holderName', e.target.value)} placeholder="Enter full name" autoComplete="name" />
                    </label>
                    <label style={labelStyle}><span>Father / Spouse Name</span>
                      <input style={inputStyle} value={form.fatherOrSpouseName} onChange={(e) => setField('fatherOrSpouseName', e.target.value)} placeholder="S/O · D/O · W/O" />
                    </label>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={grid3}>
                    <label style={labelStyle}><span>Date of Birth</span>
                      <input type="date" style={inputStyle} value={form.dob} onChange={(e) => setField('dob', e.target.value)} />
                    </label>
                    <label style={labelStyle}><span>Gender *</span>
                      <select required style={inputStyle} value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                        <option value="">Select gender</option>
                        {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </label>
                    <label style={labelStyle}><span>Blood Group</span>
                      <select style={inputStyle} value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)}>
                        {BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}
                      </select>
                    </label>
                  </div>
                  <div style={grid2}>
                    <label style={labelStyle}><span>Mobile Number (WhatsApp) *</span>
                      <input required inputMode="tel" maxLength={15} style={inputStyle} value={form.mobile} onChange={(e) => setField('mobile', e.target.value)} placeholder="10-digit registered mobile" autoComplete="tel" />
                    </label>
                    <label style={labelStyle}><span>Email (Optional)</span>
                      <input type="email" style={inputStyle} value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="you@example.com" autoComplete="email" />
                    </label>
                  </div>
                  <label style={labelStyle}><span>Aadhaar Number <span style={{ fontWeight: 400, color: '#64748b', fontSize: 12.5 }}>(only the last 4 digits are stored)</span></span>
                    <input inputMode="numeric" maxLength={12} style={inputStyle} value={form.aadhaar} onChange={(e) => setField('aadhaar', e.target.value.replace(/\D/g, '').slice(0, 12))} placeholder="12-digit Aadhaar (optional)" />
                  </label>
                </div>
              </fieldset>

              <fieldset style={fieldsetStyle}>
                <legend style={legendStyle}>3. Address</legend>
                <div style={{ display: 'grid', gap: 12 }}>
                  <label style={labelStyle}><span>Village / Street Address</span>
                    <input style={inputStyle} value={form.address} onChange={(e) => setField('address', e.target.value)} placeholder="Ward, village / locality" autoComplete="street-address" />
                  </label>
                  <div style={grid2}>
                    <label style={labelStyle}><span>Panchayat</span>
                      <input style={inputStyle} value={form.panchayat} onChange={(e) => setField('panchayat', e.target.value)} />
                    </label>
                    <label style={labelStyle}><span>Block</span>
                      <input style={inputStyle} value={form.block} onChange={(e) => setField('block', e.target.value)} />
                    </label>
                  </div>
                  <div style={grid3}>
                    <label style={labelStyle}><span>State</span>
                      <select required style={inputStyle} value={form.state} onChange={(e) => setField('state', e.target.value)}>
                        {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    <label style={labelStyle}><span>District</span>
                      <select required style={inputStyle} value={form.district} onChange={(e) => setField('district', e.target.value)}>
                        <option value="">Select district</option>
                        {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </label>
                    <label style={labelStyle}><span>Pincode</span>
                      <input inputMode="numeric" maxLength={10} style={inputStyle} value={form.pincode} onChange={(e) => setField('pincode', e.target.value)} placeholder="Enter PIN code" autoComplete="postal-code" />
                    </label>
                  </div>
                </div>
              </fieldset>

              {planType === 'family' && (
                <fieldset style={fieldsetStyle}>
                  <legend style={legendStyle}>4. Family Members (up to 4)</legend>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {members.map((m, i) => (
                      <div key={i} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: 8, padding: 12, background: '#F8F7F4', border: '1px solid #EAE6DE', borderRadius: 8, alignItems: 'end' }}>
                        <label style={labelStyle}><span>Full Name</span>
                          <input style={inputStyle} value={m.name} onChange={(e) => updateMember(i, 'name', e.target.value)} placeholder={`Member ${i + 1}`} />
                        </label>
                        <label style={labelStyle}><span>Relation</span>
                          <input style={inputStyle} value={m.relation} onChange={(e) => updateMember(i, 'relation', e.target.value)} placeholder="Father / Mother / Child" />
                        </label>
                        <label style={labelStyle}><span>Age</span>
                          <input type="number" min="0" max="120" style={inputStyle} value={m.age} onChange={(e) => updateMember(i, 'age', e.target.value)} />
                        </label>
                        <label style={labelStyle}><span>Gender</span>
                          <select style={inputStyle} value={m.gender} onChange={(e) => updateMember(i, 'gender', e.target.value)}>
                            <option value="">Select gender</option>
                            {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
                          </select>
                        </label>
                        <button type="button" aria-label={`Remove member ${i + 1}`} onClick={() => setMembers((prev) => prev.filter((_, x) => x !== i))} style={{ height: 42, width: 42, display: 'grid', placeItems: 'center', borderRadius: 8, border: '1px solid #FECACA', background: '#FFF1F2', color: '#B91C1C', cursor: 'pointer' }}>
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                    {members.length < 4 && (
                      <button type="button" className="button button-outline-blue" style={{ minHeight: 40, fontSize: 13, justifySelf: 'start' }} onClick={() => setMembers((prev) => [...prev, { name: '', relation: '', age: '', gender: '' }])}>
                        <Plus size={15} aria-hidden="true" /> Add Family Member ({members.length}/4)
                      </button>
                    )}
                  </div>
                </fieldset>
              )}

              <fieldset style={fieldsetStyle}>
                <legend style={legendStyle}>5. Payment Confirmation</legend>
                <div style={{ display: 'grid', gap: 10, padding: 16, background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--display)', fontWeight: 800, color: '#14532D' }}>
                      {plan.label} — ₹{plan.feeRs} <span style={{ fontSize: 13, fontWeight: 600, color: '#166534', lineHeight: 1.4 }}>({plan.validity})</span>
                    </span>
                  </div>
                  <label style={labelStyle}><span><span style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a', lineHeight: 1.3 }}>UPI / Gateway Payment Reference (UTR / Txn ID)</span></span>
                    <input style={inputStyle} value={form.paymentRef} onChange={(e) => setField('paymentRef', e.target.value)} placeholder="Enter UPI / gateway reference" />
                  </label>
                  <p style={{ margin: 0, fontSize: 13, color: '#166534', lineHeight: 1.6 }}>
                    Pay via the foundation UPI or payment gateway and enter your UTR / transaction reference above to activate your Health Card.
                  </p>
                </div>
              </fieldset>

              {error && <p style={errorBox} role="alert">{error}</p>}
              {notice && !issuedCard && <p style={okBox} role="status">{notice}</p>}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                <button type="submit" disabled={busy} className="button button-donate" style={{ minHeight: 50, fontSize: 14 }}>
                  {busy ? <Loader2 size={18} className="spin-animation" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
                  {planType === 'family' ? `Pay ₹${plan.feeRs} & Generate Family Card` : `Pay ₹${plan.feeRs} & Generate Health Card`}
                </button>
              </div>
            </form>
          ) : (
            <div>
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 18 }}>
                <h2 style={{ margin: 0, fontFamily: 'var(--display)', fontSize: 20, color: 'var(--gsdd-navy-dark)' }}>Your Health Card is Ready!</h2>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: '#DCFCE7', color: '#166534', fontSize: 12, fontWeight: 800 }}>
                  <BadgeCheck size={14} aria-hidden="true" /> {issuedCard.healthId} · {issuedCard.status}
                </span>
              </div>
              {notice && <p className="no-print" style={okBox} role="status">{notice}</p>}
              <PrintableHealthCard card={issuedCard} />
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
                <button type="button" className="button button-blue" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print A4 / PVC</button>
                <button type="button" className="button button-outline" onClick={resetApply}>Create Another Health Card</button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'download' && (
        <div className="card-surface" style={{ minHeight: 'auto' }}>
          <form onSubmit={submitDownload} className="no-print" style={{ maxWidth: 640 }}>
            <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--display)', fontSize: 22, color: 'var(--gsdd-navy-dark)' }}>Download Old Card</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>
              Enter your Health ID with your registered mobile number <strong>or</strong> date of birth to securely re-download your card.
            </p>
            <div style={{ display: 'grid', gap: 12 }}>
              <label style={labelStyle}><span>Health ID *</span>
                <input required style={inputStyle} value={dlForm.healthId} onChange={(e) => setDlForm((p) => ({ ...p, healthId: e.target.value.toUpperCase() }))} placeholder="Enter Health ID" />
              </label>
              <div style={grid2}>
                <label style={labelStyle}><span>Registered Mobile</span>
                  <input inputMode="tel" style={inputStyle} value={dlForm.mobile} onChange={(e) => setDlForm((p) => ({ ...p, mobile: e.target.value }))} placeholder="10-digit registered mobile" />
                </label>
                <label style={labelStyle}><span>Date of Birth</span>
                  <input type="date" style={inputStyle} value={dlForm.dob} onChange={(e) => setDlForm((p) => ({ ...p, dob: e.target.value }))} />
                </label>
              </div>
            </div>
            {dlError && <p style={errorBox} role="alert">{dlError}</p>}
            <div style={{ marginTop: 16 }}>
              <button type="submit" disabled={busy} className="button button-blue">
                {busy ? <Loader2 size={17} className="spin-animation" aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                Verify &amp; Download
              </button>
            </div>
          </form>

          {dlCard && (
            <div style={{ marginTop: 24 }}>
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 999, background: '#DCFCE7', color: '#166534', fontSize: 12, fontWeight: 800 }}>
                  <BadgeCheck size={14} aria-hidden="true" /> Verified — {dlCard.healthId}
                </span>
                <button type="button" className="button button-blue" style={{ minHeight: 40 }} onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print / Download</button>
              </div>
              <PrintableHealthCard card={dlCard} />
            </div>
          )}
        </div>
      )}

      {tab === 'renew' && (
        <div className="card-surface">
          <form onSubmit={lookupForRenew} className="no-print" style={{ maxWidth: 640 }}>
            <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--display)', fontSize: 22, color: 'var(--gsdd-navy-dark)' }}>Renew Health Card</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>
              Verify with your Health ID + registered mobile, then renew for another 6 months at the same fee (₹201 / ₹499) — your Health ID stays the same.
            </p>
            <div style={grid2}>
              <label style={labelStyle}><span>Health ID *</span>
                <input required style={inputStyle} value={renewLookup.healthId} onChange={(e) => setRenewLookup((p) => ({ ...p, healthId: e.target.value.toUpperCase() }))} placeholder="Enter Health ID" />
              </label>
              <label style={labelStyle}><span>Registered Mobile *</span>
                <input required inputMode="tel" style={inputStyle} value={renewLookup.mobile} onChange={(e) => setRenewLookup((p) => ({ ...p, mobile: e.target.value }))} placeholder="10-digit registered mobile" />
              </label>
            </div>
            <div style={{ marginTop: 16 }}>
              <button type="submit" disabled={busy} className="button button-blue">
                {busy ? <Loader2 size={17} className="spin-animation" aria-hidden="true" /> : <ShieldCheck size={17} aria-hidden="true" />}
                Verify Card
              </button>
            </div>
          </form>

          {renewCard && !renewResult && renewPlan && (
            <div className="no-print" style={{ marginTop: 22, padding: 18, background: '#F8F7F4', border: '1px solid #EAE6DE', borderRadius: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <strong style={{ fontFamily: 'var(--display)', color: 'var(--gsdd-navy-dark)' }}>{renewCard.holderName}</strong>
                  <span style={{ color: '#475569', fontSize: 13, lineHeight: 1.4 }}> · {renewCard.healthId} · {renewPlan.label}</span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 800, padding: '5px 12px', borderRadius: 999, background: renewCard.status === 'Active' ? '#DCFCE7' : '#FEF3C7', color: renewCard.status === 'Active' ? '#166534' : '#92400E' }}>
                  {renewCard.status} · Valid until {fmtDate(renewCard.validUntil)}
                </span>
              </div>
              <form onSubmit={submitRenew} style={{ display: 'grid', gap: 12 }}>
                <label style={labelStyle}><span>Renewal Payment Reference (UPI / Gateway) *</span>
                  <input required style={inputStyle} value={renewRef} onChange={(e) => setRenewRef(e.target.value)} placeholder={`Pay ₹${renewPlan.feeRs} via UPI and enter reference`} />
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <button type="submit" disabled={busy} className="button button-donate">
                    {busy ? <Loader2 size={17} className="spin-animation" aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />}
                    Renew for 6 Months — ₹{renewPlan.feeRs}
                  </button>
                </div>
              </form>
            </div>
          )}

          {renewError && <p style={errorBox} role="alert">{renewError}</p>}

          {renewResult && (
            <div style={{ marginTop: 24 }}>
              <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, color: '#166534', fontWeight: 800, fontFamily: 'var(--display)' }}>
                <CheckCircle2 size={20} aria-hidden="true" /> Renewal Successful — extended by 6 months
              </div>
              {renewResult.renewal && (
                <div style={{ maxWidth: 640, marginBottom: 20, padding: 18, background: '#fff', border: '2px solid var(--gsdd-navy-dark)', borderRadius: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: '#84641D', marginBottom: 8 }}>RENEWAL RECEIPT</div>
                  {[
                    ['Health ID', renewResult.healthCard.healthId],
                    ['Card Holder', renewResult.healthCard.holderName],
                    ['Renewed At', fmtDate(renewResult.renewal.renewedAt)],
                    ['Previous Validity', fmtDate(renewResult.renewal.previousValidUntil)],
                    ['New Validity Until', fmtDate(renewResult.renewal.newValidUntil)],
                    ['Fee Paid', `₹${renewResult.renewal.feeRs}`],
                    ['Payment Reference', renewResult.renewal.paymentRef || '—'],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '6px 0', borderBottom: '1px dashed #E2E8F0', fontSize: 13 }}>
                      <span style={{ color: '#64748B', fontWeight: 700 }}>{k}</span>
                      <span style={{ fontWeight: 600, color: '#0F172A', textAlign: 'right' }}>{v}</span>
                    </div>
                  ))}
                </div>
              )}
              <PrintableHealthCard card={renewResult.healthCard} />
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
                <button type="button" className="button button-blue" onClick={() => window.print()}><Printer size={16} aria-hidden="true" /> Print Updated Card</button>
                <button type="button" className="button button-outline" onClick={() => { setRenewResult(null); setRenewCard(null); setRenewRef(''); }}>Renew Another</button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'verify' && (
        <div className="card-surface">
          <form onSubmit={(e) => { e.preventDefault(); runVerification(verifyId); }} className="no-print" style={{ maxWidth: 640 }}>
            <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--display)', fontSize: 22, color: 'var(--gsdd-navy-dark)' }}>Verify Health Card</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: '#475569', lineHeight: 1.6 }}>
              Public QR / Health ID check — shows only the cardholder first name, plan, status and validity. No private details are shared.
            </p>
            <label style={labelStyle}><span>Health ID</span>
              <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input style={{ ...inputStyle, flex: '1 1 240px' }} value={verifyId} onChange={(e) => setVerifyId(e.target.value.toUpperCase())} placeholder="Enter Health ID" />
                <button type="submit" disabled={busy} className="button button-blue" style={{ minHeight: 42 }}>
                  {busy ? <Loader2 size={16} className="spin-animation" aria-hidden="true" /> : <ShieldCheck size={16} aria-hidden="true" />} Verify
                </button>
              </span>
            </label>
          </form>

          {verifyError && (
            <div className="not-found-card" role="alert" style={{ maxWidth: 640 }}>
              <XCircle size={24} aria-hidden="true" style={{ flex: '0 0 24px', color: '#DC2626' }} />
              <div><strong style={{ display: 'block', marginBottom: 4 }}>Not Verified</strong><p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.6 }}>{verifyError}</p></div>
            </div>
          )}

          {verifyResult && (
            <div className="verified-card" style={{ maxWidth: 640 }} role="status">
              <div className="verified-header">
                <CheckCircle2 size={28} aria-hidden="true" style={{ color: '#15803D', flex: '0 0 28px' }} />
                <div>
                  <span className="auth-stamp">VERIFIED</span>
                  <h3>GSDD Health Card is {verifyResult.status === 'Active' ? 'Active' : String(verifyResult.status || 'Valid')}</h3>
                </div>
              </div>
              <div className="verified-details-list">
                <div className="v-row"><span className="v-lbl">Health ID</span><span className="v-val"><code>{verifyResult.healthId}</code></span></div>
                <div className="v-row"><span className="v-lbl">Card Holder (First Name)</span><span className="v-val">{verifyResult.holderName || '—'}</span></div>
                <div className="v-row"><span className="v-lbl">Plan</span><span className="v-val">{verifyResult.planName || PLAN_META[verifyResult.planType]?.label || verifyResult.planType || '—'}</span></div>
                <div className="v-row"><span className="v-lbl">Status</span><span className="v-val">{verifyResult.status || '—'}</span></div>
                <div className="v-row"><span className="v-lbl">Issued</span><span className="v-val">{fmtDate(verifyResult.issuedAt)}</span></div>
                <div className="v-row"><span className="v-lbl">Valid Until</span><span className="v-val">{fmtDate(verifyResult.validUntil)}</span></div>
              </div>
              <p className="verified-footer" style={{ margin: 0 }}>
                <ShieldCheck size={15} aria-hidden="true" /> Confirmed against the GSDD Foundation registry. For full card details, use the Download tab with your registered mobile or DOB.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
