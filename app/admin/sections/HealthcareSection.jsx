'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  CreditCard,
  Download,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { adminFetch, useDebouncedValue } from '../../lib/admin-fetch';
import { INDIAN_STATES, getDistrictsForState } from '../../lib/geo-data';
import ReportExportModal from '../../components/ReportExportModal';

const TABS = [
  { id: 'cards', label: 'Health Cards', Icon: CreditCard },
  { id: 'partners', label: 'Healthcare Partners', Icon: Building2 },
  { id: 'appointments', label: 'Appointments', Icon: CalendarDays },
];

const CARD_STATUSES = ['Active', 'Pending', 'Expired'];
const PLAN_LABELS = { single: 'Individual (₹201)', family: 'Family (₹499)' };

const EMPTY_PARTNER = {
  name: '', category: 'Partner Hospitals', specialization: '', discountText: '',
  phone: '', email: '', address: '', state: 'Bihar', district: '', pincode: '',
  timings: '', status: 'Active', featured: false,
};

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value).slice(0, 10) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function badgeClass(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'active' || s === 'booked' || s === 'paid') return 'green';
  if (s === 'pending' || s === 'inactive') return 'amber';
  if (s === 'expired' || s === 'cancelled') return 'red';
  return 'blue';
}

const modalOverlay = { position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 };
const modalBox = { width: 'min(620px, 100%)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 20 };
const fieldInput = { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 };
const fieldLabel = { display: 'grid', gap: 5, fontSize: 12, fontWeight: 600, color: '#334155' };
// Consistent compact pill styling for table row actions.
// Round 6C: the Status column holds ONE pill-styled <select> that is both the
// readable status and the editor (no duplicated badge + dropdown); Actions holds
// only Verify plus a compact ⋯ overflow menu carrying the destructive Delete.
const tableActionStyle = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 30, boxSizing: 'border-box', gap: 5, padding: '0 10px', borderRadius: 7, fontSize: 12, fontWeight: 600, lineHeight: 1.2, whiteSpace: 'nowrap', textDecoration: 'none', cursor: 'pointer' };
const tableActionsStyle = { display: 'flex', gap: 6, flexWrap: 'nowrap', alignItems: 'center' };
const tableSecondaryStyle = { fontSize: '12.5px' };
const healthIdStyle = { whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: '0.82rem' };
const STATUS_PILL_COLORS = {
  green: { background: '#dcfce7', color: '#15803d', border: '1px solid #86efac' },
  amber: { background: '#fef3c7', color: '#b45309', border: '1px solid #fcd34d' },
  red: { background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5' },
  blue: { background: '#dbeafe', color: '#1d4ed8', border: '1px solid #93c5fd' },
};
function statusPillSelectStyle(status) {
  return { ...tableActionStyle, padding: '0 8px', borderRadius: 999, ...STATUS_PILL_COLORS[badgeClass(status)] };
}
const verifyActionStyle = { ...tableActionStyle, border: '1px solid #94a3b8', background: '#ffffff', color: '#1e293b' };
const deleteActionStyle = { ...tableActionStyle, color: '#b91c1c', border: '1px solid #ef4444', background: '#ffffff' };
const overflowWrapStyle = { position: 'relative' };
const overflowSummaryStyle = { ...tableActionStyle, padding: '0 9px', border: '1px solid #94a3b8', background: '#ffffff', color: '#334155', listStyle: 'none', fontSize: 15, lineHeight: 1 };
const overflowMenuStyle = { position: 'absolute', right: 0, top: 'calc(100% + 4px)', zIndex: 30, minWidth: 132, padding: 4, background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 8, boxShadow: '0 10px 24px rgba(15,23,42,0.16)' };
const overflowDeleteStyle = { display: 'flex', alignItems: 'center', gap: 7, width: '100%', padding: '7px 10px', border: 0, borderRadius: 6, background: 'transparent', color: '#b91c1c', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap' };

export default function HealthcareSection({ notify }) {
  const [tab, setTab] = useState('cards');
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState([]);
  const [partners, setPartners] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [plans, setPlans] = useState({});

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [stateFilter, setStateFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [partnerModal, setPartnerModal] = useState(false);
  const [editingPartner, setEditingPartner] = useState(null);
  const [partnerForm, setPartnerForm] = useState(EMPTY_PARTNER);
  const [exportOpen, setExportOpen] = useState(false);

  const loadData = useCallback(async (signal) => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/healthcare/', { cache: 'no-store', signal });
      const j = await res.json();
      if (j.ok) {
        setCards(j.cards || []);
        setPartners(j.partners || []);
        setAppointments(j.appointments || []);
        setCategories(j.categories || []);
        setPlans(j.plans || {});
      }
    } catch {
      // adminFetch resolves on failure; keep current lists.
    }
    if (!signal?.aborted) setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const jsonReq = async (method, body, successMsg) => {
    if (method === 'DELETE' && !window.confirm('Delete this record? This cannot be undone.')) return null;
    const res = await adminFetch('/api/admin/healthcare/', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      notify?.(j?.error || res.error || 'Request failed.');
      return null;
    }
    notify?.(successMsg);
    await loadData();
    return j;
  };

  const kpis = useMemo(() => ({
    totalCards: cards.length,
    activeCards: cards.filter((c) => c.status === 'Active').length,
    totalPartners: partners.length,
    activePartners: partners.filter((p) => p.status === 'Active').length,
    totalAppointments: appointments.length,
    booked: appointments.filter((a) => a.status === 'Booked').length,
  }), [cards, partners, appointments]);

  const filteredCards = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return cards.filter((c) => {
      if (statusFilter !== 'all' && String(c.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (planFilter !== 'all' && String(c.planType || '').toLowerCase() !== planFilter.toLowerCase()) return false;
      if (stateFilter && String(c.state || '').toLowerCase() !== stateFilter.toLowerCase()) return false;
      if (q && !`${c.healthId} ${c.holderName} ${c.mobile} ${c.email} ${c.district} ${c.state}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cards, debouncedSearch, statusFilter, planFilter, stateFilter]);

  const filteredPartners = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return partners.filter((p) => {
      if (categoryFilter !== 'all' && String(p.category || '').toLowerCase() !== categoryFilter.toLowerCase()) return false;
      if (stateFilter && String(p.state || '').toLowerCase() !== stateFilter.toLowerCase()) return false;
      if (q && !`${p.name} ${p.category} ${p.specialization} ${p.district} ${p.state}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [partners, debouncedSearch, categoryFilter, stateFilter]);

  const filteredAppointments = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'all' && String(a.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (q && !`${a.patientName} ${a.mobile} ${a.partnerName} ${a.healthId}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [appointments, debouncedSearch, statusFilter]);

  const partnerDistricts = useMemo(() => getDistrictsForState(partnerForm.state), [partnerForm.state]);

  function openAddPartner() {
    setEditingPartner(null);
    setPartnerForm({ ...EMPTY_PARTNER, category: categories[0] || EMPTY_PARTNER.category });
    setPartnerModal(true);
  }

  function openEditPartner(partner) {
    setEditingPartner(partner);
    setPartnerForm({
      name: partner.name || '', category: partner.category || 'Partner Hospitals',
      specialization: partner.specialization || '', discountText: partner.discountText || '',
      phone: partner.phone || '', email: partner.email || '', address: partner.address || '',
      state: partner.state || 'Bihar', district: partner.district || '', pincode: partner.pincode || '',
      timings: partner.timings || '', status: partner.status || 'Active', featured: Boolean(partner.featured),
    });
    setPartnerModal(true);
  }

  async function submitPartner(event) {
    event.preventDefault();
    const payload = { ...partnerForm, id: editingPartner?.id };
    const res = editingPartner
      ? await jsonReq('PATCH', { entity: 'partner', partner: payload }, 'Healthcare partner updated.')
      : await jsonReq('POST', { entity: 'partner', partner: payload }, 'Healthcare partner added.');
    if (res) setPartnerModal(false);
  }

  const exportConfig = useMemo(() => {
    if (tab === 'partners') {
      return {
        title: 'Healthcare Partners Report',
        subtitle: 'Partner hospitals, clinics, labs, pharmacies, doctors and eye & dental centres.',
        columns: [
          { key: 'name', label: 'Partner Name' },
          { key: 'category', label: 'Category' },
          { key: 'specialization', label: 'Specialization' },
          { key: 'discountText', label: 'Discount / Benefit' },
          { key: 'district', label: 'District' },
          { key: 'state', label: 'State' },
          { key: 'phone', label: 'Phone' },
          { key: 'status', label: 'Status' },
        ],
        rows: partners,
        dateField: 'createdAt',
        statuses: ['Active', 'Inactive'],
        summaryCards: [
          { label: 'Total Partners', value: String(kpis.totalPartners) },
          { label: 'Active Partners', value: String(kpis.activePartners) },
        ],
        filenameBase: 'gsdd-healthcare-partners',
      };
    }
    if (tab === 'appointments') {
      return {
        title: 'Healthcare Appointments Report',
        subtitle: 'Partner appointment bookings from the public network.',
        columns: [
          { key: 'patientName', label: 'Patient Name' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'partnerName', label: 'Partner' },
          { key: 'category', label: 'Category' },
          { key: 'preferredDate', label: 'Preferred Date' },
          { key: 'appointmentType', label: 'Type' },
          { key: 'healthId', label: 'Health ID' },
          { key: 'status', label: 'Status' },
        ],
        rows: appointments,
        dateField: 'createdAt',
        statuses: ['Booked'],
        summaryCards: [
          { label: 'Total Appointments', value: String(kpis.totalAppointments) },
          { label: 'Booked', value: String(kpis.booked) },
        ],
        filenameBase: 'gsdd-healthcare-appointments',
      };
    }
    return {
      title: 'Health Cards Report',
      subtitle: 'Swasthya Suraksha Health Cards — individual and family plans.',
      columns: [
        { key: 'healthId', label: 'Health ID' },
        { key: 'holderName', label: 'Card Holder' },
        { key: 'planType', label: 'Plan' },
        { key: 'mobile', label: 'Mobile' },
        { key: 'district', label: 'District' },
        { key: 'state', label: 'State' },
        { key: 'feeRs', label: 'Fee (INR)' },
        { key: 'validUntil', label: 'Valid Until' },
        { key: 'status', label: 'Status' },
      ],
      rows: cards,
      dateField: 'issuedAt',
      statuses: CARD_STATUSES,
      summaryCards: [
        { label: 'Total Cards', value: String(kpis.totalCards) },
        { label: 'Active Cards', value: String(kpis.activeCards) },
      ],
      filenameBase: 'gsdd-health-cards',
    };
  }, [tab, partners, appointments, cards, kpis]);

  const counts = { cards: cards.length, partners: partners.length, appointments: appointments.length };

  return (
    <div className="adm-sec">
      <div className="adm-sec-header">
        <div className="adm-sec-title-wrap">
          <h2>Healthcare &amp; Health Cards</h2>
          <p>Manage Swasthya Suraksha Health Cards, the partner care network, and appointment bookings.</p>
        </div>
        <div className="adm-sec-actions">
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => setExportOpen(true)}>
            <Download size={14} /> Export Report
          </button>
          {tab === 'partners' && (
            <button type="button" className="adm-btn adm-btn-primary" onClick={openAddPartner}>
              <Plus size={14} /> Add Partner
            </button>
          )}
        </div>
      </div>

      <div className="adm-stats-grid">
        <div className="adm-stat-card">
          <span className="adm-stat-icon"><CreditCard size={20} /></span>
          <span className="adm-stat-info"><span className="adm-stat-value">{kpis.totalCards}</span><span className="adm-stat-label">Total Health Cards</span></span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon emerald"><BadgeCheck size={20} /></span>
          <span className="adm-stat-info"><span className="adm-stat-value">{kpis.activeCards}</span><span className="adm-stat-label">Active Cards</span></span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon purple"><Building2 size={20} /></span>
          <span className="adm-stat-info"><span className="adm-stat-value">{kpis.activePartners} / {kpis.totalPartners}</span><span className="adm-stat-label">Active / Total Partners</span></span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon amber"><CalendarDays size={20} /></span>
          <span className="adm-stat-info"><span className="adm-stat-value">{kpis.totalAppointments}</span><span className="adm-stat-label">Appointments Booked</span></span>
        </div>
      </div>

      <div className="adm-tabs" role="tablist" aria-label="Healthcare sections">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`adm-tab ${tab === id ? 'active' : ''}`} onClick={() => { setTab(id); setStatusFilter('all'); }}>
            <Icon size={15} /> {label} <span className="adm-tab-badge">{counts[id]}</span>
          </button>
        ))}
      </div>

      <div className="adm-card">
        <div className="adm-control-bar">
          <div className="adm-search-wrap">
            <Search size={15} />
            <input className="adm-search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tab === 'cards' ? 'Search Health ID, holder, mobile…' : tab === 'partners' ? 'Search partner, specialization…' : 'Search patient, mobile, partner…'} aria-label="Search healthcare records" />
          </div>
          <div className="adm-filters">
            <select className="adm-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} aria-label="Filter by state">
              <option value="">All States</option>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            {tab === 'partners' && (
              <select className="adm-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
                <option value="all">All Categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            {tab === 'cards' && (
              <>
                <select className="adm-select" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} aria-label="Filter by plan">
                  <option value="all">All Plans</option>
                  <option value="single">Individual ₹201</option>
                  <option value="family">Family ₹499</option>
                </select>
                <select className="adm-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                  <option value="all">All Statuses</option>
                  {CARD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </>
            )}
            {tab === 'appointments' && (
              <select className="adm-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="all">All Statuses</option>
                <option value="Booked">Booked</option>
              </select>
            )}
          </div>
        </div>

        <div className="adm-card-head">
          <h3 className="adm-card-title">
            {tab === 'cards' ? `Health Cards (${filteredCards.length})` : tab === 'partners' ? `Healthcare Partners (${filteredPartners.length})` : `Appointments (${filteredAppointments.length})`}
          </h3>
          {tab === 'partners' && (
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openAddPartner}><Plus size={13} /> Add Partner</button>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
        ) : tab === 'cards' ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Health ID</th><th>Card Holder</th><th>Plan</th><th>District, State</th><th>Valid Until</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredCards.map((c) => (
                  <tr key={c.id}>
                    <td><strong className="healthcare-id" style={healthIdStyle}>{c.healthId}</strong><div><small className="healthcare-subtext">{c.paymentRef || '—'}</small></div></td>
                    <td><div><strong>{c.holderName}</strong></div><small className="healthcare-subtext">{c.mobile} • {c.email || '—'}</small></td>
                    <td>{PLAN_LABELS[c.planType] || c.planType}<div><small className="healthcare-subtext">₹{c.feeRs} · {c.paymentStatus}</small></div></td>
                    <td>{c.district || '—'}, {c.state || '—'}</td>
                    <td className="healthcare-subtext" style={tableSecondaryStyle}>{fmtDate(c.validUntil)}</td>
                    <td>
                      <select style={statusPillSelectStyle(c.status)} value={c.status} aria-label={`Status for ${c.healthId}`} onChange={(e) => jsonReq('PATCH', { entity: 'card', id: c.id, status: e.target.value }, `Card ${c.healthId} marked ${e.target.value}.`)}>
                        {CARD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td>
                      <div style={tableActionsStyle}>
                        <a className="adm-btn adm-btn-sm adm-btn-outline" style={verifyActionStyle} href={`/healthcard/?tab=verify&healthId=${encodeURIComponent(c.healthId)}`} title="Open public verification"><Eye size={13} /> Verify</a>
                        <details style={overflowWrapStyle}>
                          <summary style={overflowSummaryStyle} aria-label={`More actions for ${c.healthId}`} title="More actions">⋯</summary>
                          <div style={overflowMenuStyle}>
                            <button type="button" style={overflowDeleteStyle} onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); jsonReq('DELETE', { entity: 'card', id: c.id }, `Health card ${c.healthId} deleted.`); }}><Trash2 size={13} /> Delete Card</button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCards.length === 0 && <tr><td colSpan={7} className="healthcare-subtext" style={{ textAlign: 'center' }}>No health cards match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : tab === 'partners' ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Partner</th><th>Category</th><th>Specialization</th><th>District, State</th><th>Contact</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredPartners.map((p) => (
                  <tr key={p.id}>
                    <td><div><strong>{p.name}</strong>{p.featured ? <span className="adm-badge purple" style={{ marginLeft: 6 }}>Featured</span> : null}</div><small className="healthcare-subtext">{p.discountText || '—'}</small></td>
                    <td>{p.category}</td>
                    <td style={{ maxWidth: 220 }}><small className="healthcare-subtext" style={tableSecondaryStyle}>{p.specialization || '—'}</small></td>
                    <td>{p.district || '—'}, {p.state || '—'}</td>
                    <td><div>{p.phone || '—'}</div><small className="healthcare-subtext">{p.email || '—'}</small></td>
                    <td><span className={`adm-badge ${badgeClass(p.status)}`}>{p.status}</span></td>
                    <td>
                      <div style={tableActionsStyle}>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={verifyActionStyle} onClick={() => openEditPartner(p)}><Pencil size={13} /> Edit</button>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={verifyActionStyle} onClick={() => jsonReq('PATCH', { entity: 'partner', partner: { ...p, status: p.status === 'Active' ? 'Inactive' : 'Active' } }, `Partner ${p.status === 'Active' ? 'deactivated' : 'activated'}.`)}><Power size={13} /> {p.status === 'Active' ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" className="adm-btn adm-btn-sm" style={deleteActionStyle} onClick={() => jsonReq('DELETE', { entity: 'partner', id: p.id }, `Partner ${p.name} deleted.`)}><Trash2 size={13} /> Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredPartners.length === 0 && <tr><td colSpan={7} className="healthcare-subtext" style={{ textAlign: 'center' }}>No healthcare partners match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Patient</th><th>Partner</th><th>Preferred Date</th><th>Type</th><th>Health ID</th><th>Status</th><th>Booked On</th></tr></thead>
              <tbody>
                {filteredAppointments.map((a) => (
                  <tr key={a.id}>
                    <td><div><strong>{a.patientName}</strong></div><small className="healthcare-subtext">{a.mobile}</small></td>
                    <td><div>{a.partnerName || '—'}</div><small className="healthcare-subtext">{a.category || ''}</small></td>
                    <td className="healthcare-subtext" style={tableSecondaryStyle}>{fmtDate(a.preferredDate)}</td>
                    <td>{a.appointmentType || 'Physical Visit'}</td>
                    <td className="healthcare-subtext healthcare-id" style={tableSecondaryStyle}>{a.healthId || '—'}</td>
                    <td><span className={`adm-badge ${badgeClass(a.status)}`}>{a.status}</span></td>
                    <td className="healthcare-subtext" style={tableSecondaryStyle}>{fmtDate(a.createdAt)}</td>
                  </tr>
                ))}
                {filteredAppointments.length === 0 && <tr><td colSpan={7} className="healthcare-subtext" style={{ textAlign: 'center' }}>No appointments match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {partnerModal && (
        <div style={modalOverlay} onClick={() => setPartnerModal(false)}>
          <form onSubmit={submitPartner} style={modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingPartner ? 'Edit Healthcare Partner' : 'Add Healthcare Partner'}</h3>
              <button type="button" aria-label="Close partner form" onClick={() => setPartnerModal(false)} style={{ background: 'transparent', border: 0, cursor: 'pointer' }}><X size={17} /></button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <label style={fieldLabel}>Partner Name *
                <input required style={fieldInput} value={partnerForm.name} onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })} placeholder="Hospital / clinic / lab name" />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 10 }}>
                <label style={fieldLabel}>Category
                  <select style={fieldInput} value={partnerForm.category} onChange={(e) => setPartnerForm({ ...partnerForm, category: e.target.value })}>
                    {(categories.length ? categories : Object.values(plans).length ? [] : ['Partner Hospitals', 'Partner Clinics', 'Diagnostic & Pathology Labs', 'Partner Medical Stores / Pharmacies', 'Doctors & Specialists', 'Eye & Dental Care']).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label style={fieldLabel}>Status
                  <select style={fieldInput} value={partnerForm.status} onChange={(e) => setPartnerForm({ ...partnerForm, status: e.target.value })}>
                    <option>Active</option><option>Inactive</option>
                  </select>
                </label>
              </div>
              <label style={fieldLabel}>Specialization
                <input style={fieldInput} value={partnerForm.specialization} onChange={(e) => setPartnerForm({ ...partnerForm, specialization: e.target.value })} placeholder="e.g. General Medicine, Surgery, ICU" />
              </label>
              <label style={fieldLabel}>Discount / Benefit Text
                <input style={fieldInput} value={partnerForm.discountText} onChange={(e) => setPartnerForm({ ...partnerForm, discountText: e.target.value })} placeholder="e.g. 20% Off on OPD & Diagnostics" />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 10 }}>
                <label style={fieldLabel}>Phone
                  <input style={fieldInput} value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} placeholder="10-digit phone" />
                </label>
                <label style={fieldLabel}>Email
                  <input type="email" style={fieldInput} value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} />
                </label>
              </div>
              <label style={fieldLabel}>Address
                <input style={fieldInput} value={partnerForm.address} onChange={(e) => setPartnerForm({ ...partnerForm, address: e.target.value })} placeholder="Street / landmark" />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>
                <label style={fieldLabel}>State
                  <select style={fieldInput} value={partnerForm.state} onChange={(e) => setPartnerForm({ ...partnerForm, state: e.target.value, district: '' })}>
                    {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label style={fieldLabel}>District
                  <select style={fieldInput} value={partnerForm.district} onChange={(e) => setPartnerForm({ ...partnerForm, district: e.target.value })}>
                    <option value="">Select district</option>
                    {partnerDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
                <label style={fieldLabel}>Pincode
                  <input style={fieldInput} value={partnerForm.pincode} onChange={(e) => setPartnerForm({ ...partnerForm, pincode: e.target.value })} />
                </label>
              </div>
              <label style={fieldLabel}>Timings
                <input style={fieldInput} value={partnerForm.timings} onChange={(e) => setPartnerForm({ ...partnerForm, timings: e.target.value })} placeholder="e.g. Mon-Sun 09:00 AM - 08:00 PM" />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#334155' }}>
                <input type="checkbox" checked={partnerForm.featured} onChange={(e) => setPartnerForm({ ...partnerForm, featured: e.target.checked })} /> Featured partner (shown first)
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setPartnerModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">{editingPartner ? 'Save Changes' : 'Add Partner'}</button>
            </div>
          </form>
        </div>
      )}

      <ReportExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={exportConfig.title}
        subtitle={exportConfig.subtitle}
        columns={exportConfig.columns}
        rows={exportConfig.rows}
        dateField={exportConfig.dateField}
        statuses={exportConfig.statuses}
        summaryCards={exportConfig.summaryCards}
        filenameBase={exportConfig.filenameBase}
      />
    </div>
  );
}
