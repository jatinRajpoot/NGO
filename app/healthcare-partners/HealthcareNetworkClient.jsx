'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgePercent,
  Building2,
  CalendarDays,
  Clock,
  Eye,
  FlaskConical,
  LayoutGrid,
  Loader2,
  MapPin,
  Phone,
  Pill,
  Stethoscope,
  User,
  X,
} from 'lucide-react';
import DirectoryFilters from '../components/DirectoryFilters';
import { INDIAN_STATES, getDistrictsForState } from '../lib/geo-data';

const CATEGORY_ICONS = {
  'Partner Hospitals': Building2,
  'Partner Clinics': Stethoscope,
  'Diagnostic & Pathology Labs': FlaskConical,
  'Partner Medical Stores / Pharmacies': Pill,
  'Doctors & Specialists': User,
  'Eye & Dental Care': Eye,
};

const inputStyle = {
  width: '100%', minHeight: 42, padding: '9px 10px', color: 'var(--gsdd-text-body)',
  background: '#fff', border: '1px solid #CCD3DD', borderRadius: 5, fontSize: 14,
};
const labelStyle = { display: 'grid', gap: 5, color: 'var(--gsdd-text-body)', fontSize: 12, fontWeight: 700 };

async function fetchPartners(params, signal) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v && v !== 'all') qs.set(k, v); });
  const res = await fetch(`/api/healthcare/partners/?${qs.toString()}`, { cache: 'no-store', signal });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.partners) throw new Error(data?.error || 'Could not load partners.');
  return data;
}

