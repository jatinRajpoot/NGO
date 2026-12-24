'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Briefcase, CheckCircle2, Loader2, MapPin, X } from 'lucide-react';
import DirectoryFilters from '../components/DirectoryFilters';
import PageHero from '../components/PageHero';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const TIER_TABS = [
  { key: 'all', label: 'All Jobs', tier: null },
  { key: 'state', label: 'State Coordinator', tier: 'State Coordinator' },
  { key: 'district', label: 'District Coordinator', tier: 'District Coordinator' },
  { key: 'block', label: 'Block Coordinator', tier: 'Block Coordinator' },
  { key: 'panchayat', label: 'Panchayat Coordinator', tier: 'Panchayat Coordinator' },
];

const ROLE_CARDS = {
  'State Coordinator': {
    level: 'State Level',
    summary: 'State Coordinators lead programme delivery across an entire state — setting targets, mentoring district teams, and representing GSDD with government departments and partner organisations.',
    responsibilities: [
      'Plan and review district-level programme targets',
      'Mentor District Coordinators and resolve escalations',
      'Coordinate with government departments and partner NGOs',
    ],
    eligibility: [
      'Graduate or above with 3+ years of field/programme experience',
      'Strong Hindi/English communication and report-writing skills',
      'Willingness to travel across districts in the state',
      'Experience leading a team is preferred',
    ],
  },
  'District Coordinator': {
    level: 'District Level',
    summary: 'District Coordinators run day-to-day programme operations in a district, supervising Block and Panchayat Coordinators, volunteers and partner institutions.',
    responsibilities: [
      'Supervise Block Coordinators and field volunteers',
      'Coordinate school, hospital and CSR partner activities',
      'Monitor enrolment and submit weekly reports',
    ],
    eligibility: [
      'Graduate with 1–3 years of NGO/field coordination experience',
      'Based in or willing to relocate to the posting district',
      'Basic computer skills and smartphone-based reporting',
      'Two-wheeler / local travel ability preferred',
    ],
  },
  'Block Coordinator': {
    level: 'Block Level',
    summary: 'Block Coordinators are the operational backbone at block level — coordinating with panchayats, schools and community groups and ensuring activities actually reach households.',
    responsibilities: [
      'Coordinate activities across panchayats in the block',
      'Support Panchayat Coordinators and volunteers',
      'Verify beneficiaries and report progress to District Coordinator',
    ],
    eligibility: [
      'Class 12 pass or above; local candidates preferred',
      'Familiar with the block’s villages, schools and panchayats',
      'Comfortable with community meetings and field visits',
      'Basic mobile reporting (WhatsApp/forms) ability',
    ],
  },
  'Panchayat Coordinator': {
    level: 'Panchayat / Village Level',
    summary: 'Panchayat Coordinators work closest to the community — mobilising households, supporting volunteers, and making sure every eligible family knows about and accesses GSDD programmes.',
    responsibilities: [
      'Mobilise households for camps and enrolment drives',
      'Maintain beneficiary and volunteer lists',
      'Support surveys, health camps and documentation help',
    ],
    eligibility: [
      'Class 10 pass or above; resident of the same panchayat preferred',
      'Trusted local presence with good community relations',
      'Able to conduct door-to-door visits and group meetings',
      'Basic literacy for maintaining simple registers',
    ],
  },
};

function classifyJob(job) {
  // Title first: it carries the posting's primary tier. Body text routinely
  // mentions other tiers ("Block Coordinator reports to the District
  // Coordinator"), so description/location are only a fallback. Within a
  // source, State is checked before District, and District before Block.
  const title = String(job.title || '').toLowerCase();
  if (title.includes('state')) return 'State Coordinator';
  if (title.includes('district')) return 'District Coordinator';
  if (title.includes('block')) return 'Block Coordinator';
  if (title.includes('panchayat')) return 'Panchayat Coordinator';
  const hay = `${job.description || ''} ${job.location || ''} ${job.jobType || ''}`.toLowerCase();
  if (hay.includes('state')) return 'State Coordinator';
  if (hay.includes('district')) return 'District Coordinator';
  if (hay.includes('block')) return 'Block Coordinator';
  if (hay.includes('panchayat')) return 'Panchayat Coordinator';
  return 'General / Office';
}

