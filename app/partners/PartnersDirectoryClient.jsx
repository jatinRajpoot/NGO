'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Building, CheckCircle2, Globe, Handshake, Loader2, Mail, MapPin, Phone, X } from 'lucide-react';
import DirectoryFilters from '../components/DirectoryFilters';
import PageHero from '../components/PageHero';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const PARTNER_CATEGORIES = [
  'NGO to NGO',
  'NGO to School',
  'NGO to Coaching',
  'NGO to College',
  'NGO to Hospital',
  'NGO to Farmer',
  'NGO to CSR Company',
  'Franchise',
  'DSA',
  'Affiliate',
];

// Disciplined 4-token editorial badge palette, matching the healthcare
// partners' rectangular (6px radius) badge style. Tokens live in
// public-pages.css as .partner-badge-navy / -emerald / -slate / -teal.
const CATEGORY_BADGE_TOKENS = {
  'NGO to NGO': 'navy',
  'NGO to School': 'emerald',
  'NGO to Coaching': 'emerald',
  'NGO to College': 'emerald',
  'NGO to Hospital': 'navy',
  'NGO to Farmer': 'emerald',
  'NGO to CSR Company': 'navy',
  Franchise: 'slate',
  DSA: 'slate',
  Affiliate: 'slate',
};

function partnerBadgeToken(category) {
  if (CATEGORY_BADGE_TOKENS[category]) return CATEGORY_BADGE_TOKENS[category];
  const value = String(category || '').toLowerCase();
  if (/franchise|dsa|affiliate|corporate/.test(value)) return 'slate';
  if (/school|college|coach|education|farmer|farm|agriculture/.test(value)) return 'emerald';
  if (/healthcare|clinic|community|media|other/.test(value)) return 'teal';
  if (/hospital|ngo|csr|government|civic/.test(value)) return 'navy';
  return 'slate';
}

const EMPTY_FORM = {
  organizationName: '',
  contactPerson: '',
  category: PARTNER_CATEGORIES[0],
  phone: '',
  email: '',
  state: '',
  district: '',
  address: '',
  website: '',
  description: '',
};