export default function HealthcareNetworkClient({ initialPartners = null, initialCategories = null }) {
  const [category, setCategory] = useState('all');
  const [stateSel, setStateSel] = useState('');
  const [districtSel, setDistrictSel] = useState('');
  const [q, setQ] = useState('');
  const hasInitial = Array.isArray(initialPartners);
  const [partners, setPartners] = useState(hasInitial ? initialPartners : []);
  const [allPartners, setAllPartners] = useState(hasInitial ? initialPartners : []);
  const [categories, setCategories] = useState(
    Array.isArray(initialCategories) && initialCategories.length ? initialCategories : Object.keys(CATEGORY_ICONS)
  );
  const [loading, setLoading] = useState(!hasInitial);
  const [refreshing, setRefreshing] = useState(false);
  const didInitRef = useRef(false);
  const [error, setError] = useState('');
  const [bookingPartner, setBookingPartner] = useState(null);
  const [bookingForm, setBookingForm] = useState({ patientName: '', mobile: '', email: '', healthId: '', appointmentType: 'Physical Visit', preferredDate: '', preferredTimeSlot: '', notes: '' });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState('');
  const [bookingError, setBookingError] = useState('');
  const debounceRef = useRef(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const districts = useMemo(() => getDistrictsForState(stateSel), [stateSel]);
  const counts = useMemo(() => {
    const map = { all: allPartners.length };
    allPartners.forEach((p) => { map[p.category] = (map[p.category] || 0) + 1; });
    return map;
  }, [allPartners]);

  const loadAll = useCallback(async () => {
    try {
      const data = await fetchPartners({ category: 'all' });
      setAllPartners(data.partners || []);
      if (Array.isArray(data.categories) && data.categories.length) setCategories(data.categories);
    } catch {
      // Counts fall back to the filtered list below; directory errors surface there.
    }
  }, []);

  const loadFiltered = useCallback(async () => {
    if (!didInitRef.current) {
      didInitRef.current = true;
      if (hasInitial) return;
    }
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;
    setRefreshing(true);
    setError('');
    try {
      const data = await fetchPartners({ category, state: stateSel, district: districtSel, q: q.trim() }, controller.signal);
      if (reqId !== requestIdRef.current) return;
      setPartners(data.partners || []);
    } catch (err) {
      if (err?.name === 'AbortError' || reqId !== requestIdRef.current) return;
      setPartners([]);
      setError(err?.message || 'Could not load partners. Please try again.');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [category, stateSel, districtSel, q, hasInitial]);

  useEffect(() => () => { if (abortRef.current) abortRef.current.abort(); }, []);

  useEffect(() => { if (!hasInitial) loadAll(); }, [loadAll, hasInitial]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { loadFiltered(); }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [loadFiltered]);

  function clearFilters() {
    setCategory('all');
    setStateSel('');
    setDistrictSel('');
    setQ('');
  }

  function openBooking(partner) {
    setBookingPartner(partner);
    setBookingMsg('');
    setBookingError('');
    setBookingForm({ patientName: '', mobile: '', email: '', healthId: '', appointmentType: 'Physical Visit', preferredDate: '', preferredTimeSlot: '', notes: '' });
  }

  async function submitBooking(event) {
    event.preventDefault();
    setBookingError('');
    setBookingMsg('');
    if (!bookingForm.patientName.trim() || bookingForm.mobile.replace(/\D/g, '').length < 10 || !bookingForm.preferredDate) {
      setBookingError('Patient name, a valid 10-digit mobile, and a preferred date are required.');
      return;
    }
    setBookingBusy(true);
    try {
      const res = await fetch('/api/healthcare/appointments/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: bookingForm.patientName.trim(),
          mobile: bookingForm.mobile.trim(),
          email: bookingForm.email.trim(),
          healthId: bookingForm.healthId.trim().toUpperCase(),
          appointmentType: bookingForm.appointmentType,
          preferredDate: bookingForm.preferredDate,
          preferredTimeSlot: bookingForm.preferredTimeSlot,
          notes: [bookingForm.notes.trim(), bookingForm.preferredTimeSlot ? `Preferred time slot: ${bookingForm.preferredTimeSlot}` : ''].filter(Boolean).join('\n'),
          partnerId: bookingPartner.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Booking failed. Please try again.');
      setBookingMsg(`Appointment booked at ${bookingPartner.name} on ${bookingForm.preferredDate}. We will confirm on your mobile shortly.`);
      setBookingForm({ patientName: '', mobile: '', email: '', healthId: '', appointmentType: 'Physical Visit', preferredDate: '', preferredTimeSlot: '', notes: '' });
    } catch (err) {
      setBookingError(err?.message || 'Booking failed. Please try again.');
    } finally {
      setBookingBusy(false);
    }
  }

  const tabs = [{ id: 'all', label: 'All Partners' }, ...categories.map((c) => ({ id: c, label: c }))];
  const hasFilters = category !== 'all' || stateSel || districtSel || q.trim();
  const chips = tabs.map((t) => ({
    key: t.id,
    label: t.label,
    count: counts[t.id] || 0,
    icon: t.id === 'all' ? LayoutGrid : (CATEGORY_ICONS[t.id] || LayoutGrid),
  }));

  return (
    <div>
      <DirectoryFilters
        chips={chips}
        activeKey={category}
        onSelect={setCategory}
        chipsLabel="Partner categories"
        search={{
          label: 'Search',
          placeholder: 'Hospital, doctor, specialization…',
          value: q,
          onChange: (e) => setQ(e.target.value),
          type: 'text',
        }}
        selects={[
          {
            id: 'healthcare-state',
            label: 'State',
            value: stateSel,
            onChange: (e) => { setStateSel(e.target.value); setDistrictSel(''); },
            placeholderOption: { value: '', label: 'All States' },
            options: INDIAN_STATES.map((s) => ({ value: s, label: s })),
          },
          {
            id: 'healthcare-district',
            label: 'District',
            value: districtSel,
            onChange: (e) => setDistrictSel(e.target.value),
            disabled: !stateSel,
            waiting: !stateSel,
            waitingLabel: 'Select a state to filter districts',
            placeholderOption: { value: '', label: 'All Districts' },
            hint: !stateSel ? 'Choose a State above to pick a district.' : undefined,
            hintId: !stateSel ? 'district-select-hint' : undefined,
            options: districts.map((d) => ({ value: d, label: d })),
          },
        ]}
        resultText={`Showing ${partners.length} of ${allPartners.length} partners`}
        hasActiveFilters={Boolean(hasFilters)}
        onClear={clearFilters}
      />

      {loading && partners.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', color: '#64748B' }}><Loader2 size={26} className="spin-animation" aria-hidden="true" /> <span style={{ fontSize: 13 }}>Loading partner network…</span></div>
      ) : error ? (
        <div className="empty-state" role="alert">
          <span className="empty-state-rule" />
          <p className="eyebrow"><span /> Partner Network</p>
          <h2>Could not load partners.</h2>
          <p className="empty-state-description">{error}</p>
          <button type="button" className="button button-blue" onClick={() => loadFiltered()}>Try Again</button>
        </div>
      ) : partners.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-rule" />
          <p className="eyebrow"><span /> Partner Network</p>
          <h2>No partners found for these filters.</h2>
          <p className="empty-state-description">Try a different category, state or district — or clear the filters to see every GSDD partner centre.</p>
          <button type="button" className="button button-blue" onClick={clearFilters}>Clear Filters</button>
        </div>
      ) : (
        <div aria-busy={refreshing} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 18, opacity: refreshing ? 0.55 : 1, transition: 'opacity 0.15s' }}>
          {refreshing && <p style={{ gridColumn: '1 / -1', margin: 0, fontSize: 12, color: '#64748B' }}>Updating results…</p>}
          {partners.map((p) => {
            const Icon = CATEGORY_ICONS[p.category] || LayoutGrid;
            const phoneDigits = String(p.phone || '').replace(/\D/g, '');
            const telHref = phoneDigits.length === 10 ? `tel:+91${phoneDigits}` : `tel:${phoneDigits}`;
            const locationTag = [p.city || p.district, p.state].filter(Boolean).join(', ');
            const addressLine = [p.address, p.pincode].filter(Boolean).join(', ');
            return (
              <article key={p.id} className="healthcare-partner-card">
                <div className="hp-card-top">
                  <span className="hp-category-badge">
                    <Icon size={13} aria-hidden="true" /> {p.category}
                  </span>
                </div>
                {p.discountText && (
                  <div className="hp-benefit">
                    <BadgePercent size={14} aria-hidden="true" /> <span>{p.discountText}</span>
                  </div>
                )}
                <h3 className="hp-name">{p.name}</h3>
                {locationTag && (
                  <span className="hp-location">
                    <MapPin size={13} aria-hidden="true" /> {locationTag}
                  </span>
                )}
                {p.specialization && <p className="hp-spec">{p.specialization}</p>}
                <div className="hp-details">
                  {addressLine && (
                    <span className="hp-details-row">
                      <MapPin size={14} aria-hidden="true" />
                      <span>{addressLine}</span>
                    </span>
                  )}
                  {p.timings && (
                    <span className="hp-details-row">
                      <Clock size={14} aria-hidden="true" /> <span>{p.timings}</span>
                    </span>
                  )}
                </div>
                <div className="hp-actions">
                  {phoneDigits && (
                    <a href={telHref} className="hp-call-btn">
                      <Phone size={15} aria-hidden="true" /> Call Now
                    </a>
                  )}
                  <button type="button" className="hp-book-btn" onClick={() => openBooking(p)}>
                    <CalendarDays size={15} aria-hidden="true" /> Book Appointment
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {bookingPartner && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setBookingPartner(null)} role="dialog" aria-modal="true" aria-label={`Book appointment at ${bookingPartner.name}`}>
          <form onSubmit={submitBooking} onClick={(e) => e.stopPropagation()} style={{ width: 'min(520px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 4 }}>
              <div>
                <h3 style={{ margin: '0 0 2px', fontFamily: 'var(--display)', fontSize: 19, color: 'var(--gsdd-navy-dark)' }}>Book Appointment</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: '#64748B' }}>{bookingPartner.name}{bookingPartner.district ? ` · ${bookingPartner.district}` : ''}</p>
              </div>
              <button type="button" aria-label="Close booking form" onClick={() => setBookingPartner(null)} style={{ background: 'transparent', border: 0, cursor: 'pointer', color: '#475569', padding: 4 }}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {bookingPartner.discountText && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, margin: '8px 0 12px', padding: '4px 10px', borderRadius: 999, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 12, fontWeight: 700 }}>
                <BadgePercent size={13} aria-hidden="true" /> Health Card Benefit: {bookingPartner.discountText}
              </span>
            )}
            <div style={{ display: 'grid', gap: 12 }}>
              <label style={labelStyle}>Patient Name · मरीज का नाम *
                <input required style={inputStyle} value={bookingForm.patientName} onChange={(e) => setBookingForm((p) => ({ ...p, patientName: e.target.value }))} placeholder="Enter full name" autoComplete="name" />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                <label style={labelStyle}>Mobile · मोबाइल *
                  <input required inputMode="tel" style={inputStyle} value={bookingForm.mobile} onChange={(e) => setBookingForm((p) => ({ ...p, mobile: e.target.value }))} placeholder="Enter 10-digit mobile" autoComplete="tel" />
                </label>
                <label style={labelStyle}>Email (Optional)
                  <input type="email" style={inputStyle} value={bookingForm.email} onChange={(e) => setBookingForm((p) => ({ ...p, email: e.target.value }))} />
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                <label style={labelStyle}>Health ID (Optional) · स्वास्थ्य कार्ड आईडी
                  <input style={inputStyle} value={bookingForm.healthId} onChange={(e) => setBookingForm((p) => ({ ...p, healthId: e.target.value.toUpperCase() }))} placeholder="GSDD-HC-XXXXXX" />
                </label>
                <label style={labelStyle}>Appointment Type
                  <select style={inputStyle} value={bookingForm.appointmentType} onChange={(e) => setBookingForm((p) => ({ ...p, appointmentType: e.target.value }))}>
                    <option>Physical Visit</option>
                    <option>Teleconsultation</option>
                  </select>
                </label>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
                <label style={labelStyle}>Preferred Date · पसंदीदा तारीख *
                  <input required type="date" style={inputStyle} value={bookingForm.preferredDate} onChange={(e) => setBookingForm((p) => ({ ...p, preferredDate: e.target.value }))} />
                </label>
                <label style={labelStyle}>Preferred Time Slot (Optional)
                  <select style={inputStyle} value={bookingForm.preferredTimeSlot} onChange={(e) => setBookingForm((p) => ({ ...p, preferredTimeSlot: e.target.value }))}>
                    <option value="">Any time</option>
                    <option>Morning (9 AM – 12 PM)</option>
                    <option>Afternoon (12 PM – 4 PM)</option>
                    <option>Evening (4 PM – 7 PM)</option>
                  </select>
                </label>
              </div>
              <label style={labelStyle}>Symptoms / Notes · लक्षण / टिप्पणी
                <textarea rows={3} style={{ ...inputStyle, minHeight: 84 }} value={bookingForm.notes} onChange={(e) => setBookingForm((p) => ({ ...p, notes: e.target.value }))} placeholder="Briefly describe the problem…" />
              </label>
            </div>
            {bookingError && <p role="alert" style={{ margin: '12px 0 0', padding: '10px 12px', fontSize: 12, lineHeight: 1.55, color: '#87382D', background: '#FFF1ED', borderLeft: '2px solid #A54835' }}>{bookingError}</p>}
            {bookingMsg && <p role="status" style={{ margin: '12px 0 0', padding: '10px 12px', fontSize: 12, lineHeight: 1.55, color: '#1C5A2E', background: '#ECF7EE', borderLeft: '2px solid var(--gsdd-verified-green)' }}>{bookingMsg}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button type="button" className="button button-outline" onClick={() => setBookingPartner(null)}>Cancel</button>
              <button type="submit" disabled={bookingBusy} className="button button-blue">
                {bookingBusy ? <Loader2 size={16} className="spin-animation" aria-hidden="true" /> : <CalendarDays size={16} aria-hidden="true" />} Confirm Booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
