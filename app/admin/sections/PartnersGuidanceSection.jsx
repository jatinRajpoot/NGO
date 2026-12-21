'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Edit2,
  GraduationCap,
  Handshake,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { adminFetch } from '../../lib/admin-fetch';
import { INDIAN_STATES, getDistrictsForState } from '../../lib/geo-data';
import ReportExportModal from '../../components/ReportExportModal';

const FALLBACK_CATEGORIES = [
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

const EMPTY_PARTNER_FORM = {
  organizationName: '',
  contactPerson: '',
  category: FALLBACK_CATEGORIES[0],
  phone: '',
  email: '',
  state: '',
  district: '',
  address: '',
  website: '',
  description: '',
  commissionRate: 0,
  status: 'Pending',
};

const EMPTY_PROGRAM_FORM = {
  title: '',
  type: 'Skills Course',
  category: '',
  mode: 'Offline',
  duration: '',
  feeRs: 0,
  eligibility: '',
  location: '',
  state: '',
  district: '',
  startDate: '',
  description: '',
  syllabusText: '',
  status: 'Upcoming',
};

function partnerBadge(status) {
  if (status === 'Active') return 'green';
  if (status === 'Pending') return 'amber';
  return 'gray';
}

function programBadge(status) {
  if (status === 'Active') return 'green';
  if (status === 'Upcoming') return 'yellow';
  return 'gray';
}

export default function PartnersGuidanceSection({ notify }) {
  const [tab, setTab] = useState('partners'); // 'partners' | 'programs' | 'applications'
  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [applications, setApplications] = useState([]);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const [partnerModal, setPartnerModal] = useState(false);
  const [editingPartnerId, setEditingPartnerId] = useState(null);
  const [partnerForm, setPartnerForm] = useState(EMPTY_PARTNER_FORM);

  const [programModal, setProgramModal] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState(null);
  const [programForm, setProgramForm] = useState(EMPTY_PROGRAM_FORM);

  const [exportOpen, setExportOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const res = await adminFetch('/api/admin/partners/', { cache: 'no-store' });
    const json = await res.json();
    if (res.ok && json.ok) {
      setPartners(json.partners || []);
      setPrograms(json.programs || []);
      setApplications(json.applications || []);
      if (Array.isArray(json.categories) && json.categories.length) setCategories(json.categories);
    } else {
      notify?.(res.error || json?.error || 'Could not load partners & guidance data.');
    }
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const partnerDistricts = useMemo(() => {
    const list = getDistrictsForState(partnerForm.state);
    if (partnerForm.district && !list.includes(partnerForm.district)) {
      return [...list, partnerForm.district];
    }
    return list;
  }, [partnerForm.state, partnerForm.district]);

  const programDistricts = useMemo(() => {
    const list = getDistrictsForState(programForm.state);
    if (programForm.district && !list.includes(programForm.district)) {
      return [...list, programForm.district];
    }
    return list;
  }, [programForm.state, programForm.district]);

  const filteredPartners = useMemo(() => {
    const query = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (query && !`${p.organizationName} ${p.contactPerson} ${p.partnerCode} ${p.phone} ${p.email} ${p.district} ${p.state}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [partners, catFilter, search]);

  const filteredPrograms = useMemo(() => {
    const query = search.trim().toLowerCase();
    return programs.filter((g) => {
      if (typeFilter !== 'all' && g.type !== typeFilter) return false;
      if (query && !`${g.title} ${g.category} ${g.location} ${g.district} ${g.state}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [programs, typeFilter, search]);

  const filteredApplications = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return applications;
    return applications.filter((a) =>
      `${a.applicantName} ${a.mobile} ${a.email} ${a.programTitle} ${a.district} ${a.state}`.toLowerCase().includes(query)
    );
  }, [applications, search]);

  const activeCount = partners.filter((p) => p.status === 'Active').length;
  const pendingCount = partners.filter((p) => p.status === 'Pending').length;
  const activePrograms = programs.filter((g) => g.status === 'Active').length;

  // --- Partner CRUD ---
  function openNewPartner() {
    setEditingPartnerId(null);
    setPartnerForm(EMPTY_PARTNER_FORM);
    setPartnerModal(true);
  }

  function openEditPartner(p) {
    setEditingPartnerId(p.id);
    setPartnerForm({
      organizationName: p.organizationName || '',
      contactPerson: p.contactPerson || '',
      category: p.category || FALLBACK_CATEGORIES[0],
      phone: p.phone || '',
      email: p.email || '',
      state: p.state || '',
      district: p.district || '',
      address: p.address || '',
      website: p.website || '',
      description: p.description || '',
      commissionRate: Number(p.commissionRate) || 0,
      status: p.status || 'Pending',
    });
    setPartnerModal(true);
  }

  async function savePartner(e) {
    e.preventDefault();
    setSaving(true);
    const res = await adminFetch('/api/admin/partners/', {
      method: editingPartnerId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'partner',
        ...(editingPartnerId ? { id: editingPartnerId } : {}),
        ...partnerForm,
        commissionRate: Number(partnerForm.commissionRate) || 0,
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok || !json.ok) {
      notify?.(res.error || json?.error || 'Could not save partner.');
      return;
    }
    setPartnerModal(false);
    await loadData();
    notify?.(editingPartnerId ? 'Partner updated.' : 'Partner added.');
  }

  async function approvePartner(p) {
    if (!window.confirm(`Approve partner "${p.organizationName}" (${p.partnerCode})?`)) return;
    const res = await adminFetch('/api/admin/partners/', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'partner', id: p.id, status: 'Active' }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      notify?.(res.error || json?.error || 'Could not approve partner.');
      return;
    }
    await loadData();
    notify?.('Partner approved and activated.');
  }

  async function deletePartner(p) {
    if (!window.confirm(`Delete partner "${p.organizationName}" (${p.partnerCode})? This cannot be undone.`)) return;
    const res = await adminFetch('/api/admin/partners/', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'partner', id: p.id }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      notify?.(res.error || json?.error || 'Could not delete partner.');
      return;
    }
    await loadData();
    notify?.('Partner deleted.');
  }

  // --- Guidance program CRUD ---
  function openNewProgram() {
    setEditingProgramId(null);
    setProgramForm(EMPTY_PROGRAM_FORM);
    setProgramModal(true);
  }

  function openEditProgram(g) {
    setEditingProgramId(g.id);
    setProgramForm({
      title: g.title || '',
      type: g.type || 'Skills Course',
      category: g.category || '',
      mode: g.mode || 'Offline',
      duration: g.duration || '',
      feeRs: Number(g.feeRs) || 0,
      eligibility: g.eligibility || '',
      location: g.location || '',
      state: g.state || '',
      district: g.district || '',
      startDate: g.startDate || '',
      description: g.description || '',
      syllabusText: Array.isArray(g.syllabus) ? g.syllabus.join('\n') : '',
      status: g.status || 'Upcoming',
    });
    setProgramModal(true);
  }

  async function saveProgram(e) {
    e.preventDefault();
    setSaving(true);
    const syllabus = programForm.syllabusText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const { syllabusText, ...rest } = programForm;
    const res = await adminFetch('/api/admin/partners/', {
      method: editingProgramId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'guidance',
        ...(editingProgramId ? { id: editingProgramId } : {}),
        ...rest,
        feeRs: Number(programForm.feeRs) || 0,
        syllabus,
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok || !json.ok) {
      notify?.(res.error || json?.error || 'Could not save program.');
      return;
    }
    setProgramModal(false);
    await loadData();
    notify?.(editingProgramId ? 'Program updated.' : 'Program added.');
  }

  async function deleteProgram(g) {
    if (!window.confirm(`Delete program "${g.title}"? This cannot be undone.`)) return;
    const res = await adminFetch('/api/admin/partners/', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity: 'guidance', id: g.id }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      notify?.(res.error || json?.error || 'Could not delete program.');
      return;
    }
    await loadData();
    notify?.('Program deleted.');
  }

  // --- Export configuration per tab ---
  const exportConfig = useMemo(() => {
    if (tab === 'programs') {
      return {
        title: 'Career Guidance Programs',
        subtitle: 'Training Programs & Skills Courses report',
        filenameBase: 'gsdd-guidance-programs',
        rows: programs,
        dateField: 'startDate',
        statuses: ['Active', 'Upcoming', 'Completed'],
        summaryCards: [
          { label: 'Total Programs', value: String(programs.length) },
          { label: 'Active Programs', value: String(activePrograms) },
        ],
        columns: [
          { key: 'title', label: 'Title' },
          { key: 'type', label: 'Type' },
          { key: 'category', label: 'Category' },
          { key: 'mode', label: 'Mode' },
          { key: 'duration', label: 'Duration' },
          { key: 'feeRs', label: 'Fee (Rs)' },
          { key: 'eligibility', label: 'Eligibility' },
          { key: 'location', label: 'Location' },
          { key: 'district', label: 'District' },
          { key: 'state', label: 'State' },
          { key: 'startDate', label: 'Start Date' },
          { key: 'status', label: 'Status' },
        ],
      };
    }
    if (tab === 'applications') {
      return {
        title: 'Course Enrollments',
        subtitle: 'Career Guidance enrolment applications report',
        filenameBase: 'gsdd-course-enrollments',
        rows: applications,
        dateField: 'createdAt',
        statuses: ['New'],
        summaryCards: [
          { label: 'Total Enrollments', value: String(applications.length) },
          { label: 'New Enrollments', value: String(applications.filter((a) => a.status === 'New').length) },
        ],
        columns: [
          { key: 'applicantName', label: 'Applicant' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'email', label: 'Email' },
          { key: 'programTitle', label: 'Program' },
          { key: 'district', label: 'District' },
          { key: 'state', label: 'State' },
          { key: 'status', label: 'Status' },
          { key: 'createdAt', label: 'Applied On' },
        ],
      };
    }
    return {
      title: 'Partners & Franchise/DSA/Affiliate',
      subtitle: 'Partner organisations report',
      filenameBase: 'gsdd-partners',
      rows: partners,
      dateField: 'createdAt',
      statuses: ['Active', 'Pending', 'Inactive'],
      summaryCards: [
        { label: 'Total Partners', value: String(partners.length) },
        { label: 'Active Partners', value: String(activeCount) },
        { label: 'Pending Partners', value: String(pendingCount) },
      ],
      columns: [
        { key: 'partnerCode', label: 'Partner Code' },
        { key: 'organizationName', label: 'Organisation' },
        { key: 'contactPerson', label: 'Contact Person' },
        { key: 'category', label: 'Category' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'district', label: 'District' },
        { key: 'state', label: 'State' },
        { key: 'commissionRate', label: 'Commission %' },
        { key: 'status', label: 'Status' },
        { key: 'createdAt', label: 'Created On' },
      ],
    };
  }, [tab, partners, programs, applications, activeCount, pendingCount, activePrograms]);

  return (
    <div className="adm-sec">
      <div className="adm-sec-header">
        <div className="adm-sec-title-wrap">
          <h2>Partners, Franchise/DSA/Affiliate &amp; Career Guidance</h2>
          <p>Manage the partner directory, training programs and skills courses, and review public enrolment applications.</p>
        </div>
        <div className="adm-sec-actions">
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => setExportOpen(true)}>
            <Download size={14} /> Export Report
          </button>
          {tab === 'partners' && (
            <button type="button" className="adm-btn adm-btn-primary" onClick={openNewPartner}>
              <Plus size={14} /> Add Partner
            </button>
          )}
          {tab === 'programs' && (
            <button type="button" className="adm-btn adm-btn-primary" onClick={openNewProgram}>
              <Plus size={14} /> Add Program
            </button>
          )}
        </div>
      </div>

      <div className="adm-stats-grid">
        <div className="adm-stat-card">
          <span className="adm-stat-icon"><Handshake size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{partners.length}</span>
            <span className="adm-stat-label">Total Partners</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon amber"><Users size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{pendingCount}</span>
            <span className="adm-stat-label">Pending Approvals</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon emerald"><GraduationCap size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{activePrograms}</span>
            <span className="adm-stat-label">Active Programs</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon purple"><BookOpen size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{applications.length}</span>
            <span className="adm-stat-label">Course Enrollments</span>
          </span>
        </div>
      </div>

      <div className="adm-tabs" role="tablist" aria-label="Partners and guidance sections">
        <button type="button" role="tab" aria-selected={tab === 'partners'} className={`adm-tab${tab === 'partners' ? ' active' : ''}`} onClick={() => setTab('partners')}>
          Partners &amp; Franchise/DSA/Affiliate <span className="adm-tab-badge">{partners.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'programs'} className={`adm-tab${tab === 'programs' ? ' active' : ''}`} onClick={() => setTab('programs')}>
          Career Guidance Programs <span className="adm-tab-badge">{programs.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'applications'} className={`adm-tab${tab === 'applications' ? ' active' : ''}`} onClick={() => setTab('applications')}>
          Course Enrollments <span className="adm-tab-badge">{applications.length}</span>
        </button>
      </div>

      <div className="adm-control-bar">
        <div className="adm-search-wrap">
          <Search size={16} />
          <input
            type="search"
            className="adm-search-input"
            placeholder={tab === 'partners' ? 'Search organisation, contact, code, district…' : tab === 'programs' ? 'Search program title, category, location…' : 'Search applicant, mobile, program…'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search records"
          />
        </div>
        <div className="adm-filters">
          {tab === 'partners' && (
            <select className="adm-select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Filter by category">
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
          {tab === 'programs' && (
            <select className="adm-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by program type">
              <option value="all">All Types</option>
              <option value="Training Program">Training Programs</option>
              <option value="Skills Course">Skills Courses</option>
            </select>
          )}
          <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => setExportOpen(true)}>
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
      ) : tab === 'partners' ? (
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Partner Organisations</h3>
            <span className="adm-badge blue">{filteredPartners.length} shown</span>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Partner Code</th>
                  <th>Organisation</th>
                  <th>Category</th>
                  <th>Contact</th>
                  <th>District / State</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPartners.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No partners match the current filters.</td></tr>
                ) : filteredPartners.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.partnerCode}</strong></td>
                    <td>
                      <div><strong>{p.organizationName}</strong></div>
                      {p.commissionRate > 0 && <small style={{ color: '#64748b' }}>{p.commissionRate}% commission</small>}
                    </td>
                    <td><span className="adm-badge blue">{p.category}</span></td>
                    <td>
                      <div>{p.contactPerson}</div>
                      <small style={{ color: '#64748b' }}>{p.phone}</small>
                      {p.email && <div><small style={{ color: '#64748b' }}>{p.email}</small></div>}
                    </td>
                    <td>{[p.district, p.state].filter(Boolean).join(', ')}</td>
                    <td><span className={`adm-badge ${partnerBadge(p.status)}`}>{p.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {p.status !== 'Active' && (
                          <button type="button" className="adm-btn-icon" title="Approve & Activate" onClick={() => approvePartner(p)} style={{ color: '#059669' }}>
                            <CheckCircle2 size={15} />
                          </button>
                        )}
                        <button type="button" className="adm-btn-icon" title="Edit partner" onClick={() => openEditPartner(p)}>
                          <Edit2 size={14} />
                        </button>
                        <button type="button" className="adm-btn-icon adm-btn-danger" title="Delete partner" onClick={() => deletePartner(p)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'programs' ? (
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Training Programs &amp; Skills Courses</h3>
            <span className="adm-badge blue">{filteredPrograms.length} shown</span>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Program</th>
                  <th>Type / Mode</th>
                  <th>Duration &amp; Fee</th>
                  <th>Location</th>
                  <th>Starts</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPrograms.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No programs match the current filters.</td></tr>
                ) : filteredPrograms.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <div><strong>{g.title}</strong></div>
                      <small style={{ color: '#64748b' }}>{g.category}</small>
                    </td>
                    <td>
                      <span className="adm-badge purple">{g.type}</span>{' '}
                      <span className="adm-badge blue">{g.mode}</span>
                    </td>
                    <td>
                      <div>{g.duration}</div>
                      <small style={{ color: '#64748b' }}>Fee: {Number(g.feeRs) > 0 ? `₹${Number(g.feeRs).toLocaleString('en-IN')}` : 'Free'}</small>
                    </td>
                    <td>{[g.location, g.district].filter(Boolean).join(', ')}</td>
                    <td>{g.startDate || '—'}</td>
                    <td><span className={`adm-badge ${programBadge(g.status)}`}>{g.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="adm-btn-icon" title="Edit program" onClick={() => openEditProgram(g)}>
                          <Edit2 size={14} />
                        </button>
                        <button type="button" className="adm-btn-icon adm-btn-danger" title="Delete program" onClick={() => deleteProgram(g)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="adm-card">
          <div className="adm-card-head">
            <h3 className="adm-card-title">Course Enrolment Applications</h3>
            <span className="adm-badge blue">{filteredApplications.length} shown</span>
          </div>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Program</th>
                  <th>Contact</th>
                  <th>District / State</th>
                  <th>Message</th>
                  <th>Applied On</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No enrolment applications yet.</td></tr>
                ) : filteredApplications.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.applicantName}</strong></td>
                    <td>{a.programTitle}</td>
                    <td>
                      <div>{a.mobile}</div>
                      {a.email && <small style={{ color: '#64748b' }}>{a.email}</small>}
                    </td>
                    <td>{[a.district, a.state].filter(Boolean).join(', ')}</td>
                    <td style={{ maxWidth: 220 }}>{a.message || '—'}</td>
                    <td>{a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-IN') : '—'}</td>
                    <td><span className={`adm-badge ${a.status === 'New' ? 'amber' : 'gray'}`}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Partner Modal */}
      {partnerModal && (
        <div className="adm-modal-overlay" onClick={() => setPartnerModal(false)}>
          <div className="adm-modal-box large" role="dialog" aria-modal="true" aria-label={editingPartnerId ? 'Edit partner' : 'Add partner'} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{editingPartnerId ? 'Edit Partner' : 'Add Partner'}</h3>
              <button type="button" className="adm-btn-icon" onClick={() => setPartnerModal(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <form onSubmit={savePartner}>
              <div className="adm-modal-body">
                <div className="adm-form-grid">
                  <div className="adm-form-group">
                    <label htmlFor="pg-org">Organisation Name *</label>
                    <input id="pg-org" className="adm-form-control" required value={partnerForm.organizationName} onChange={(e) => setPartnerForm({ ...partnerForm, organizationName: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-contact">Contact Person</label>
                    <input id="pg-contact" className="adm-form-control" value={partnerForm.contactPerson} onChange={(e) => setPartnerForm({ ...partnerForm, contactPerson: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-category">Category</label>
                    <select id="pg-category" className="adm-form-control" value={partnerForm.category} onChange={(e) => setPartnerForm({ ...partnerForm, category: e.target.value })}>
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-status">Status</label>
                    <select id="pg-status" className="adm-form-control" value={partnerForm.status} onChange={(e) => setPartnerForm({ ...partnerForm, status: e.target.value })}>
                      <option value="Active">Active</option>
                      <option value="Pending">Pending</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-phone">Phone *</label>
                    <input id="pg-phone" className="adm-form-control" required value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-email">Email</label>
                    <input id="pg-email" type="email" className="adm-form-control" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-state">State</label>
                    <select id="pg-state" className="adm-form-control" value={partnerForm.state} onChange={(e) => setPartnerForm({ ...partnerForm, state: e.target.value, district: '' })}>
                      <option value="">Select State</option>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-district">District</label>
                    <select id="pg-district" className="adm-form-control" value={partnerForm.district} onChange={(e) => setPartnerForm({ ...partnerForm, district: e.target.value })} disabled={!partnerForm.state}>
                      <option value="">{partnerForm.state ? 'Select District' : 'Select State first'}</option>
                      {partnerDistricts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-address">Address</label>
                    <input id="pg-address" className="adm-form-control" value={partnerForm.address} onChange={(e) => setPartnerForm({ ...partnerForm, address: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-website">Website</label>
                    <input id="pg-website" className="adm-form-control" value={partnerForm.website} onChange={(e) => setPartnerForm({ ...partnerForm, website: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="pg-commission">Commission Rate (%)</label>
                    <input id="pg-commission" type="number" min="0" max="100" className="adm-form-control" value={partnerForm.commissionRate} onChange={(e) => setPartnerForm({ ...partnerForm, commissionRate: e.target.value })} />
                  </div>
                  <div className="adm-form-group adm-form-col-full">
                    <label htmlFor="pg-desc">Description</label>
                    <textarea id="pg-desc" className="adm-form-control" rows={3} value={partnerForm.description} onChange={(e) => setPartnerForm({ ...partnerForm, description: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="adm-modal-footer">
                <button type="button" className="adm-btn adm-btn-outline" onClick={() => setPartnerModal(false)}>Cancel</button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={14} className="spin" /> : null} {editingPartnerId ? 'Save Changes' : 'Add Partner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Guidance Program Modal */}
      {programModal && (
        <div className="adm-modal-overlay" onClick={() => setProgramModal(false)}>
          <div className="adm-modal-box large" role="dialog" aria-modal="true" aria-label={editingProgramId ? 'Edit program' : 'Add program'} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{editingProgramId ? 'Edit Program' : 'Add Program'}</h3>
              <button type="button" className="adm-btn-icon" onClick={() => setProgramModal(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <form onSubmit={saveProgram}>
              <div className="adm-modal-body">
                <div className="adm-form-grid">
                  <div className="adm-form-group adm-form-col-full">
                    <label htmlFor="gg-title">Program Title *</label>
                    <input id="gg-title" className="adm-form-control" required value={programForm.title} onChange={(e) => setProgramForm({ ...programForm, title: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-type">Type</label>
                    <select id="gg-type" className="adm-form-control" value={programForm.type} onChange={(e) => setProgramForm({ ...programForm, type: e.target.value })}>
                      <option value="Training Program">Training Program</option>
                      <option value="Skills Course">Skills Course</option>
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-category">Category</label>
                    <input id="gg-category" className="adm-form-control" placeholder="e.g. Digital Literacy" value={programForm.category} onChange={(e) => setProgramForm({ ...programForm, category: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-mode">Mode</label>
                    <select id="gg-mode" className="adm-form-control" value={programForm.mode} onChange={(e) => setProgramForm({ ...programForm, mode: e.target.value })}>
                      <option value="Online">Online</option>
                      <option value="Offline">Offline</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-status">Status</label>
                    <select id="gg-status" className="adm-form-control" value={programForm.status} onChange={(e) => setProgramForm({ ...programForm, status: e.target.value })}>
                      <option value="Active">Active</option>
                      <option value="Upcoming">Upcoming</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-duration">Duration</label>
                    <input id="gg-duration" className="adm-form-control" placeholder="e.g. 6 weeks" value={programForm.duration} onChange={(e) => setProgramForm({ ...programForm, duration: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-fee">Fee (₹, 0 = Free)</label>
                    <input id="gg-fee" type="number" min="0" className="adm-form-control" value={programForm.feeRs} onChange={(e) => setProgramForm({ ...programForm, feeRs: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-start">Start Date</label>
                    <input id="gg-start" type="date" className="adm-form-control" value={programForm.startDate} onChange={(e) => setProgramForm({ ...programForm, startDate: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-location">Location</label>
                    <input id="gg-location" className="adm-form-control" value={programForm.location} onChange={(e) => setProgramForm({ ...programForm, location: e.target.value })} />
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-state">State</label>
                    <select id="gg-state" className="adm-form-control" value={programForm.state} onChange={(e) => setProgramForm({ ...programForm, state: e.target.value, district: '' })}>
                      <option value="">Select State</option>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-form-group">
                    <label htmlFor="gg-district">District</label>
                    <select id="gg-district" className="adm-form-control" value={programForm.district} onChange={(e) => setProgramForm({ ...programForm, district: e.target.value })} disabled={!programForm.state}>
                      <option value="">{programForm.state ? 'Select District' : 'Select State first'}</option>
                      {programDistricts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adm-form-group adm-form-col-full">
                    <label htmlFor="gg-eligibility">Eligibility</label>
                    <input id="gg-eligibility" className="adm-form-control" value={programForm.eligibility} onChange={(e) => setProgramForm({ ...programForm, eligibility: e.target.value })} />
                  </div>
                  <div className="adm-form-group adm-form-col-full">
                    <label htmlFor="gg-desc">Description</label>
                    <textarea id="gg-desc" className="adm-form-control" rows={3} value={programForm.description} onChange={(e) => setProgramForm({ ...programForm, description: e.target.value })} />
                  </div>
                  <div className="adm-form-group adm-form-col-full">
                    <label htmlFor="gg-syllabus">Syllabus Highlights (one topic per line)</label>
                    <textarea id="gg-syllabus" className="adm-form-control" rows={4} value={programForm.syllabusText} onChange={(e) => setProgramForm({ ...programForm, syllabusText: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="adm-modal-footer">
                <button type="button" className="adm-btn adm-btn-outline" onClick={() => setProgramModal(false)}>Cancel</button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={14} className="spin" /> : null} {editingProgramId ? 'Save Changes' : 'Add Program'}
                </button>
              </div>
            </form>
          </div>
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
