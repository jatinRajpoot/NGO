'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  GraduationCap, CheckCircle2, ShieldCheck, X, Loader2,
  Search, MapPin, Clock, Users, IndianRupee, Copy, Check, Award, Briefcase,
} from 'lucide-react';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const QUALIFICATIONS = [
  '10th Pass',
  '12th Pass',
  'Pursuing Graduation',
  'Graduate',
  'Pursuing Post-Graduation',
  'Post-Graduate',
  'Other',
];

function internshipType(item) {
  if (['Offline', 'Online', 'Hybrid'].includes(item?.type)) return item.type;
  if (item?.workMode === 'Remote') return 'Online';
  if (item?.workMode === 'Hybrid') return 'Hybrid';
  if (item?.workMode === 'Office') return 'Offline';
  return 'Offline';
}

function seatsLeftOf(item) {
  if (Number.isFinite(Number(item?.seatsLeft))) return Math.max(0, Number(item.seatsLeft));
  const seats = Number(item?.seats);
  const applied = Number(item?.applicationsCount ?? item?.applications);
  if (Number.isFinite(seats) && Number.isFinite(applied) && (item.applicationsCount !== undefined || item.applications !== undefined)) {
    return Math.max(0, seats - applied);
  }
  return Number.isFinite(seats) ? seats : null;
}

