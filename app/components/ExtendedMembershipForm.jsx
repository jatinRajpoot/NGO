'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, ArrowRight, Eye, EyeOff, Camera, Printer, CreditCard } from 'lucide-react';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';
import QRCodeSvg from './QRCodeSvg';

const CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const OCCUPATION_GROUPS = [
  { label: 'Service', options: ['Government Service', 'Private Service', 'Teaching', 'Health Professional', 'Engineer', 'Advocate / Legal', 'Other Professional'] },
  { label: 'Work & Business', options: ['Business / Self-Employed', 'Agriculture', 'Labour / Daily Wage', 'Artisan / Crafts'] },
  { label: 'Other', options: ['Student', 'Homemaker', 'Retired', 'Unemployed', 'Other'] },
];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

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

function SectionHeader({ en, hi }) {
  return (
    <div style={{
      background: 'linear-gradient(135deg, #0f2044 0%, #1e3a8a 100%)',
      color: '#fff', padding: '9px 14px', borderRadius: '8px 8px 0 0',
      display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'baseline',
    }}>
      <strong style={{ fontSize: 13 }}>{en}</strong>
      <span style={{ fontSize: 11, opacity: 0.85 }}>{hi}</span>
    </div>
  );
}

function Section({ en, hi, children }) {
  return (
    <section style={{ border: '1px solid #dbe3ef', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
      <SectionHeader en={en} hi={hi} />
      <div style={{ padding: 14 }}>{children}</div>
    </section>
  );
}

const inputStyle = { padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', boxSizing: 'border-box' };

function Field({ label, htmlFor, children }) {
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <label htmlFor={htmlFor} style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>{label}</label>
      {children}
    </div>
  );
}

export default function ExtendedMembershipForm() {
  const [designations, setDesignations] = useState([]);
  const [step, setStep] = useState('edit'); // 'edit' | 'review' | 'done'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    mobile: '',
    fatherSpouse: '',
    dob: '',
    gender: 'Male',
    maritalStatus: 'Single',
    bloodGroup: 'O+',
    category: 'General',
    occupation: '',
    aadhaarNumber: '',
    address: '',
    pincode: '',
    state: 'Bihar',
    district: 'Araria',
    designation: 'General Member',
    membershipFee: 500,
    referralCode: '',
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/public/members/?view=designations', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.ok && Array.isArray(d.designations) && d.designations.length > 0) {
          const active = d.designations.filter((x) => x && x.title);
          setDesignations(active);
          setForm((prev) => {
            if (active.some((x) => x.title === prev.designation)) return prev;
            const first = active[0];
            return first ? { ...prev, designation: first.title, membershipFee: first.feeRs ?? 500 } : prev;
          });
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const districts = getDistrictsForState(form.state);
  const selectedDesignation = designations.find((x) => x.title === form.designation);
  const designationFee = selectedDesignation ? selectedDesignation.feeRs : form.membershipFee;
  const aadhaarDigits = String(form.aadhaarNumber || '').replace(/\D/g, '');
  const passwordMismatch = Boolean(form.confirmPassword) && form.password !== form.confirmPassword;

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleStateChange = (value) => {
    const nextDistricts = getDistrictsForState(value);
    setForm((prev) => ({ ...prev, state: value, district: nextDistricts[0] || '' }));
  };

  const handlePhoto = (e) => {
    const file = e.target.files?.[0] || null;
    setPhotoError('');
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    if (!file) {
      setPhoto(null);
      setPhotoPreview('');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setPhotoError('Profile photo must be 2 MB or smaller. Please choose a smaller image.');
      setPhoto(null);
      setPhotoPreview('');
      e.target.value = '';
      return;
    }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const submitFinal = async () => {
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      const payload = { ...form };
      delete payload.confirmPassword;
      payload.aadhaarNumber = aadhaarDigits;
      Object.entries(payload).forEach(([k, v]) => fd.append(k, String(v ?? '')));
      if (photo) fd.append('photo', photo);

      const res = await fetch('/api/public/members/', { method: 'POST', body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error || 'Could not submit application.');
        setStep('edit');
        return;
      }
      setCreated(data.member);
      setForm((previous) => ({ ...previous, password: '', confirmPassword: '' }));
      setStep('done');
    } catch {
      setError('Network error submitting membership.');
    } finally {
      setBusy(false);
    }
  };

  const reviewRows = [
    ['Full Name', form.name],
    ['Mobile Number', form.mobile],
    ['Email Address', form.email],
    ['Date of Birth', form.dob],
    ['Gender', form.gender],
    ['Marital Status', form.maritalStatus],
    ['Father / Husband Name', form.fatherSpouse],
    ['Aadhaar Number', aadhaarDigits ? `XXXX XXXX ${aadhaarDigits.slice(-4)}` : ''],
    ['Category', form.category],
    ['Blood Group', form.bloodGroup],
    ['Occupation', form.occupation],
    ['Address', form.address],
    ['District', form.district],
    ['State', form.state],
    ['PIN Code', form.pincode],
    ['Referral Code', form.referralCode],
    ['Designation', selectedDesignation ? `${selectedDesignation.title} — Fee ${money(selectedDesignation.feeRs)} (${validityLabel(selectedDesignation)})` : `${form.designation} (Fee: Rs. ${form.membershipFee})`],
  ].filter(([, value]) => value !== '' && value !== null && value !== undefined);

  if (step === 'done' && created) {
    const membershipId = created.regNo || created.id || '';
    return (
      <div style={{ padding: 26, background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 12, marginTop: 28 }}>
        <div style={{ textAlign: 'center' }}>
          <CheckCircle2 size={36} color="#059669" style={{ marginBottom: 8 }} aria-hidden="true" />
          <h2 style={{ margin: '0 0 6px' }}>Congratulations! Registration Successful</h2>
          <p style={{ margin: '0 0 6px', fontSize: 13 }}>Membership Application Submitted!</p>
          <p style={{ margin: '0 0 10px', fontSize: 13 }}>
            Membership ID: <strong>{membershipId}</strong>
          </p>
        </div>
        <div style={{ background: '#fff', border: '1px solid #dbe3ef', borderRadius: 8, padding: 14, fontSize: 13, marginBottom: 14 }}>
          <strong>Membership Benefits</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>
            <li>Digital Membership ID Card — download or renew from your profile</li>
            <li>Access to the Member Portal, activities and community projects</li>
            <li>Official fee receipts and membership certificates</li>
            <li>Event participation and foundation updates</li>
          </ul>
        </div>
        <section style={{ background: '#fff', border: '2px solid #0F172A', borderRadius: 8, padding: 18, marginBottom: 16 }} aria-label="Membership Receipt">
          <div style={{ textAlign: 'center', borderBottom: '2px solid #0F172A', paddingBottom: 10, marginBottom: 12 }}>
            <strong>Global Skills &amp; Digital Development Foundation</strong>
            <div style={{ fontSize: 12, color: '#64748B' }}>Membership Fee Receipt — GSDD Foundation</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
            <div style={{ flex: '1 1 240px', fontSize: 13, display: 'grid', gap: 6 }}>
              <div><strong>Membership ID:</strong> {membershipId}</div>
              <div><strong>Member Name:</strong> {created.name || form.name}</div>
              <div><strong>Designation:</strong> {created.designation || form.designation}</div>
              <div><strong>Address:</strong> {[created.address || form.address, created.district || form.district, created.state || form.state].filter(Boolean).join(', ')}</div>
              <div><strong>Fee:</strong> {money(created.membershipFee ?? designationFee)} · <strong>Payment Status:</strong> {created.paymentStatus || 'Pending'}</div>
              <div><strong>Account Status:</strong> {created.accountStatus || 'Pending'}</div>
              <div><strong>Date:</strong> {created.joinedAt || new Date().toISOString().slice(0, 10)}</div>
            </div>
            {membershipId && (
              <div style={{ textAlign: 'center' }}>
                <QRCodeSvg value={membershipId} size={120} label="Scan QR for Verification" />
              </div>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTop: '1px solid #CBD5E1', marginTop: 14, paddingTop: 10, fontSize: 12, color: '#475569' }}>
            <span>Please complete the membership fee payment as instructed by the foundation office.</span>
            <span><strong>Authorized Signatory</strong><br />GSDD Foundation</span>
          </div>
        </section>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link href="/member/dashboard/" className="button button-blue">{created.accountStatus === 'Active' ? 'Sign in to your member account' : 'Sign in after administrator approval'} <ArrowRight size={15} aria-hidden="true" /></Link>
          <Link href="/id-card/" className="button button-outline"><CreditCard size={15} aria-hidden="true" /> Download / Renew ID Card</Link>
          <button type="button" className="button button-outline" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print Receipt</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 32, padding: 24, background: '#fff', border: '1px solid #cbd5e1', borderRadius: 12 }}>
      <h2 style={{ margin: '0 0 6px', fontSize: 20 }}>Apply For Full Digital Membership (With Referral &amp; Photo)</h2>
      <p style={{ margin: '0 0 4px', fontSize: 13, color: '#64748b' }}>
        Complete demographics, Aadhaar verification, designation selection, optional member referral code, and review before submission.
      </p>
      <p style={{ margin: '0 0 16px', fontSize: 12, color: '#64748b' }}>सदस्यता आवेदन — Membership Application</p>

      {error && (
        <div role="alert" style={{ marginBottom: 12, padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>
          {error}
        </div>
      )}

      {step === 'edit' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!agreed) {
              setError('Please accept the Membership Terms before continuing.');
              return;
            }
            if (passwordMismatch) {
              setError('Passwords do not match.');
              return;
            }
            if (aadhaarDigits && aadhaarDigits.length !== 12) {
              setError('Enter a 12-digit Aadhaar number, or leave it blank.');
              return;
            }
            if (form.pincode && !/^\d{6}$/.test(form.pincode)) {
              setError('Enter a valid 6-digit PIN code, or leave it blank.');
              return;
            }
            if (photoError) {
              setError(photoError);
              return;
            }
            setError('');
            setStep('review');
          }}
          style={{ display: 'grid', gap: 14 }}
        >
          <Section en="Personal Information" hi="व्यक्तिगत जानकारी">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10 }}>
              <Field label="Full Name *" htmlFor="ext-name">
                <input id="ext-name" required aria-label="Full Name" placeholder="Full Name *" value={form.name} onChange={(e) => setField('name', e.target.value)} style={inputStyle} autoComplete="name" />
              </Field>
              <Field label="Mobile Number *" htmlFor="ext-mobile">
                <input id="ext-mobile" required aria-label="Mobile Number" placeholder="Mobile Number *" value={form.mobile} onChange={(e) => setField('mobile', e.target.value)} style={inputStyle} autoComplete="tel" />
              </Field>
              <Field label="Email Address *" htmlFor="ext-email">
                <input id="ext-email" required type="email" aria-label="Email Address" placeholder="Email Address *" value={form.email} onChange={(e) => setField('email', e.target.value)} style={inputStyle} autoComplete="email" />
              </Field>
              <Field label="Father / Husband Name" htmlFor="ext-father">
                <input id="ext-father" aria-label="Father / Husband Name" placeholder="Father / Husband Name" value={form.fatherSpouse} onChange={(e) => setField('fatherSpouse', e.target.value)} style={inputStyle} />
              </Field>
              <Field label="Password *" htmlFor="ext-password">
                <div style={{ position: 'relative' }}>
                  <input id="ext-password" required type={showPassword ? 'text' : 'password'} aria-label="Password (at least 8 characters)" autoComplete="new-password" minLength={8} maxLength={1024} placeholder="Password (at least 8 characters) *" value={form.password} onChange={(e) => setField('password', e.target.value)} style={{ ...inputStyle, paddingRight: 40 }} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 32, minHeight: 32 }}>
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
              </Field>
              <Field label="Confirm Password" htmlFor="ext-confirm">
                <div style={{ position: 'relative' }}>
                  <input id="ext-confirm" type={showConfirmPassword ? 'text' : 'password'} aria-label="Confirm Password" autoComplete="new-password" placeholder="Confirm Password" value={form.confirmPassword} onChange={(e) => setField('confirmPassword', e.target.value)} style={{ ...inputStyle, paddingRight: 40 }} />
                  <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} style={{ position: 'absolute', right: 5, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0, cursor: 'pointer', display: 'grid', placeItems: 'center', minWidth: 32, minHeight: 32 }}>
                    {showConfirmPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
                {passwordMismatch && <span role="alert" style={{ fontSize: 11, fontWeight: 600, color: '#B91C1C' }}>Passwords do not match.</span>}
              </Field>
              <Field label="Date of Birth" htmlFor="ext-dob">
                <input id="ext-dob" type="date" aria-label="Date of Birth" value={form.dob} onChange={(e) => setField('dob', e.target.value)} max={new Date().toISOString().slice(0, 10)} style={inputStyle} />
              </Field>
              <Field label="Aadhaar Number (Optional)" htmlFor="ext-aadhaar">
                <input id="ext-aadhaar" aria-label="Aadhaar Number" inputMode="numeric" autoComplete="off" placeholder="Aadhaar Number (Optional)" value={formatAadhaar(form.aadhaarNumber)} onChange={(e) => setField('aadhaarNumber', e.target.value.replace(/\D/g, '').slice(0, 12))} style={inputStyle} />
                {aadhaarDigits.length > 0 && aadhaarDigits.length !== 12 && <span role="alert" style={{ fontSize: 11, fontWeight: 600, color: '#B91C1C' }}>Enter a 12-digit Aadhaar number, or leave it blank.</span>}
              </Field>
              <Field label="Referral Code (Optional)" htmlFor="ext-referral">
                <input id="ext-referral" aria-label="Referral Code (Optional)" placeholder="Referral Code (Optional)" value={form.referralCode} onChange={(e) => setField('referralCode', e.target.value.toUpperCase())} style={inputStyle} />
              </Field>
            </div>
          </Section>

          <Section en="Demographic & Professional" hi="जनसांख्यिकीय एवं व्यावसायिक">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10 }}>
              <Field label="Gender" htmlFor="ext-gender">
                <select id="ext-gender" aria-label="Gender" value={form.gender} onChange={(e) => setField('gender', e.target.value)} style={inputStyle}><option>Male</option><option>Female</option><option>Other</option></select>
              </Field>
              <Field label="Marital Status" htmlFor="ext-marital">
                <select id="ext-marital" aria-label="Marital Status" value={form.maritalStatus} onChange={(e) => setField('maritalStatus', e.target.value)} style={inputStyle}><option>Single</option><option>Married</option><option>Widowed</option><option>Divorced</option></select>
              </Field>
              <Field label="Category" htmlFor="ext-category">
                <select id="ext-category" aria-label="Category" value={form.category} onChange={(e) => setField('category', e.target.value)} style={inputStyle}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Blood Group (Optional)" htmlFor="ext-blood">
                <select id="ext-blood" aria-label="Blood Group" value={form.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)} style={inputStyle}>
                  <option value="">Select (Optional)</option>
                  {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Occupation" htmlFor="ext-occupation">
                <select id="ext-occupation" aria-label="Occupation" value={form.occupation} onChange={(e) => setField('occupation', e.target.value)} style={inputStyle}>
                  <option value="">Select Occupation</option>
                  {OCCUPATION_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>
          </Section>

          <Section en="Residential Address" hi="आवासीय पता">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 10 }}>
              <Field label="Residential Address" htmlFor="ext-address">
                <input id="ext-address" aria-label="Residential Address" placeholder="Village / Ward / Road / House Number" value={form.address} onChange={(e) => setField('address', e.target.value)} style={inputStyle} autoComplete="street-address" />
              </Field>
              <Field label="State *" htmlFor="ext-state">
                <select id="ext-state" required aria-label="State" value={form.state} onChange={(e) => handleStateChange(e.target.value)} style={inputStyle}>
                  <option value="" disabled>Select State</option>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="District *" htmlFor="ext-district">
                <select id="ext-district" required aria-label="District" disabled={!form.state} value={form.district} onChange={(e) => setField('district', e.target.value)} style={inputStyle}>
                  <option value="" disabled>{form.state ? 'Select District' : 'Select State first'}</option>
                  {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </Field>
              <Field label="PIN Code" htmlFor="ext-pincode">
                <input id="ext-pincode" aria-label="PIN Code" inputMode="numeric" placeholder="PIN Code" maxLength={6} value={form.pincode} onChange={(e) => setField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))} style={inputStyle} autoComplete="postal-code" />
              </Field>
            </div>
          </Section>

          <Section en="Profile Photo Upload" hi="प्रोफ़ाइल फोटो">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="Profile photo preview" style={{ width: 84, height: 84, borderRadius: '50%', objectFit: 'cover', border: '3px solid #DBEAFE' }} />
              ) : (
                <div aria-hidden="true" style={{ width: 84, height: 84, borderRadius: '50%', background: '#EFF6FF', color: '#2563EB', display: 'grid', placeItems: 'center', border: '2px dashed #93C5FD' }}>
                  <Camera size={26} />
                </div>
              )}
              <div style={{ flex: '1 1 220px' }}>
                <label htmlFor="ext-member-photo" style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Profile Photo (JPG/PNG/WebP &le; 2 MB)</label>
                <input id="ext-member-photo" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={handlePhoto} />
                {photo && <p style={{ fontSize: 12, color: '#15803D', fontWeight: 700, margin: '4px 0 0' }}>{photo.name} selected</p>}
                {photoError && <p role="alert" style={{ fontSize: 12, color: '#B91C1C', fontWeight: 700, margin: '4px 0 0' }}>{photoError}</p>}
              </div>
            </div>
          </Section>

          <Section en="Select Designation" hi="पद का चयन">
            <div style={{ display: 'grid', gap: 8 }}>
              <Field label="Membership Designation *" htmlFor="ext-designation">
                <select
                  id="ext-designation"
                  required
                  aria-label="Membership Designation"
                  value={form.designation}
                  onChange={(e) => {
                    const d = designations.find((x) => x.title === e.target.value);
                    setForm((prev) => ({ ...prev, designation: e.target.value, membershipFee: d ? d.feeRs : prev.membershipFee }));
                  }}
                  style={inputStyle}
                >
                  {designations.length > 0 ? (
                    designations.map((d) => <option key={d.id} value={d.title}>{d.title} — Fee {money(d.feeRs)} ({validityLabel(d)})</option>)
                  ) : (
                    <option value="General Member">General Member — Fee ₹500 (1 Year)</option>
                  )}
                </select>
              </Field>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#1E3A8A' }}>
                Membership Fee: {money(designationFee)}
                {selectedDesignation ? ` · Validity: ${validityLabel(selectedDesignation)}` : ' · Validity: 1 Year'}
                {selectedDesignation?.renewalFeeRs ? ` · Renewal: ${money(selectedDesignation.renewalFeeRs)}` : ''}
              </p>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 12 }}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              I confirm that my details are accurate and agree to the GSDD Foundation membership code of conduct.
            </label>
          </Section>

          <button type="submit" className="button button-blue" style={{ justifySelf: 'start' }}>
            Review Application <ArrowRight size={15} aria-hidden="true" />
          </button>
        </form>
      ) : (
        <div style={{ border: '1px solid #dbe3ef', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #0f2044 0%, #1e3a8a 100%)', color: '#fff', padding: '11px 16px', display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'baseline' }}>
            <strong style={{ fontSize: 15 }}>Review Your Information</strong>
            <span style={{ fontSize: 12, opacity: 0.85 }}>जानकारी की समीक्षा करें</span>
          </div>
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            {photoPreview && (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoPreview} alt="Profile photo preview" style={{ width: 60, height: 60, borderRadius: '50%', objectFit: 'cover', border: '2px solid #DBEAFE' }} />
                <span style={{ fontSize: 13, fontWeight: 700 }}>Profile Photo selected{photo ? `: ${photo.name}` : ''}</span>
              </div>
            )}
            <div style={{ display: 'grid', gap: 0, fontSize: 13 }}>
              {reviewRows.map(([label, value]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '7px 0', borderBottom: '1px dashed #E2E8F0' }}>
                  <span style={{ color: '#64748B', fontWeight: 700 }}>{label}</span>
                  <span style={{ fontWeight: 600, textAlign: 'right' }}>{String(value)}</span>
                </div>
              ))}
            </div>
            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
              <strong>Membership Fee:</strong> {money(designationFee)} — payable as instructed by the foundation after approval.
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setStep('edit')} disabled={busy} style={{ padding: '9px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff' }}>Edit Details</button>
              <button type="button" disabled={busy} onClick={submitFinal} className="button button-blue">
                {busy ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} Confirm &amp; Submit Application
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