const EMPTY_FORM = { name: '', email: '', phone: '', state: '', district: '', experience: '', coverNote: '' };

export default function JobsPortalClient({ initialJobs = null, initialTierKey: serverTierKey = null }) {
  const searchParams = useSearchParams();
  const initialTierKey = useMemo(() => {
    const raw = String(searchParams.get('tier') || 'all').trim().toLowerCase();
    return TIER_TABS.some((t) => t.key === raw) ? raw : 'all';
  }, [searchParams]);

  const hasInitial = Array.isArray(initialJobs);
  const [activeTierKey, setActiveTierKey] = useState(
    TIER_TABS.some((t) => t.key === serverTierKey) ? serverTierKey : initialTierKey
  );
  const [jobs, setJobs] = useState(hasInitial ? initialJobs : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [refreshing, setRefreshing] = useState(false);
  const didInitRef = useRef(false);
  const [loadErr, setLoadErr] = useState('');
  const [q, setQ] = useState('');

  const [applyContext, setApplyContext] = useState(null); // { tierLabel, jobId }
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const activeTier = TIER_TABS.find((t) => t.key === activeTierKey) || TIER_TABS[0];
  const formDistricts = useMemo(() => getDistrictsForState(form.state), [form.state]);

  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      if (hasInitial) return undefined;
    }
    setRefreshing(true);
    fetch('/api/public/jobs/', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setJobs(d.jobs || []);
        else setLoadErr(d?.error || 'Could not load job openings.');
      })
      .catch(() => setLoadErr('Unable to load job openings right now. Please try again shortly.'))
      .finally(() => { setLoading(false); setRefreshing(false); });
  }, []);

  useEffect(() => {
    if (!applyContext) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setApplyContext(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [applyContext]);

  const jobsWithTier = useMemo(() => jobs.map((job) => ({ ...job, tier: classifyJob(job) })), [jobs]);

  const visibleJobs = useMemo(() => {
    const query = q.trim().toLowerCase();
    return jobsWithTier.filter((job) => {
      if (activeTier.tier && job.tier !== activeTier.tier) return false;
      if (query && !`${job.title} ${job.description} ${job.location} ${job.jobType} ${job.tier}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [jobsWithTier, activeTier, q]);

  function openApply(tierLabel, preferredJobId) {
    const match = preferredJobId
      ? jobsWithTier.find((j) => j.id === preferredJobId)
      : jobsWithTier.find((j) => j.tier === tierLabel);
    setErr('');
    setApplyContext({ tierLabel, jobId: match ? match.id : (jobsWithTier[0]?.id || '') });
    setForm(EMPTY_FORM);
  }

  const submitApp = async (e) => {
    e.preventDefault();
    if (!applyContext) return;
    setBusy(true);
    setErr('');
    const locationNote = [form.district, form.state].filter(Boolean).join(', ');
    const coverNote = [
      `Applying for: ${applyContext.tierLabel}`,
      locationNote ? `Preferred posting location: ${locationNote}` : '',
      form.coverNote,
    ].filter(Boolean).join('\n');
    try {
      const res = await fetch('/api/public/jobs/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: applyContext.jobId,
          name: form.name,
          email: form.email,
          phone: form.phone,
          experience: form.experience,
          coverNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(data?.error || 'Could not submit application.');
        return;
      }
      setMsg(`Application submitted for ${applyContext.tierLabel}! Ref: ${data.application.id}. Our team will contact you shortly.`);
      setApplyContext(null);
      setForm(EMPTY_FORM);
    } catch {
      setErr('Network error submitting application.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = { padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', fontSize: 14 };

  function renderRoleCard(tierLabel) {
    const role = ROLE_CARDS[tierLabel];
    if (!role) return null;
    const tierJobs = jobsWithTier.filter((j) => j.tier === tierLabel);
    const liveCount = tierJobs.length;
    return (
      <article key={tierLabel} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, height: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ padding: '4px 10px', borderRadius: 6, background: '#EBF5EF', border: '1px solid #C4DFCE', color: '#135139', fontSize: 11, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap' }}>{role.level}</span>
          {liveCount > 0 ? (
            <span style={{ padding: '4px 10px', borderRadius: 999, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 11, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap' }}>{liveCount} Live Opening{liveCount === 1 ? '' : 's'}</span>
          ) : (
            <span style={{ padding: '4px 10px', borderRadius: 999, background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', fontSize: 11, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'nowrap' }}>Talent Pool · No Live Role</span>
          )}
        </div>
        <h3 style={{ margin: 0, fontSize: 18, lineHeight: 1.25 }}>{tierLabel}</h3>
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#475569' }}>{role.summary}</p>
        <div>
          <h4 style={{ margin: '0 0 5px', fontSize: 13 }}>Key Responsibilities</h4>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.55, color: '#334155', display: 'grid', gap: 4 }}>
            {role.responsibilities.slice(0, 3).map((r) => (<li key={r}>{r}</li>))}
          </ul>
        </div>
        <div>
          <h4 style={{ margin: '0 0 5px', fontSize: 13 }}>Eligibility</h4>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, lineHeight: 1.55, color: '#334155', display: 'grid', gap: 4 }}>
            {role.eligibility.map((r) => (<li key={r}>{r}</li>))}
          </ul>
        </div>
        {liveCount > 0 ? (
          <button
            type="button"
            className="button button-blue"
            style={{ marginTop: 'auto', width: '100%', justifyContent: 'center', background: '#0f2957', borderColor: '#0f2957', color: '#ffffff' }}
            onClick={() => openApply(tierLabel)}
          >
            <Briefcase size={15} aria-hidden="true" /> Apply for {tierLabel} →
          </button>
        ) : (
          <button
            type="button"
            className="button"
            style={{ marginTop: 'auto', width: '100%', justifyContent: 'center', background: '#ffffff', color: '#0f2957', border: '1.5px solid #cbd5e1' }}
            onClick={() => openApply(tierLabel)}
          >
            Register Interest →
          </button>
        )}
      </article>
    );
  }

  const roleTiersToShow = activeTier.tier ? [activeTier.tier] : Object.keys(ROLE_CARDS);

  return (
    <>
      <style>{`.jobs-live-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:20px;max-width:100%}@media(max-width:430px){.jobs-live-grid{grid-template-columns:minmax(0,1fr)}}`}</style>
      <PageHero
        eyebrow="Jobs Portal"
        title="Coordinator careers, from village to state."
        description="Join GSDD Foundation as a State, District, Block or Panchayat Coordinator. Browse live openings matched to each level, read exactly what the role involves, and apply in minutes."
      />
      <section className="section-pad">
        <div className="container">
          {msg && (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, padding: 14, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
              <CheckCircle2 size={18} aria-hidden="true" /> {msg}
            </div>
          )}

          <DirectoryFilters
            chips={TIER_TABS.map((tab) => ({
              key: tab.key,
              label: tab.label,
              count: tab.key === 'all' ? jobsWithTier.length : jobsWithTier.filter((job) => job.tier === tab.tier).length,
            }))}
            activeKey={activeTierKey}
            onSelect={setActiveTierKey}
            chipsLabel="Job coordinator tiers"
            search={{
              label: 'Search openings',
              placeholder: 'Title, location, keyword…',
              value: q,
              onChange: (e) => setQ(e.target.value),
            }}
            selects={[]}
            resultText={`Showing ${visibleJobs.length} of ${jobsWithTier.length} job openings`}
            hasActiveFilters={activeTierKey !== 'all' || Boolean(q.trim())}
            onClear={() => { setActiveTierKey('all'); setQ(''); }}
          />

          {loadErr && (
            <div role="alert" style={{ marginBottom: 20, padding: 14, borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
              {loadErr}
            </div>
          )}

          <h2 style={{ fontSize: 20, margin: '0 0 14px' }}>
            {activeTier.tier ? `${activeTier.label} — Role & Live Openings` : 'Coordinator Roles at Every Level'}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: activeTier.tier ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 16, marginBottom: 24 }}>
            {roleTiersToShow.map((tierLabel) => renderRoleCard(tierLabel))}
          </div>

          <h2 style={{ fontSize: 20, margin: '0 0 14px' }}>
            {activeTier.tier ? `Live Openings — ${activeTier.label}` : 'All Live Job Openings'}
            {refreshing && !loading ? <span style={{ fontSize: 12, color: '#64748b', marginLeft: 10 }}>Updating…</span> : null}
          </h2>

          {loading && jobs.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center' }} aria-live="polite"><Loader2 size={24} className="spin" aria-label="Loading job openings" /></div>
          ) : visibleJobs.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: '#fff', border: '1px solid #e6e2d8', textAlign: 'center', color: '#475569', fontSize: 14 }}>
              {activeTier.tier
                ? `No specific live posting for ${activeTier.label} right now. You can still apply against a general coordinator opening using the role card above, or check back soon.`
                : 'No open positions are listed at the moment. Please check back soon or explore the coordinator roles above.'}
            </div>
          ) : (
            <div className="jobs-live-grid">
              {visibleJobs.map((job) => (
                <article key={job.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, height: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ padding: '4px 10px', borderRadius: 999, background: '#EBF5EF', color: '#135139', fontSize: 11, fontWeight: 700 }}>{job.jobType}</span>
                    <span style={{ padding: '4px 10px', borderRadius: 999, background: '#fef3c7', color: '#92400e', fontSize: 11, fontWeight: 700 }}>{job.tier}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 17 }}>{job.title}</h3>
                  <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{job.description}</p>
                  <div style={{ fontSize: 12, color: '#64748b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={14} aria-hidden="true" /> {job.location}
                    <span aria-hidden="true">·</span>
                    <span>Exp: {job.experience}</span>
                  </div>
                  <button type="button" className="button button-blue" style={{ marginTop: 'auto', justifyContent: 'center' }} onClick={() => openApply(job.tier, job.id)}>
                    <Briefcase size={15} aria-hidden="true" /> Apply for Position
                  </button>
                </article>
              ))}
            </div>
          )}

          {applyContext && (
            <div role="dialog" aria-modal="true" aria-labelledby="job-apply-title" style={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,21,47,0.7)', padding: 16, overflowY: 'auto' }} onClick={() => setApplyContext(null)}>
              <form onSubmit={submitApp} style={{ width: 'min(520px, 100%)', background: '#fff', borderRadius: 12, padding: 22, display: 'grid', gap: 10, margin: 'auto' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 id="job-apply-title" style={{ margin: 0, fontSize: 17 }}>Apply: {applyContext.tierLabel}</h2>
                  <button type="button" onClick={() => setApplyContext(null)} aria-label="Close application form" style={{ background: 'transparent', border: 0, cursor: 'pointer', minWidth: 36, minHeight: 36, display: 'grid', placeItems: 'center' }}><X size={16} aria-hidden="true" /></button>
                </div>
                {err && <div role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>{err}</div>}
                {jobsWithTier.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>
                    There are no live job postings open right now. Please check back soon, or reach out via the Contact page to register your interest.
                  </p>
                ) : (
                  <>
                    <label style={{ display: 'grid', gap: 5, fontSize: 12, fontWeight: 700, color: '#334155' }}>
                      Job Opening
                      <select aria-label="Job Opening" value={applyContext.jobId} onChange={(e) => setApplyContext({ ...applyContext, jobId: e.target.value })} style={inputStyle}>
                        {jobsWithTier.map((job) => (
                          <option key={job.id} value={job.id}>{job.title} ({job.tier}) — {job.location}</option>
                        ))}
                      </select>
                    </label>
                    <input required aria-label="Full Name" placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={inputStyle} />
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
                      <input required type="email" aria-label="Email Address" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} />
                      <input required aria-label="Mobile Number" placeholder="Mobile Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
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
                    <input aria-label="Relevant Experience" placeholder="Relevant Experience (Years)" value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} style={inputStyle} />
                    <textarea rows={3} aria-label="Short Cover Note" placeholder="Short Cover Note — why are you a good fit for this coordinator role?" value={form.coverNote} onChange={(e) => setForm({ ...form, coverNote: e.target.value })} style={inputStyle} />
                    <button type="submit" disabled={busy || !applyContext.jobId} className="button button-blue" style={{ justifyContent: 'center' }}>
                      {busy ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} Submit Application
                    </button>
                  </>
                )}
              </form>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