export default function PartnersDirectoryClient({ initialPartners = null, initialAllPartners = null, initialCategory: serverCategory = null }) {
  const searchParams = useSearchParams();
  const initialCategory = useMemo(() => {
    const raw = String(searchParams.get('category') || '').trim();
    return PARTNER_CATEGORIES.includes(raw) ? raw : 'all';
  }, [searchParams]);

  const hasInitial = Array.isArray(initialPartners);
  const [category, setCategory] = useState(
    serverCategory === 'all' || PARTNER_CATEGORIES.includes(serverCategory) ? serverCategory : initialCategory
  );
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [q, setQ] = useState('');
  const [partners, setPartners] = useState(hasInitial ? initialPartners : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [refreshing, setRefreshing] = useState(false);
  const didInitRef = useRef(false);
  const categoryCounts = useMemo(() => {
    const source = Array.isArray(initialAllPartners) ? initialAllPartners : partners;
    const map = { all: source.length };
    source.forEach((p) => { map[p.category] = (map[p.category] || 0) + 1; });
    return map;
  }, [initialAllPartners, partners]);
  const [loadErr, setLoadErr] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const districts = useMemo(() => getDistrictsForState(state), [state]);
  const formDistricts = useMemo(() => getDistrictsForState(form.state), [form.state]);

  useEffect(() => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      if (hasInitial) return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      const qs = new URLSearchParams();
      if (category && category !== 'all') qs.set('category', category);
      if (state) qs.set('state', state);
      if (district) qs.set('district', district);
      if (q.trim()) qs.set('q', q.trim());
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      setRefreshing(true);
      fetch(`/api/partners/${suffix}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (cancelled) return;
          if (d.ok) {
            setPartners(d.partners || []);
            setLoadErr('');
          } else {
            setLoadErr(d?.error || 'Could not load partners.');
          }
        })
        .catch(() => {
          if (!cancelled) setLoadErr('Unable to load partners right now. Please try again shortly.');
        })
        .finally(() => {
          if (!cancelled) { setLoading(false); setRefreshing(false); }
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, state, district, q]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const submitApp = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/partners/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErr(data?.error || 'Could not submit partnership application.');
        return;
      }
      setMsg(
        `Partnership application submitted for ${data.partner.organizationName}! Your Partner Code is ${data.partner.partnerCode}. Our team will verify and activate it shortly.`
      );
      setModalOpen(false);
      setForm(EMPTY_FORM);
    } catch {
      setErr('Network error submitting application.');
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = { padding: 10, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', fontSize: 14 };

  function clearFilters() {
    setCategory('all');
    setState('');
    setDistrict('');
    setQ('');
  }

  const chips = [
    { key: 'all', label: 'All Partners', count: categoryCounts.all || 0 },
    ...PARTNER_CATEGORIES.map((cat) => ({ key: cat, label: cat, count: categoryCounts[cat] || 0 })),
  ];
  const hasActiveFilters = category !== 'all' || Boolean(state) || Boolean(district) || Boolean(q.trim());

  return (
    <>
      <PageHero
        eyebrow="Our Partner Directory"
        title="Partners across schools, hospitals, colleges & communities."
        description="Explore NGO-to-NGO collaborations, school and college partners, hospital tie-ups, farmer collectives, CSR companies, and our Franchise, DSA and Affiliate network. Filter by category, state and district — or become a partner yourself."
      />
      <section className="section-pad">
        <div className="container">
          {msg && (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, padding: 14, borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 13 }}>
              <CheckCircle2 size={18} aria-hidden="true" /> {msg}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="button button-blue"
                onClick={() => { setErr(''); setModalOpen(true); }}
              >
                <Handshake size={15} aria-hidden="true" /> Become a Partner / Apply for Franchise-DSA-Affiliate
              </button>
              <Link href="/partner/login/" className="button" style={{ background: '#fff', border: '1px solid #cbd5e1', color: '#0b1a30' }}>
                Partner Login
              </Link>
            </div>
          </div>

          <DirectoryFilters
            chips={chips}
            activeKey={category}
            onSelect={setCategory}
            chipsLabel="Partner categories"
            search={{
              label: 'Search partners',
              placeholder: 'Organisation, contact person, partner code…',
              value: q,
              onChange: (e) => setQ(e.target.value),
            }}
            selects={[
              {
                id: 'partners-state',
                label: 'State',
                value: state,
                onChange: (e) => { setState(e.target.value); setDistrict(''); },
                placeholderOption: { value: '', label: 'All States' },
                options: INDIAN_STATES.map((s) => ({ value: s, label: s })),
              },
              {
                id: 'partners-district',
                label: 'District',
                value: district,
                onChange: (e) => setDistrict(e.target.value),
                disabled: !state,
                waiting: !state,
                waitingLabel: 'Select a state to filter districts',
                placeholderOption: { value: '', label: 'All Districts' },
                hint: !state ? 'Choose a State first to pick a district.' : undefined,
                hintId: !state ? 'partners-district-hint' : undefined,
                options: districts.map((d) => ({ value: d, label: d })),
              },
            ]}
            resultText={loading && partners.length === 0 ? 'Loading partners…' : `Showing ${partners.length} of ${categoryCounts.all || partners.length} partners${refreshing ? ' · Updating…' : ''}`}
            hasActiveFilters={hasActiveFilters}
            onClear={clearFilters}
          />

          {loadErr && (
            <div role="alert" style={{ marginBottom: 20, padding: 14, borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13 }}>
              {loadErr}
            </div>
          )}

          {loading && partners.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center' }} aria-live="polite"><Loader2 size={24} className="spin" aria-label="Loading partners" /></div>
          ) : partners.length === 0 ? (
            <div style={{ padding: 32, borderRadius: 12, background: '#fff', border: '1px solid #e6e2d8', textAlign: 'center', color: '#475569', fontSize: 14 }}>
              No active partners match these filters yet. Try another category, state or district — or{' '}
              <button type="button" onClick={() => { setErr(''); setModalOpen(true); }} style={{ background: 'none', border: 0, color: '#1d4ed8', fontWeight: 700, cursor: 'pointer', fontSize: 14, padding: 0, textDecoration: 'underline' }}>
                become our first partner here
              </button>
              .
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
              {partners.map((p) => (
                <article key={p.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, height: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <span className={`partner-category-badge partner-badge-${partnerBadgeToken(p.category)}`}>
                      {p.category}
                    </span>
                    <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>{p.partnerCode}</span>
                  </div>
                  <h2 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <Building size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: '#64748b' }} /> {p.organizationName}
                  </h2>
                  {p.description && <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{p.description}</p>}
                  <div style={{ fontSize: 12, color: '#64748b', display: 'grid', gap: 4 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={14} aria-hidden="true" /> {[p.district, p.state].filter(Boolean).join(', ') || 'Location to be confirmed'}
                    </span>
                    {p.contactPerson && <span>Contact: {p.contactPerson}</span>}
                    {p.address && <span>{p.address}</span>}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                    {p.phone && (
                      <a href={`tel:${p.phone}`} className="button button-blue" style={{ justifyContent: 'center', flex: '1 1 auto' }}>
                        <Phone size={14} aria-hidden="true" /> Call Partner
                      </a>
                    )}
                    {p.email && (
                      <a href={`mailto:${p.email}`} className="button" style={{ background: '#fff', border: '1px solid #cbd5e1', color: '#0b1a30', justifyContent: 'center', flex: '1 1 auto' }}>
                        <Mail size={14} aria-hidden="true" /> Email
                      </a>
                    )}
                    {p.website && (
                      <a href={p.website} target="_blank" rel="noopener noreferrer" className="button" style={{ background: '#fff', border: '1px solid #cbd5e1', color: '#0b1a30', justifyContent: 'center', flex: '1 1 auto' }}>
                        <Globe size={14} aria-hidden="true" /> Website
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {modalOpen && (
            <div role="dialog" aria-modal="true" aria-labelledby="partner-modal-title" style={{ position: 'fixed', inset: 0, zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(9,21,47,0.7)', padding: 16, overflowY: 'auto' }} onClick={() => setModalOpen(false)}>
              <form onSubmit={submitApp} style={{ width: 'min(560px, 100%)', background: '#fff', borderRadius: 12, padding: 22, display: 'grid', gap: 10, margin: 'auto' }} onClick={(e) => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 id="partner-modal-title" style={{ margin: 0, fontSize: 17 }}>Become a Partner</h2>
                  <button type="button" onClick={() => setModalOpen(false)} aria-label="Close application form" style={{ background: 'transparent', border: 0, cursor: 'pointer', minWidth: 36, minHeight: 36, display: 'grid', placeItems: 'center' }}><X size={16} aria-hidden="true" /></button>
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                  Apply for NGO collaboration, Franchise, DSA or Affiliate partnership. Already a partner?{' '}
                  <Link href="/partner/login/" style={{ color: '#1d4ed8', fontWeight: 700 }}>Login to the Partner Portal</Link>.
                </p>
                {err && <div role="alert" style={{ padding: 10, borderRadius: 8, background: '#fef2f2', color: '#991b1b', fontSize: 13 }}>{err}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 10 }}>
                  <input required aria-label="Organisation Name" placeholder="Organisation Name *" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} style={inputStyle} />
                  <input aria-label="Contact Person" placeholder="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} style={inputStyle} />
                </div>
                <select aria-label="Partner Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={inputStyle}>
                  {PARTNER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 10 }}>
                  <input required aria-label="Phone Number" placeholder="Phone Number *" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={inputStyle} />
                  <input type="email" aria-label="Email Address" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={inputStyle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 10 }}>
                  <select aria-label="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value, district: '' })} style={inputStyle}>
                    <option value="">Select State</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select aria-label="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} disabled={!form.state} style={form.state ? inputStyle : { ...inputStyle, background: '#f8fafc', border: '1px solid #cbd5e1', color: '#475569', opacity: 1 }}>
                    <option value="">{form.state ? 'Select District' : 'Select a state to filter districts'}</option>
                    {formDistricts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <input aria-label="Address" placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} style={inputStyle} />
                <input aria-label="Website" placeholder="Website (optional)" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} style={inputStyle} />
                <textarea rows={3} aria-label="About your organisation" placeholder="About your organisation / why you want to partner" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={inputStyle} />
                <button type="submit" disabled={busy} className="button button-blue" style={{ justifyContent: 'center' }}>
                  {busy ? <Loader2 size={15} className="spin" aria-hidden="true" /> : null} Submit Partner Application
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
