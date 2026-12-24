'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  UserPlus, ShieldCheck, ArrowRight, CheckCircle2, AlertCircle,
  Eye, EyeOff, Camera, Printer, CreditCard, X, Loader2,
  QrCode, Award, CalendarDays, Users, Phone, Mail,
} from 'lucide-react';
import { INDIAN_STATES, getDistrictsForState } from '../../lib/geo-data';
import { organization } from '../../data/site-data';
import QRCodeSvg from '../../components/QRCodeSvg';
import '../member.css';

const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const OCCUPATION_GROUPS = [
  { label: 'Service', options: ['Government Service', 'Private Service', 'Teaching', 'Health Professional', 'Engineer', 'Advocate / Legal', 'Other Professional'] },
  { label: 'Work & Business', options: ['Business / Self-Employed', 'Agriculture', 'Labour / Daily Wage', 'Artisan / Crafts'] },
  { label: 'Other', options: ['Student', 'Homemaker', 'Retired', 'Unemployed', 'Other'] },
];
const DEFAULT_DESIGNATIONS = [
  { title: 'General Member', feeRs: 500, validityYears: 1 },
  { title: 'Volunteer', feeRs: 100, validityYears: 1 },
  { title: 'Student Member', feeRs: 250, validityYears: 1 },
  { title: 'Associate Member', feeRs: 750, validityYears: 1 },
];
const PHOTO_MAX_BYTES = 500 * 1024;

const REG_LAYOUT_CSS = `
.reg-layout{width:100%;max-width:1180px;justify-self:stretch;margin:0 auto;display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:28px;align-items:start;box-sizing:border-box}
.reg-layout *{box-sizing:border-box}
.reg-sidebar{position:sticky;top:24px;display:grid;gap:16px;min-width:0}
.reg-side-card{background:#fff;border:1px solid #E2E6E1;border-radius:12px;padding:20px;box-shadow:0 6px 20px rgba(16,36,26,.05)}
.reg-side-card h2{margin:0 0 6px;font-size:16px;line-height:1.3;color:#16211B}
.reg-side-sub{margin:0 0 12px;font-size:13px;line-height:1.5;color:#5A6960}
.reg-benefit{display:flex;gap:12px;padding:10px 0;border-bottom:1px solid #ECEFEB}
.reg-benefit:last-child{border-bottom:0;padding-bottom:0}
.reg-benefit-icon{width:40px;height:40px;flex-shrink:0;border-radius:10px;display:grid;place-items:center;background:#EBF5EF;color:#135139}
.reg-benefit strong{display:block;font-size:13.5px;color:#16211B;line-height:1.35}
.reg-benefit p{margin:3px 0 0;font-size:13px;line-height:1.5;color:#5A6960}
.reg-fee-row{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 0;border-bottom:1px solid #ECEFEB;font-size:13px;color:#2C3B32;line-height:1.45}
.reg-fee-row:last-child{border-bottom:0}
.reg-fee-row strong{color:#16211B;font-variant-numeric:tabular-nums;white-space:nowrap}
.reg-help-row{display:flex;gap:10px;align-items:flex-start;padding:8px 0;font-size:13px;color:#2C3B32;line-height:1.5}
.reg-help-row svg{flex-shrink:0;margin-top:2px;color:#135139}
.reg-help-row a{color:#135139;font-weight:700;text-decoration:none;word-break:break-all}
.reg-form-card{min-width:0;max-width:none}
.member-reg-card .member-form-group>label{font-size:13.5px;font-weight:600;color:#0f172a;line-height:1.4;text-align:left}
.reg-label-hi{display:none}
.reg-label-opt{font-size:13px;font-weight:400;color:#475569;line-height:1.35}
@media(max-width:959px){.reg-layout{grid-template-columns:minmax(0,1fr)}.reg-sidebar{position:static}.member-reg-form-col{order:1}.member-reg-sidebar{order:2}}
`;

