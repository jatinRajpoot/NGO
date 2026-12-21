'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookOpen, CalendarClock, CheckCircle2, Clock, Loader2, MapPin, Wallet, X } from 'lucide-react';
import DirectoryFilters from '../components/DirectoryFilters';
import PageHero from '../components/PageHero';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const TYPE_TABS = [
  { key: 'training', label: 'Training Programs', type: 'Training Program' },
  { key: 'skills', label: 'Skills Courses', type: 'Skills Course' },
];

const MODE_BADGE = {
  Online: '#dbeafe',
  Offline: '#dcfce7',
  Hybrid: '#fef3c7',
};

const EMPTY_FORM = {
  applicantName: '',
  phone: '',
  email: '',
  qualification: '',
  state: '',
  district: '',
  message: '',
};

function formatFee(feeRs) {
  const amount = Number(feeRs) || 0;
  return amount > 0 ? `₹${amount.toLocaleString('en-IN')}` : 'Free';
}

function formatDate(value) {
  if (!value) return 'Dates to be announced';
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function CareerGuidanceClient({ initialItems = null, initialTypeKey: serverTypeKey = null, initialTypeCounts = null }) {
  const searchParams = useSearchParams();
  const initialTypeKey = useMemo(() => {
    const raw = String(searchParams.get('type') || '').trim().toLowerCase();
    if (raw === 'skills' || raw === 'skills course' || raw === 'skills courses') return 'skills';
    return 'training';
  }, [searchParams]);

  const hasInitial = Array.isArray(initialItems);
  const [activeTypeKey, setActiveTypeKey] = useState(
    TYPE_TABS.some((t) => t.key === serverTypeKey) ? serverTypeKey : initialTypeKey
  );
  const [q, setQ] = useState('');
  const [programs, setPrograms] = useState(hasInitial ? initialItems : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [refreshing, setRefreshing] = useState(false);
  const didInitRef = useRef(false);
  const [loadErr, setLoadErr] = useState('');

  const [selectedProgram, setSelectedProgram] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const activeType = TYPE_TABS.find((t) => t.key === activeTypeKey) || TYPE_TABS[0];
  const formDistricts = useMemo(() => getDistrictsForState(form.state), [form.state]);

  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      if (hasInitial) return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ type: activeType.type });
      if (q.trim()) qs.set('q', q.trim());
      setRefreshing(true);
      fetch(`/api/career-guidance/?${qs.toString()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (cancelled) return;
          if (d.ok) {
            setPrograms(d.programs || []);
            setLoadErr('');
          } else {
            setLoadErr(d?.error || 'Could not load programs.');
          }
        })
        .catch(() => {
          if (!cancelled) setLoadErr('Unable to load programs right now. Please try again shortly.');
        })
        .finally(() => {
          if (!cancelled) { setLoading(false); setRefreshing(false); }
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeType, q]);

  useEffect(() => {
    if (!selectedProgram) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedProgram(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedProgram]);

  const submitApp = async (e) => {
    e.preventDefault();
    if (!selectedProgram) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/career-guidance/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programId: selectedProgram.id, ...form }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(data?.error || 'Could not submit enrolment application.');
        return;
      }
      setMsg(`Enrolment application submitted for ${selectedProgram.title}! Ref: ${data.application.id}. We will call you to confirm your seat.`);
      setSelectedProgram(null);
      setForm(EMPTY_FORM);
    } catch {
      setErr('Network error submitting application.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = { padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', fontSize: 14 };

  return (
    <>
      <style>{`.cg-program-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}@media(max-width:1023px){.cg-program-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:640px){.cg-program-grid{grid-template-columns:minmax(0,1fr)}}`}</style>
      <PageHero
        eyebrow="Career Guidance"
        title="Training programs & skills courses that lead to work."
        description="From community health worker training to computer basics, tailoring and Tally — explore structured Training Programs and job-ready Skills Courses, check fees and eligibility, and enrol online."
      />
      <section className="section-pad">
        <div className="container">
          {msg && (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, padding: 14, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
              <CheckCircle2 size={18} aria-hidden="true" /> {msg}
            </div>
          )}

          <DirectoryFilters
            chips={TYPE_TABS.map((tab) => ({
              key: tab.key,
              label: tab.label,
              count: initialTypeCounts && typeof initialTypeCounts[tab.key] === 'number'
                ? initialTypeCounts[tab.key]
                : (tab.key === activeTypeKey ? programs.length : undefined),
            }))}
            activeKey={activeTypeKey}
            onSelect={setActiveTypeKey}
            chipsLabel="Career guidance types"
            search={{
              label: 'Search programs',
              placeholder: 'Course name, category, place…',
              value: q,
              onChange: (e) => setQ(e.target.value),
              type: 'search',
            }}
            selects={[]}
            resultText={loading && programs.length === 0 ? 'Loading programs…' : `${programs.length} program${programs.length === 1 ? '' : 's'}${refreshing ? ' · Updating…' : ''}`}
            hasActiveFilters={Boolean(q.trim())}
            onClear={() => setQ('')}
          />

          {loadErr && (
            <div role="alert" style={{ marginBottom: 20, padding: 14, borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
              {loadErr}
            </div>
          )}

          {loading && programs.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center' }} aria-live="polite"><Loader2 size={24} className="spin" aria-label="Loading programs" /></div>
          ) : programs.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: '#fff', border: '1px solid #e6e2d8', textAlign: 'center', color: '#475569', fontSize: 14 }}>
              No {activeType.label.toLowerCase()} match these filters yet. Please try another keyword or check the other tab.
            </div>
          ) : (
            <div aria-busy={refreshing} className="cg-program-grid" style={{ opacity: refreshing ? 0.55 : 1, transition: 'opacity 0.15s' }}>
              {programs.map((program) => {
                const syllabus = Array.isArray(program.syllabus) ? program.syllabus : [];
                return (
                  <article key={program.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, height: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ padding: '4px 10px', borderRadius: 999, background: MODE_BADGE[program.mode] || '#f1f5f9', color: '#1e293b', fontSize: 11, fontWeight: 700 }}>
                        {program.mode}
                      </span>
                      <span style={{ padding: '4px 10px', borderRadius: 999, background: program.status === 'Upcoming' ? '#fef3c7' : '#dcfce7', color: '#92400e', fontSize: 11, fontWeight: 700 }}>
                        {program.status}
                      </span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <BookOpen size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: '#64748b' }} /> {program.title}
                    </h2>
                    {program.category && <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#84641d', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{program.category}</p>}
                    {program.description && <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{program.description}</p>}
                    <div style={{ display: 'grid', gap: 5, fontSize: 12, color: '#475569' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Clock size={14} aria-hidden="true" /> Duration: {program.duration || 'To be announced'}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Wallet size={14} aria-hidden="true" /> Fee: <strong style={{ color: '#0b1a30' }}>{formatFee(program.feeRs)}</strong></span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CalendarClock size={14} aria-hidden="true" /> Starts: {formatDate(program.startDate)}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} aria-hidden="true" /> {program.location || [program.district, program.state].filter(Boolean).join(', ')}</span>
                    </div>
                    {program.eligibility && (
                      <p style={{ margin: 0, fontSize: 12, color: '#334155' }}><strong>Eligibility:</strong> {program.eligibility}</p>
                    )}
                    {syllabus.length > 0 && (
                      <div>
                        <h3 style={{ margin: '0 0 5px', fontSize: 12 }}>Syllabus Highlights</h3>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#475569', display: 'grid', gap: 3 }}>
                          {syllabus.slice(0, 4).map((item) => (<li key={item}>{item}</li>))}
                          {syllabus.length > 4 && <li>and {syllabus.length - 4} more topics…</li>}
                        </ul>
                      </div>
                    )}
                    <button
                      type="button"
                      className="button button-blue"
                      style={{ marginTop: 'auto', justifyContent: 'center' }}
                      onClick={() => { setErr(''); setSelectedProgram(program); setForm(EMPTY_FORM); }}
                    >
                      Enroll / Apply Now
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {selectedProgram && (
            <div role="dialog" aria-modal="true" aria-labelledby="enroll-modal-title" style={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,21,47,0.7)', padding: 16, overflowY: 'auto' }} onClick={() => setSelectedProgram(null)}>
              <form onSubmit={submitApp} style={{ width: 'min(520px, 100%)', background: '#fff', borderRadius: 12, padding: 22, display: 'grid', gap: 10, margin: 'auto' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 id="enroll-modal-title" style={{ margin: 0, fontSize: 17 }}>Enroll: {selectedProgram.title}</h2>
                  <button type="button" onClick={() => setSelectedProgram(null)} aria-label="Close enrolment form" style={{ background: 'transparent', border: 0, cursor: 'pointer', minWidth: 36, minHeight: 36, display: 'grid', placeItems: 'center' }}><X size={16} aria-hidden="true" /></button>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                  {selectedProgram.mode} · {selectedProgram.duration} · Fee: {formatFee(selectedProgram.feeRs)} · Starts {formatDate(selectedProgram.startDate)}
                </p>
                {err && <div role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>{err}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
                  <input required aria-label="Applicant Name" placeholder="Applicant Name *" value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} style={inputStyle} />
                  <input required aria-label="Mobile Number" placeholder="Mobile Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
                  <input type="email" aria-label="Email Address" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} />
                  <input aria-label="Qualification" placeholder="Qualification (e.g. Class 12)" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
                  <select aria-label="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value, district: '' })} style={inputStyle}>
                    <option value="">Select State</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select aria-label="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} disabled={!form.state} style={{ ...inputStyle, opacity: form.state ? 1 : 0.6 }}>
                    <option value="">{form.state ? 'Select District' : 'Select State first'}</option>
                    {formDistricts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <textarea rows={3} aria-label="Message" placeholder="Anything we should know? (optional)" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} style={inputStyle} />
                <button type="submit" disabled={busy} className="button button-blue" style={{ justifyContent: 'center' }}>
                  {busy ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} Submit Enrolment Application
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