const inputStyle = { padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', boxSizing: 'border-box' };

export default function PublicInternshipsBoard({ initialInternships = [] }) {
  const [internships] = useState(Array.isArray(initialInternships) ? initialInternships : []);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [modalStep, setModalStep] = useState('form'); // 'form' | 'done'
  const [submittedApp, setSubmittedApp] = useState(null);
  const [copied, setCopied] = useState(false);
  const appIdInputRef = useRef(null);
  const [form, setForm] = useState({
    applicantName: '', email: '', phone: '', qualification: '',
    state: 'Bihar', district: 'Araria', address: '', motivation: '',
  });
  const [busy, setBusy] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  const categories = useMemo(() => {
    const values = internships
      .map((item) => item.category || item.department || '')
      .filter(Boolean);
    return [...new Set(values)];
  }, [internships]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return internships.filter((item) => {
      if (categoryFilter !== 'All' && (item.category || item.department || '') !== categoryFilter) return false;
      if (typeFilter !== 'All' && internshipType(item) !== typeFilter) return false;
      if (q) {
        const haystack = `${item.title || ''} ${item.description || ''} ${item.city || ''} ${item.state || ''} ${item.category || ''} ${item.department || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [internships, search, categoryFilter, typeFilter]);

  const applicationsTotal = useMemo(() => {
    const values = internships
      .map((item) => Number(item.applicationsCount ?? item.applications))
      .filter((n) => Number.isFinite(n));
    return values.length > 0 ? values.reduce((sum, n) => sum + n, 0) : null;
  }, [internships]);

  const certificatesIssued = useMemo(() => {
    const values = internships
      .map((item) => Number(item.certificatesIssued))
      .filter((n) => Number.isFinite(n));
    return values.length > 0 ? values.reduce((sum, n) => sum + n, 0) : null;
  }, [internships]);

  const districts = getDistrictsForState(form.state);

  function openApply(item) {
    setSelected(item);
    setModalStep('form');
    setSubmittedApp(null);
    setCopied(false);
    setErrorMsg('');
    setForm({
      applicantName: '', email: '', phone: '', qualification: '',
      state: 'Bihar', district: 'Araria', address: '', motivation: '',
    });
  }

  function closeModal() {
    if (modalStep === 'done' && submittedApp) {
      setSuccessMsg(`Application submitted for ${selected?.title || 'the internship'}! Application ID: ${submittedApp.id || ''}`);
    }
    setSelected(null);
    setModalStep('form');
    setSubmittedApp(null);
    setCopied(false);
  }

  function handleStateChange(value) {
    const nextDistricts = getDistrictsForState(value);
    setForm((prev) => ({ ...prev, state: value, district: nextDistricts[0] || '' }));
  }

  async function copyApplicationId() {
    const id = submittedApp?.id || '';
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
    } catch {
      appIdInputRef.current?.select?.();
      setCopied(false);
    }
  }

  const handleApply = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/public/internships/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          internshipId: selected.id,
          applicantName: form.applicantName,
          email: form.email,
          phone: form.phone,
          qualification: form.qualification,
          city: form.district,
          state: form.state,
          district: form.district,
          address: form.address,
          motivation: form.motivation,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErrorMsg(data?.error || 'Could not submit internship application.');
        return;
      }
      setSubmittedApp(data.application);
      setModalStep('done');
      setCopied(false);
    } catch {
      setErrorMsg('Network error submitting application.');
    } finally {
      setBusy(false);
    }
  };

  const feeAmount = Number(selected?.fee);
  const hasFee = Number.isFinite(feeAmount) && feeAmount > 0;

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 14, marginBottom: 20 }}>
        <div style={{ background: '#0F2044', color: '#fff', borderRadius: 12, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', opacity: 0.9 }}><Briefcase size={15} aria-hidden="true" /> Open Positions</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6 }}>{internships.length}</div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>Internships currently open for applications</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e6e2d8', borderRadius: 12, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569' }}><GraduationCap size={15} aria-hidden="true" /> Applications</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, color: '#0F172A' }}>{applicationsTotal === null ? '—' : applicationsTotal}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>Applications received across open tracks</div>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e6e2d8', borderRadius: 12, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#475569' }}><Award size={15} aria-hidden="true" /> Certificates Issued</div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 6, color: '#0F172A' }}>{certificatesIssued === null ? '—' : certificatesIssued}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>Verified completion certificates issued</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 22 }}>Available Internships</h2>
        <Link href="/internships/verify-certificate/" className="button button-outline">
          <ShieldCheck size={16} aria-hidden="true" /> Verify Internship Certificate
        </Link>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20, background: '#fff', border: '1px solid #e6e2d8', borderRadius: 12, padding: 14 }}>
        <div style={{ flex: '1 1 240px', position: 'relative' }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
          <input
            aria-label="Search internships"
            placeholder="Search internships..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: 34 }}
          />
        </div>
        <select aria-label="Category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ flex: '1 1 180px', ...inputStyle }}>
          <option value="All">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ flex: '1 1 160px', ...inputStyle }}>
          <option value="All">All</option>
          <option value="Offline">Offline</option>
          <option value="Online">Online</option>
          <option value="Hybrid">Hybrid</option>
        </select>
      </div>

      {successMsg && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, padding: 14, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
          <CheckCircle2 size={18} aria-hidden="true" /> {successMsg}
        </div>
      )}

      {internships.length === 0 ? (
        <div style={{ padding: 28, borderRadius: 12, background: '#fff', border: '1px solid #e6e2d8', textAlign: 'center', color: '#475569', fontSize: 14 }}>
          No internships are open right now. Please check back soon.
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ padding: 28, borderRadius: 12, background: '#fff', border: '1px solid #e6e2d8', textAlign: 'center', color: '#475569', fontSize: 14 }}>
          <p style={{ margin: '0 0 12px' }}>No internships match your filters.</p>
          <button type="button" className="button button-outline" onClick={() => { setSearch(''); setCategoryFilter('All'); setTypeFilter('All'); }}>Clear Filters</button>
        </div>
      ) : (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
        {filtered.map((item) => {
          const type = internshipType(item);
          const category = item.category || item.department || '';
          const stipendText = item.stipendLabel || (item.stipend === 'Yes' ? (item.stipendAmount || 'Paid') : 'Unpaid');
          const seatsLeft = seatsLeftOf(item);
          const fee = Number(item.fee);
          const hasItemFee = Number.isFinite(fee) && fee > 0;
          const closed = seatsLeft !== null && seatsLeft <= 0;
          const location = [item.city, item.state].filter(Boolean).join(', ');
          return (
            <article key={item.id} style={{ background: '#fff', border: '1px solid #e6e2d8', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {category && <span style={{ padding: '4px 10px', borderRadius: 999, background: '#F3E8FF', color: '#6B21A8', fontSize: 11, fontWeight: 700 }}>{category}</span>}
                  <span style={{ padding: '4px 10px', borderRadius: 999, background: '#dbeafe', color: '#1e3a8a', fontSize: 11, fontWeight: 700 }}>{type}</span>
                  {hasItemFee && <span style={{ padding: '4px 10px', borderRadius: 999, background: '#FEF3C7', color: '#92400E', fontSize: 11, fontWeight: 700 }}>Fee ₹{fee.toLocaleString('en-IN')}</span>}
                </div>
                <span style={{ padding: '4px 10px', borderRadius: 999, background: '#dcfce7', color: '#15803d', fontSize: 11, fontWeight: 700 }}>{item.status}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 18 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{item.description}</p>
              <div style={{ fontSize: 12, color: '#64748b', display: 'grid', gap: 5 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Clock size={13} aria-hidden="true" /><span><strong>Duration:</strong> {item.duration || '—'}{item.workingHours ? ` · ${item.workingHours}` : ''}</span></div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><MapPin size={13} aria-hidden="true" /><span><strong>Location:</strong> {location || type}</span></div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><IndianRupee size={13} aria-hidden="true" /><span><strong>Stipend:</strong> {stipendText}</span></div>
                <div><strong>Qualification:</strong> {item.minQualification || '—'}</div>
                {item.workingHours && <div><strong>Working Hours:</strong> {item.workingHours}</div>}
                {item.language && <div><strong>Language:</strong> {item.language}</div>}
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Users size={13} aria-hidden="true" /><span><strong>Seats Left:</strong> {closed ? 'Closed' : (seatsLeft === null ? (item.seats ?? '—') : seatsLeft)}{item.seats !== undefined && seatsLeft !== null && !closed ? ` of ${item.seats}` : ''}</span></div>
                {hasItemFee && <div><strong>Application Fee:</strong> ₹{fee.toLocaleString('en-IN')}</div>}
              </div>
              <button type="button" disabled={closed} className="button button-blue" style={{ marginTop: 'auto', justifyContent: 'center', opacity: closed ? 0.55 : 1 }} onClick={() => openApply(item)}>
                <GraduationCap size={16} aria-hidden="true" /> {closed ? 'Applications Closed' : 'Apply Now'}
              </button>
            </article>
          );
        })}
      </div>
      )}

      {selected && (
        <div role="dialog" aria-modal="true" aria-labelledby="internship-modal-title" style={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,21,47,0.7)', padding: 16 }} onClick={closeModal}>
          <div style={{ width: 'min(520px, 100%)', maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 22 }} onClick={(e) => e.stopPropagation()}>
            {modalStep === 'done' && submittedApp ? (
              <div style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
                <div style={{ display: 'grid', placeItems: 'center', width: 56, height: 56, borderRadius: '50%', background: '#DCFCE7', color: '#15803D', margin: '0 auto' }}>
                  <CheckCircle2 size={30} aria-hidden="true" />
                </div>
                <h2 id="internship-modal-title" style={{ margin: 0, fontSize: 19 }}>Application Submitted Successfully!</h2>
                <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
                  Your application for <strong>{submittedApp.internshipTitle || selected.title}</strong> has been received. Please save your Application ID to track or verify your certificate later.
                </p>
                <div style={{ textAlign: 'left', display: 'grid', gap: 6 }}>
                  <label htmlFor="app-id-field" style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>Application ID</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input id="app-id-field" ref={appIdInputRef} readOnly value={submittedApp.id || ''} style={{ ...inputStyle, fontFamily: 'monospace', fontWeight: 700 }} />
                    <button type="button" className="button button-outline" onClick={copyApplicationId} style={{ whiteSpace: 'nowrap' }}>
                      {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  {copied && <span style={{ fontSize: 12, color: '#15803D', fontWeight: 700 }}>Application ID copied.</span>}
                </div>
                {hasFee && <p style={{ margin: 0, fontSize: 12, color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '9px 11px', textAlign: 'left' }}>Application fee of ₹{feeAmount.toLocaleString('en-IN')} applies to this internship. Payment instructions will be shared by the foundation office.</p>}
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#334155', textAlign: 'left', display: 'grid', gap: 4 }}>
                  <li>Wait for the foundation team to review your application.</li>
                  <li>Use your Application ID on the certificate verification page to check its status.</li>
                  <li>Your certificate ID will be shared once your completion certificate is approved.</li>
                </ul>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Link href="/internships/verify-certificate/" className="button button-outline">
                    <ShieldCheck size={15} aria-hidden="true" /> Verify Certificate
                  </Link>
                  <button type="button" className="button button-blue" onClick={closeModal}>Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleApply} style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <h2 id="internship-modal-title" style={{ margin: 0, fontSize: 17 }}>Apply for Internship</h2>
                    <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>{selected.title}</p>
                  </div>
                  <button type="button" onClick={closeModal} aria-label="Close application modal" style={{ background: 'transparent', border: 0, cursor: 'pointer', minWidth: 36, minHeight: 36, display: 'grid', placeItems: 'center' }}><X size={16} aria-hidden="true" /></button>
                </div>
                {hasFee ? (
                  <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
                    <strong>Application Fee: ₹{feeAmount.toLocaleString('en-IN')}</strong> — payable as per foundation instructions shared after submission.
                  </div>
                ) : feeAmount === 0 ? (
                  <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', color: '#166534', borderRadius: 8, padding: '10px 12px', fontSize: 13 }}>
                    There is no application fee for this internship.
                  </div>
                ) : null}
                {errorMsg && <div role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>{errorMsg}</div>}
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-name" style={{ fontSize: 12, fontWeight: 700 }}>Full Name *</label>
                  <input id="int-name" required aria-label="Full Name" placeholder="Full Name *" value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} style={inputStyle} autoComplete="name" />
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-email" style={{ fontSize: 12, fontWeight: 700 }}>Email Address *</label>
                  <input id="int-email" required type="email" aria-label="Email Address" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} autoComplete="email" />
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-phone" style={{ fontSize: 12, fontWeight: 700 }}>Mobile Number *</label>
                  <input id="int-phone" required aria-label="Mobile Number" placeholder="Mobile Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} autoComplete="tel" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <label htmlFor="int-state" style={{ fontSize: 12, fontWeight: 700 }}>State *</label>
                    <select id="int-state" required aria-label="State" value={form.state} onChange={(e) => handleStateChange(e.target.value)} style={inputStyle}>
                      <option value="" disabled>Select State</option>
                      {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <label htmlFor="int-district" style={{ fontSize: 12, fontWeight: 700 }}>District *</label>
                    <select id="int-district" required aria-label="District" disabled={!form.state} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} style={inputStyle}>
                      <option value="" disabled>{form.state ? 'Select District' : 'Select State first'}</option>
                      {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-address" style={{ fontSize: 12, fontWeight: 700 }}>Address</label>
                  <input id="int-address" aria-label="Address" placeholder="Village / Ward / Road / House Number" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} style={inputStyle} autoComplete="street-address" />
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-qualification" style={{ fontSize: 12, fontWeight: 700 }}>Qualification *</label>
                  <select id="int-qualification" required aria-label="Qualification" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} style={inputStyle}>
                    <option value="" disabled>Select Qualification</option>
                    {QUALIFICATIONS.map((q) => <option key={q} value={q}>{q}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label htmlFor="int-motivation" style={{ fontSize: 12, fontWeight: 700 }}>Why do you want to join? (Optional)</label>
                  <textarea id="int-motivation" aria-label="Why do you want to join?" rows={3} placeholder="Tell us briefly why you would like to join this internship…" value={form.motivation} onChange={(e) => setForm({ ...form, motivation: e.target.value })} style={inputStyle} />
                </div>
                <button type="submit" disabled={busy} className="button button-blue" style={{ justifyContent: 'center' }}>
                  {busy ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} Submit Internship Application
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