function formatAadhaar(digits) {
  const clean = String(digits || '').replace(/\D/g, '').slice(0, 12);
  return clean.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function validityLabel(designation) {
  const years = Number(designation?.validityYears);
  if (!years || years >= 99) return 'Lifetime';
  return `${years} Year${years === 1 ? '' : 's'}`;
}

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `₹${amount.toLocaleString('en-IN')}` : '—';
}

function SectionHeader({ en }) {
  return (
    <div style={{
      background: '#f8fafc',
      borderLeft: '3px solid #0f2957',
      borderBottom: '1px solid #e2e8f0',
      color: '#0f2957', padding: '10px 14px', borderRadius: '0 8px 8px 0',
      display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'baseline',
    }}>
      <strong style={{ fontSize: 14, fontWeight: 700, color: '#0f2957' }}>{en}</strong>
    </div>
  );
}

function Section({ en, hi, children }) {
  return (
    <section style={{ border: '1px solid #dbe3ef', borderRadius: 8, marginBottom: 18, overflow: 'hidden', background: '#fff' }}>
      <SectionHeader en={en} hi={hi} />
      <div style={{ padding: 16 }}>{children}</div>
    </section>
  );
}

export default function MemberRegisterPage() {
  const router = useRouter();
  const initialState = 'Bihar';
  const [formData, setFormData] = useState({
    name: '',
    fatherSpouse: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    dob: '',
    gender: '',
    maritalStatus: '',
    category: 'General',
    bloodGroup: '',
    occupation: '',
    aadhaarNumber: '',
    designation: 'General Member',
    address: '',
    district: 'Araria',
    state: initialState,
    pincode: '',
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [referralRef, setReferralRef] = useState('');
  const [designations, setDesignations] = useState(DEFAULT_DESIGNATIONS);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoError, setPhotoError] = useState('');

  useEffect(() => {
    try {
      setReferralRef(new URLSearchParams(window.location.search).get('ref') || '');
    } catch {
      // No referral parameter available; registration proceeds without one.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/public/members/?view=designations', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && Array.isArray(data.designations) && data.designations.length > 0) {
          const active = data.designations.filter((d) => d && d.title);
          if (active.length > 0) setDesignations(active);
        }
      })
      .catch(() => {
        // Keep the built-in designation defaults when the lookup is unavailable.
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!showReview) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') setShowReview(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [showReview]);

  const districts = getDistrictsForState(formData.state);
  const selectedDesignation = designations.find((d) => d.title === formData.designation) || designations[0];
  const designatedFee = selectedDesignation?.feeRs ?? '';
  const passwordMismatch = Boolean(formData.confirmPassword) && formData.password !== formData.confirmPassword;
  const aadhaarDigits = String(formData.aadhaarNumber || '').replace(/\D/g, '');

  function handleChange(e) {
    const { name, value } = e.target;
    if (name === 'state') {
      const nextDistricts = getDistrictsForState(value);
      setFormData((prev) => ({ ...prev, state: value, district: nextDistricts[0] || '' }));
    } else if (name === 'aadhaarNumber') {
      setFormData((prev) => ({ ...prev, aadhaarNumber: value.replace(/\D/g, '').slice(0, 12) }));
    } else if (name === 'pincode') {
      setFormData((prev) => ({ ...prev, pincode: value.replace(/\D/g, '').slice(0, 6) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setError('');
  }

  function handlePhoto(e) {
    const file = e.target.files?.[0] || null;
    setPhotoError('');
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview('');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setPhotoError('Profile photo must be 500 KB or smaller. Please choose a smaller image.');
      setPhotoFile(null);
      setPhotoPreview('');
      e.target.value = '';
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function validateForReview() {
    if (!formData.gender) return 'Please select your gender.';
    if (!formData.maritalStatus) return 'Please select your marital status.';
    if (formData.password.length < 8) return 'Password must be at least 8 characters.';
    if (passwordMismatch) return 'Passwords do not match.';
    if (!agreed) return 'Please accept the Terms & Conditions to continue.';
    if (!/^\d{6}$/.test(formData.pincode)) return 'Enter a valid 6-digit PIN code.';
    if (aadhaarDigits && aadhaarDigits.length !== 12) return 'Enter a 12-digit Aadhaar number, or leave it blank.';
    if (photoError) return photoError;
    if (!formData.state || !formData.district) return 'Please select your State and District.';
    return '';
  }

  function openReview(e) {
    e.preventDefault();
    const validationError = validateForReview();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setShowReview(true);
  }

  async function handleRegister() {
    const validationError = validateForReview();
    if (validationError) {
      setError(validationError);
      setShowReview(false);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/member/register/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          fatherSpouse: formData.fatherSpouse.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim(),
          password: formData.password,
          category: formData.category,
          demographicCategory: formData.category,
          designation: formData.designation,
          ...(referralRef ? { ref: referralRef, referralCode: referralRef, notes: `Referred by: ${referralRef}` } : {}),
          bloodGroup: formData.bloodGroup,
          gender: formData.gender,
          maritalStatus: formData.maritalStatus,
          occupation: formData.occupation,
          dob: formData.dob,
          aadhaarNumber: aadhaarDigits,
          district: formData.district,
          state: formData.state,
          pincode: formData.pincode,
          address: `${formData.address.trim()}, ${formData.district}, ${formData.state} - ${formData.pincode}`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'Registration failed. Please check your details.');
        setShowReview(false);
        return;
      }
      setSuccess(data.member);
      setShowReview(false);
    } catch {
      setError('Network error during registration. Please try again.');
      setShowReview(false);
    } finally {
      setSubmitting(false);
    }
  }

  const reviewRows = [
    ['Full Name', formData.name],
    ['Mobile Number', formData.phone],
    ['Email Address', formData.email],
    ['Date of Birth', formData.dob],
    ['Gender', formData.gender],
    ['Marital Status', formData.maritalStatus],
    ['Father / Husband Name', formData.fatherSpouse],
    ['Aadhaar Number', aadhaarDigits ? `XXXX XXXX ${aadhaarDigits.slice(-4)}` : ''],
    ['Category', formData.category],
    ['Blood Group', formData.bloodGroup],
    ['Occupation', formData.occupation],
    ['Address', formData.address],
    ['District', formData.district],
    ['State', formData.state],
    ['PIN Code', formData.pincode],
    ['Designation', selectedDesignation ? `${selectedDesignation.title} — Fee ${money(selectedDesignation.feeRs)} (${validityLabel(selectedDesignation)})` : formData.designation],
  ].filter(([, value]) => value !== '' && value !== null && value !== undefined);

  const membershipId = success?.id || success?.regNo || '';
  const receiptFee = designatedFee !== '' && designatedFee !== null && designatedFee !== undefined
    ? designatedFee
    : (success?.feeAmount ?? '');
  const feeAmounts = designations.map((d) => Number(d.feeRs)).filter((n) => Number.isFinite(n));
  const feeRangeText = feeAmounts.length === 0
    ? ''
    : Math.min(...feeAmounts) === Math.max(...feeAmounts)
      ? money(Math.min(...feeAmounts))
      : `${money(Math.min(...feeAmounts))} – ${money(Math.max(...feeAmounts))}`;
  const sidebarBenefits = [
    { icon: QrCode, title: 'Official QR-Verified Digital ID Card', text: 'Download a tamper-proof digital membership ID that anyone can verify by scanning its QR code.' },
    { icon: Award, title: 'Signed Appointment Letter', text: 'Receive a formal signed appointment letter for your membership designation.' },
    { icon: CalendarDays, title: 'Regional Event & Project Access', text: 'Join foundation events, camps and community projects happening in your region.' },
    { icon: Users, title: 'Direct Impact & Networking', text: 'Connect with coordinators, partners and community members across districts.' },
  ];

  return (
    <div className="member-auth-page">
      <style>{REG_LAYOUT_CSS}</style>
      <div className="reg-layout">
        <aside className="reg-sidebar member-reg-sidebar" aria-label="Membership guidance">
          <section className="reg-side-card" aria-label="Why join GSDD Foundation">
            <h2>Why Join GSDD Foundation</h2>
            <p className="reg-side-sub">Official membership with verifiable credentials and real community access from day one.</p>
            {sidebarBenefits.map((b) => {
              const BenefitIcon = b.icon;
              return (
                <div key={b.title} className="reg-benefit">
                  <span className="reg-benefit-icon" aria-hidden="true"><BenefitIcon size={19} /></span>
                  <div>
                    <strong>{b.title}</strong>
                    <p>{b.text}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="reg-side-card" aria-label="Membership designations and fees">
            <h2>Membership Designations &amp; Fees</h2>
            <p className="reg-side-sub">
              {feeRangeText ? `Annual fees range from ${feeRangeText} depending on designation.` : 'Choose the designation that fits your role — fees are confirmed on the form.'}
            </p>
            {designations.slice(0, 6).map((d) => (
              <div key={d.id || d.title} className="reg-fee-row">
                <span>{d.title}<span style={{ color: '#475569' }}> · {validityLabel(d)}</span></span>
                <strong>{money(d.feeRs)}</strong>
              </div>
            ))}
            {designations.length > 6 && (
              <p className="reg-side-sub" style={{ margin: '10px 0 0' }}>+ {designations.length - 6} more designation{designations.length - 6 === 1 ? '' : 's'} in the registration form.</p>
            )}
          </section>

          <section className="reg-side-card" aria-label="Need help registering">
            <h2>Need Help Registering?</h2>
            <p className="reg-side-sub">Talk to the foundation office — we will walk you through the form.</p>
            <div className="reg-help-row">
              <Phone size={16} aria-hidden="true" />
              <span>Helpline<br /><a href={`tel:${organization.phoneHref}`}>{organization.phone}</a></span>
            </div>
            <div className="reg-help-row">
              <Mail size={16} aria-hidden="true" />
              <span>Email us<br /><a href={`mailto:${organization.email}`}>{organization.email}</a></span>
            </div>
            <p className="reg-side-sub" style={{ margin: '10px 0 8px' }}>Already a member? Download or renew your ID card:</p>
            <Link href="/id-card/" className="button button-outline" style={{ width: '100%', justifyContent: 'center' }}>
              <CreditCard size={16} aria-hidden="true" /> Download / Renew ID Card
            </Link>
          </section>
        </aside>

      <div className="member-auth-card member-reg-card reg-form-card member-reg-form-col">
        <div className="auth-logo-header">
          <span className="auth-badge">Member Registration</span>
          <h1>Join GSDD Foundation</h1>
          <p>Create your official membership profile to access activities, ID card, certificates, and community projects.</p>
        </div>

        {error && (
          <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#FEE2E2', color: '#991B1B', borderRadius: '6px', fontSize: '13px', marginBottom: '16px' }}>
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div>
            <div style={{ textAlign: 'center', padding: '8px 0 4px' }}>
              <div style={{ display: 'grid', placeItems: 'center', width: '56px', height: '56px', borderRadius: '50%', background: '#DCFCE7', color: '#15803D', margin: '0 auto 16px' }}>
                <CheckCircle2 size={36} aria-hidden="true" />
              </div>
              <h2 style={{ fontSize: '22px', color: 'var(--gsdd-navy-dark)', margin: '0 0 6px' }}>
                Congratulations! Registration Successful
              </h2>
              <p style={{ fontSize: '14px', color: 'var(--gsdd-text-muted)', margin: '0 0 4px' }}>
                Welcome, <strong>{success.name}</strong>! Your membership has been registered successfully.
              </p>
              <p style={{ fontSize: '13px', color: 'var(--gsdd-text-muted)', margin: 0 }}>
                Membership ID: <code style={{ fontWeight: 800, color: 'var(--gsdd-navy-dark)' }}>{membershipId}</code>
              </p>
              {success.status === 'Pending' && (
                <p style={{ fontSize: '13px', color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '10px 12px', marginTop: 12 }}>
                  Your application is pending administrator approval. You can sign in after a foundation administrator approves your registration.
                </p>
              )}
            </div>

            <div style={{ border: '1px solid #dbe3ef', borderRadius: 8, padding: 16, margin: '14px 0' }}>
              <strong style={{ fontSize: 14, color: 'var(--gsdd-navy-dark)' }}>Membership Benefits</strong>
              <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13, color: '#334155', display: 'grid', gap: 6 }}>
                <li>Digital Membership ID Card — download or renew from your profile</li>
                <li>Access to the Member Portal, activities and community projects</li>
                <li>Official fee receipts and membership certificates</li>
                <li>Event participation and foundation updates</li>
              </ul>
            </div>

            <section style={{ border: '2px solid #0F172A', borderRadius: 8, padding: 20, margin: '14px 0' }} aria-label="Membership Receipt">
              <div style={{ textAlign: 'center', borderBottom: '2px solid #0F172A', paddingBottom: 12, marginBottom: 14 }}>
                <strong style={{ fontSize: 16, color: '#0F172A' }}>Global Skills &amp; Digital Development Foundation</strong>
                <div style={{ fontSize: 13, color: '#475569', marginTop: 2, lineHeight: 1.4 }}>Membership Fee Receipt — GSDD Foundation</div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'space-between' }}>
                <div style={{ flex: '1 1 260px', fontSize: 13, display: 'grid', gap: 6 }}>
                  <div><strong>Membership ID:</strong> {membershipId}</div>
                  <div><strong>Member Name:</strong> {success.name}</div>
                  <div><strong>Designation:</strong> {success.designation || formData.designation}</div>
                  <div><strong>Address:</strong> {formData.address}{formData.address ? ', ' : ''}{formData.district}, {formData.state} - {formData.pincode}</div>
                  <div><strong>Fee:</strong> {money(receiptFee)} · <strong>Fee Status:</strong> {success.feeStatus || 'Pending'}</div>
                  <div><strong>Account Status:</strong> {success.status || 'Pending'}{success.validTill ? ` · Valid Till: ${success.validTill}` : ''}</div>
                  <div><strong>Date:</strong> {success.joinDate || new Date().toISOString().slice(0, 10)}</div>
                </div>
                {membershipId && (
                  <div style={{ textAlign: 'center' }}>
                    <QRCodeSvg value={membershipId} size={120} label="Scan QR for Verification" />
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #CBD5E1', marginTop: 16, paddingTop: 12, fontSize: 13, color: '#475569', lineHeight: 1.4 }}>
                <span>This is a computer-generated acknowledgement. Please complete fee payment as instructed by the foundation office.</span>
                <span><strong>Authorized Signatory</strong><br />GSDD Foundation</span>
              </div>
            </section>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
              <Link href="/member/dashboard/" className="button button-blue">
                Go to Member Dashboard <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/id-card/" className="button button-outline">
                <CreditCard size={16} aria-hidden="true" /> Download / Renew ID Card
              </Link>
              <button type="button" className="button button-outline" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" /> Print Receipt
              </button>
            </div>
            <p style={{ textAlign: 'center', fontSize: 13, marginTop: 14 }}>
              <Link href="/member/login/" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>Sign in to the Member Portal</Link>
            </p>
          </div>
        ) : (
          <form onSubmit={openReview} noValidate={false}>
            <Section en="Personal Information" hi="व्यक्तिगत जानकारी">
              <div className="member-form-grid">
                <div className="member-form-group">
                  <label htmlFor="reg-name">Full Name * <span className="reg-label-hi">पूरा नाम</span></label>
                  <input id="reg-name" type="text" name="name" required placeholder="Enter full name" value={formData.name} onChange={handleChange} autoComplete="name" />
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-father">Father / Husband Name * <span className="reg-label-hi">पिता / पति का नाम</span></label>
                  <input id="reg-father" type="text" name="fatherSpouse" required placeholder="Father or Husband name" value={formData.fatherSpouse} onChange={handleChange} />
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-phone">Mobile Number * <span className="reg-label-hi">मोबाइल नंबर</span></label>
                  <div style={{ position: 'relative' }}>
                    <span aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 13, fontWeight: 600, color: '#64748b', pointerEvents: 'none' }}>+91</span>
                    <input id="reg-phone" type="tel" name="phone" required placeholder="10-digit mobile number" value={formData.phone} onChange={handleChange} autoComplete="tel" style={{ paddingLeft: 48 }} />
                  </div>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-email">Email Address * <span className="reg-label-hi">ईमेल पता</span></label>
                  <input id="reg-email" type="email" name="email" required placeholder="you@example.com" value={formData.email} onChange={handleChange} autoComplete="email" />
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-password">Password * <span className="reg-label-hi">पासवर्ड</span></label>
                  <div style={{ position: 'relative' }}>
                    <input id="reg-password" type={showPassword ? 'text' : 'password'} name="password" required placeholder="At least 8 characters" minLength={8} value={formData.password} onChange={handleChange} autoComplete="new-password" style={{ paddingRight: 42 }} />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 32, minHeight: 32 }}>
                      {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-confirm">Confirm Password * <span className="reg-label-hi">पासवर्ड की पुष्टि करें</span></label>
                  <div style={{ position: 'relative' }}>
                    <input id="reg-confirm" type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" required minLength={8} placeholder="Re-enter password" value={formData.confirmPassword} onChange={handleChange} autoComplete="new-password" style={{ paddingRight: 42 }} />
                    <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 32, minHeight: 32 }}>
                      {showConfirmPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </div>
                  {passwordMismatch && <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: '#B91C1C', lineHeight: 1.4 }}>Passwords do not match.</span>}
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-dob">Date of Birth <span className="reg-label-hi">जन्म तिथि</span></label>
                  <input id="reg-dob" type="date" name="dob" value={formData.dob} onChange={handleChange} max={new Date().toISOString().slice(0, 10)} />
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-gender">Gender * <span className="reg-label-hi">लिंग</span></label>
                  <select id="reg-gender" name="gender" required value={formData.gender} onChange={handleChange}>
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-marital">Marital Status * <span className="reg-label-hi">वैवाहिक स्थिति</span></label>
                  <select id="reg-marital" name="maritalStatus" required value={formData.maritalStatus} onChange={handleChange}>
                    <option value="">Select marital status</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Widowed">Widowed</option>
                    <option value="Divorced">Divorced</option>
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-aadhaar">Aadhaar Number <span className="reg-label-opt">(optional)</span> <span className="reg-label-hi">आधार नंबर</span></label>
                  <input id="reg-aadhaar" type="text" inputMode="numeric" autoComplete="off" name="aadhaarNumber" placeholder="XXXX XXXX XXXX" value={formatAadhaar(formData.aadhaarNumber)} onChange={handleChange} />
                  {aadhaarDigits.length > 0 && aadhaarDigits.length !== 12 && (
                    <span role="alert" style={{ fontSize: 13, fontWeight: 600, color: '#B91C1C', lineHeight: 1.4 }}>Enter a 12-digit Aadhaar number, or leave it blank.</span>
                  )}
                </div>
              </div>
            </Section>

            <Section en="Demographic & Professional" hi="जनसांख्यिकीय एवं व्यावसायिक">
              <div className="member-form-grid">
                <div className="member-form-group">
                  <label htmlFor="reg-category">Category * <span className="reg-label-hi">श्रेणी</span></label>
                  <select id="reg-category" name="category" required value={formData.category} onChange={handleChange}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-blood">Blood Group <span className="reg-label-opt">(optional)</span> <span className="reg-label-hi">रक्त समूह</span></label>
                  <select id="reg-blood" name="bloodGroup" value={formData.bloodGroup} onChange={handleChange}>
                    <option value="">Select (Optional)</option>
                    {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-occupation">Occupation <span className="reg-label-hi">व्यवसाय</span></label>
                  <select id="reg-occupation" name="occupation" value={formData.occupation} onChange={handleChange}>
                    <option value="">Select Occupation</option>
                    {OCCUPATION_GROUPS.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>
            </Section>

            <Section en="Residential Address" hi="आवासीय पता">
              <div className="member-form-grid">
                <div className="member-form-group" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="reg-address">Address * <span className="reg-label-hi">पता</span></label>
                  <input id="reg-address" type="text" name="address" required placeholder="Village / Ward / Road / House Number" value={formData.address} onChange={handleChange} autoComplete="street-address" />
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-state">State * <span className="reg-label-hi">राज्य</span></label>
                  <select id="reg-state" name="state" required value={formData.state} onChange={handleChange}>
                    <option value="" disabled>Select State</option>
                    {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-district">District * <span className="reg-label-hi">जिला</span></label>
                  <select id="reg-district" name="district" required disabled={!formData.state} value={formData.district} onChange={handleChange}>
                    <option value="" disabled>{formData.state ? 'Select District' : 'Select State first'}</option>
                    {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="member-form-group">
                  <label htmlFor="reg-pincode">PIN Code * <span className="reg-label-hi">पिन कोड</span></label>
                  <input id="reg-pincode" type="text" inputMode="numeric" name="pincode" required maxLength={6} placeholder="Enter PIN code" value={formData.pincode} onChange={handleChange} autoComplete="postal-code" />
                </div>
              </div>
            </Section>

            <Section en="Profile Photo Upload" hi="प्रोफ़ाइल फोटो">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoPreview} alt="Profile photo preview" style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover', border: '3px solid #DBEAFE' }} />
                ) : (
                  <div aria-hidden="true" style={{ width: 96, height: 96, borderRadius: '50%', background: '#EFF6FF', color: '#2563EB', display: 'grid', placeItems: 'center', border: '2px dashed #93C5FD' }}>
                    <Camera size={30} />
                  </div>
                )}
                <div style={{ flex: '1 1 240px' }}>
                  <label htmlFor="reg-photo" style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', display: 'block', marginBottom: 6, textAlign: 'left' }}>Upload Profile Photo <span className="reg-label-opt">(optional)</span> <span className="reg-label-hi">प्रोफ़ाइल फोटो</span></label>
                  <input id="reg-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handlePhoto} />
                  <p style={{ fontSize: 13, color: '#475569', margin: '6px 0 0', lineHeight: 1.5 }}>JPG, PNG, WebP or GIF — up to 500 KB. You can also add or update your photo from your member profile after registration.</p>
                  {photoFile && <p style={{ fontSize: 13, color: '#15803D', margin: '4px 0 0', fontWeight: 700, lineHeight: 1.4 }}>{photoFile.name} selected</p>}
                  {photoError && <p role="alert" style={{ fontSize: 13, color: '#B91C1C', margin: '4px 0 0', fontWeight: 700, lineHeight: 1.4 }}>{photoError}</p>}
                </div>
              </div>
            </Section>

            <Section en="Select Designation" hi="पद का चयन">
              <div className="member-form-grid">
                <div className="member-form-group" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="reg-designation">Designation * <span className="reg-label-hi">पद</span></label>
                  <select id="reg-designation" name="designation" required value={formData.designation} onChange={handleChange}>
                    {designations.map((d) => (
                      <option key={d.id || d.title} value={d.title}>
                        {d.title} — Fee {money(d.feeRs)} ({validityLabel(d)})
                      </option>
                    ))}
                  </select>
                  {selectedDesignation && (
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#1E3A8A', lineHeight: 1.4 }}>
                      Membership Fee: {money(selectedDesignation.feeRs)} · Validity: {validityLabel(selectedDesignation)}
                      {selectedDesignation.renewalFeeRs ? ` · Renewal: ${money(selectedDesignation.renewalFeeRs)}` : ''}
                    </span>
                  )}
                </div>
              </div>
              <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, marginTop: 6 }}>
                <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setError(''); }} style={{ marginTop: 3 }} />
                <span>I agree to the Terms &amp; Conditions and confirm that the information provided is accurate.</span>
              </label>
            </Section>

            <button type="submit" className="button button-blue" style={{ width: '100%', padding: '12px' }}>
              <UserPlus size={18} aria-hidden="true" /> Preview &amp; Submit
            </button>

            <p style={{ textAlign: 'center', fontSize: '13px', color: 'var(--gsdd-text-muted)', marginTop: '16px' }}>
              Already a registered member?{' '}
              <Link href="/member/login/" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: '700' }}>
                Log in to Member Portal
              </Link>
            </p>
            <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, color: '#475569', marginTop: 6, lineHeight: 1.4 }}>
              <ShieldCheck size={14} aria-hidden="true" /> Your details are used only for membership administration.
            </p>
          </form>
        )}

        {showReview && !success && (
          <div
            role="dialog" aria-modal="true" aria-labelledby="reg-review-title"
            style={{ position: 'fixed', inset: 0, zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,21,47,0.72)', padding: 16 }}
            onClick={() => { if (!submitting) setShowReview(false); }}
          >
            <div
              style={{ width: 'min(640px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 22 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <h2 id="reg-review-title" style={{ margin: 0, fontSize: 18 }}>Review Your Information</h2>
                <button type="button" onClick={() => setShowReview(false)} disabled={submitting} aria-label="Close review" style={{ background: 'transparent', border: 0, cursor: 'pointer', minWidth: 36, minHeight: 36, display: 'grid', placeItems: 'center' }}>
                  <X size={17} aria-hidden="true" />
                </button>
              </div>
              <p style={{ fontSize: 13, color: '#475569', margin: '6px 0 14px', lineHeight: 1.4 }}>Please check every detail before confirming. जानकारी की समीक्षा करें।</p>

              {photoPreview && (
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoPreview} alt="Profile photo preview" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover', border: '2px solid #DBEAFE' }} />
                  <span style={{ fontSize: 13, fontWeight: 700 }}>Profile Photo selected{photoFile ? `: ${photoFile.name}` : ''}</span>
                </div>
              )}

              <div style={{ display: 'grid', gap: 0, fontSize: 13 }}>
                {reviewRows.map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '8px 0', borderBottom: '1px dashed #E2E8F0' }}>
                    <span style={{ color: '#64748B', fontWeight: 700 }}>{label}</span>
                    <span style={{ fontWeight: 600, textAlign: 'right' }}>{String(value)}</span>
                  </div>
                ))}
              </div>

              <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '10px 12px', marginTop: 14, fontSize: 13 }}>
                <strong>Membership Fee:</strong> {money(receiptFee)} — payable as instructed by the foundation after approval.
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                <button type="button" onClick={() => setShowReview(false)} disabled={submitting} className="button button-outline" style={{ flex: '1 1 180px' }}>
                  Edit Information
                </button>
                <button type="button" onClick={handleRegister} disabled={submitting} className="button button-blue" style={{ flex: '1 1 180px' }}>
                  {submitting ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
                  {submitting ? 'Submitting…' : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
