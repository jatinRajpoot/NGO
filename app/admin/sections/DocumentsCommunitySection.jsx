'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Loader2,
  MessageSquareHeart,
  Mic,
  Pencil,
  Plus,
  ScrollText,
  Trash2,
  X,
} from 'lucide-react';
import { adminFetch, useDebouncedValue } from '../../lib/admin-fetch';
import ReportExportModal from '../../components/ReportExportModal';

const AUDIT_CATEGORIES = [
  'Annual Report',
  'Financial Report',
  'Approvals Notice',
  'Government Letter',
];
const CERTIFICATE_CATEGORIES = [
  'Legal Certificate',
  'Tax Status',
  '12A / 80G',
  'Achievement Certificate',
];
const PODCAST_MEDIA_TYPES = ['Video', 'Radio Community'];
const FEEDBACK_STATUSES = ['New', 'Reviewed', 'Published'];

const TABS = [
  { id: 'vault', label: 'Audit Reports & Certificates', icon: ScrollText },
  { id: 'podcast', label: 'Podcast & Radio', icon: Mic },
  { id: 'hr', label: 'HR Policy', icon: FileText },
  { id: 'feedback', label: 'Community Feedback', icon: MessageSquareHeart },
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function emptyDocForm(group = 'audit') {
  return {
    title: '',
    group,
    category: group === 'audit' ? AUDIT_CATEGORIES[0] : CERTIFICATE_CATEGORIES[0],
    fiscalYear: '2026-27',
    referenceNumber: '',
    issuedBy: '',
    issueDate: todayIso(),
    summary: '',
    documentUrl: '',
    highlightsText: '',
    status: 'Published',
  };
}

function emptyPodForm() {
  return {
    title: '',
    mediaType: 'Video',
    host: 'GSDD Studio',
    guest: '',
    duration: '',
    publishedDate: todayIso(),
    episodeNumber: '',
    embedUrl: '',
    audioUrl: '',
    thumbnailUrl: '',
    description: '',
    status: 'Published',
  };
}

export default function DocumentsCommunitySection({ notify }) {
  const [tab, setTab] = useState('vault');
  const [loading, setLoading] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);

  // Vault documents
  const [documents, setDocuments] = useState([]);
  const [docGroup, setDocGroup] = useState('all');
  const [docSearch, setDocSearch] = useState('');
  const debouncedDocSearch = useDebouncedValue(docSearch, 300);
  const [docModal, setDocModal] = useState(null); // null | 'new' | document
  const [docForm, setDocForm] = useState(emptyDocForm());

  // Podcasts
  const [podcasts, setPodcasts] = useState([]);
  const [podType, setPodType] = useState('all');
  const [podSearch, setPodSearch] = useState('');
  const debouncedPodSearch = useDebouncedValue(podSearch, 300);
  const [podModal, setPodModal] = useState(null); // null | 'new' | podcast
  const [podForm, setPodForm] = useState(emptyPodForm());

  // HR policy
  const [hrPolicy, setHrPolicy] = useState(null);
  const [hrForm, setHrForm] = useState({ title: '', effectiveDate: '', version: '', sections: [] });

  // Feedback
  const [feedbacks, setFeedbacks] = useState([]);
  const [fbStatus, setFbStatus] = useState('all');
  const [fbSearch, setFbSearch] = useState('');
  const debouncedFbSearch = useDebouncedValue(fbSearch, 300);
  const [fbModal, setFbModal] = useState(null);
  const [fbForm, setFbForm] = useState({ status: 'New', adminReply: '' });

  const loadData = useCallback(async (signal) => {
    setLoading(true);
    try {
      if (tab === 'vault') {
        const res = await adminFetch(
          `/api/admin/documents/?entity=document&group=${encodeURIComponent(docGroup)}&q=${encodeURIComponent(debouncedDocSearch)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) setDocuments(j.documents || []);
      } else if (tab === 'podcast') {
        const res = await adminFetch(
          `/api/admin/documents/?entity=podcast&mediaType=${encodeURIComponent(podType)}&q=${encodeURIComponent(debouncedPodSearch)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) setPodcasts(j.podcasts || []);
      } else if (tab === 'hr') {
        const res = await adminFetch('/api/admin/documents/?entity=hr_policy', {
          cache: 'no-store',
          signal,
        });
        const j = await res.json();
        if (j.ok && j.hrPolicy) {
          setHrPolicy(j.hrPolicy);
          setHrForm({
            title: j.hrPolicy.title || '',
            effectiveDate: j.hrPolicy.effectiveDate || '',
            version: j.hrPolicy.version || '',
            sections: (j.hrPolicy.sections || []).map((s) => ({
              id: s.id || '',
              heading: s.heading || '',
              paragraphsText: (s.paragraphs || []).join('\n\n'),
              pointsText: (s.points || []).join('\n'),
            })),
          });
        }
      } else {
        const res = await adminFetch(
          `/api/admin/feedback/?status=${encodeURIComponent(fbStatus)}&q=${encodeURIComponent(debouncedFbSearch)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) setFeedbacks(j.feedbacks || []);
      }
    } catch {
      // adminFetch resolves on failure; keep current lists.
    }
    if (!signal?.aborted) setLoading(false);
  }, [tab, docGroup, debouncedDocSearch, podType, debouncedPodSearch, fbStatus, debouncedFbSearch]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const jsonReq = async (url, method, body, successMsg) => {
    if (method === 'DELETE' && !window.confirm('Delete this record? This cannot be undone.')) return null;
    const res = await adminFetch(url, {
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

  // ---- Vault actions ----
  function openNewDoc() {
    setDocForm(emptyDocForm(docGroup === 'all' ? 'audit' : docGroup));
    setDocModal('new');
  }
  function openEditDoc(doc) {
    setDocForm({
      title: doc.title || '',
      group: doc.group || 'audit',
      category: doc.category || AUDIT_CATEGORIES[0],
      fiscalYear: doc.fiscalYear || '',
      referenceNumber: doc.referenceNumber || '',
      issuedBy: doc.issuedBy || '',
      issueDate: doc.issueDate || todayIso(),
      summary: doc.summary || '',
      documentUrl: doc.documentUrl || '',
      highlightsText: (doc.highlights || []).join('\n'),
      status: doc.status || 'Draft',
    });
    setDocModal(doc);
  }
  async function saveDoc(event) {
    event.preventDefault();
    const payload = {
      entity: 'document',
      title: docForm.title,
      group: docForm.group,
      category: docForm.category,
      fiscalYear: docForm.fiscalYear,
      referenceNumber: docForm.referenceNumber,
      issuedBy: docForm.issuedBy,
      issueDate: docForm.issueDate,
      summary: docForm.summary,
      documentUrl: docForm.documentUrl,
      highlights: docForm.highlightsText.split('\n').map((s) => s.trim()).filter(Boolean),
      status: docForm.status,
      ...(docModal && docModal !== 'new' ? { id: docModal.id } : {}),
    };
    if (await jsonReq('/api/admin/documents/', docModal === 'new' ? 'POST' : 'PATCH', payload, 'Vault document saved.')) {
      setDocModal(null);
    }
  }

  // ---- Podcast actions ----
  function openNewPod() {
    setPodForm(emptyPodForm());
    setPodModal('new');
  }
  function openEditPod(pod) {
    setPodForm({
      title: pod.title || '',
      mediaType: pod.mediaType || 'Video',
      host: pod.host || '',
      guest: pod.guest || '',
      duration: pod.duration || '',
      publishedDate: pod.publishedDate || todayIso(),
      episodeNumber: pod.episodeNumber ? String(pod.episodeNumber) : '',
      embedUrl: pod.embedUrl || '',
      audioUrl: pod.audioUrl || '',
      thumbnailUrl: pod.thumbnailUrl || '',
      description: pod.description || '',
      status: pod.status || 'Draft',
    });
    setPodModal(pod);
  }
  async function savePod(event) {
    event.preventDefault();
    const payload = {
      entity: 'podcast',
      title: podForm.title,
      mediaType: podForm.mediaType,
      host: podForm.host,
      guest: podForm.guest,
      duration: podForm.duration,
      publishedDate: podForm.publishedDate,
      episodeNumber: Number(podForm.episodeNumber) || 0,
      embedUrl: podForm.embedUrl,
      audioUrl: podForm.audioUrl,
      thumbnailUrl: podForm.thumbnailUrl,
      description: podForm.description,
      status: podForm.status,
      ...(podModal && podModal !== 'new' ? { id: podModal.id } : {}),
    };
    if (await jsonReq('/api/admin/documents/', podModal === 'new' ? 'POST' : 'PATCH', payload, 'Episode saved.')) {
      setPodModal(null);
    }
  }

  // ---- HR actions ----
  function updateHrSection(index, field, value) {
    setHrForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === index ? { ...s, [field]: value } : s)),
    }));
  }
  function addHrSection() {
    setHrForm((prev) => ({
      ...prev,
      sections: [...prev.sections, { id: '', heading: '', paragraphsText: '', pointsText: '' }],
    }));
  }
  function removeHrSection(index) {
    setHrForm((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index),
    }));
  }
  async function saveHr(event) {
    event.preventDefault();
    const payload = {
      entity: 'hr_policy',
      title: hrForm.title,
      effectiveDate: hrForm.effectiveDate,
      version: hrForm.version,
      sections: hrForm.sections.map((s, i) => ({
        id: s.id || `section-${i + 1}`,
        heading: s.heading,
        paragraphs: s.paragraphsText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean),
        points: s.pointsText.split('\n').map((p) => p.trim()).filter(Boolean),
      })),
    };
    await jsonReq('/api/admin/documents/', 'PATCH', payload, 'HR policy saved.');
  }

  // ---- Feedback actions ----
  function openReview(item) {
    setFbModal(item);
    setFbForm({ status: item.status || 'New', adminReply: item.adminReply || '' });
  }
  async function saveReview(event) {
    event.preventDefault();
    if (!fbModal) return;
    if (await jsonReq('/api/admin/feedback/', 'PATCH', { id: fbModal.id, status: fbForm.status, adminReply: fbForm.adminReply }, 'Feedback review saved.')) {
      setFbModal(null);
    }
  }

  const exportConfig = useMemo(() => {
    if (tab === 'podcast') {
      return {
        title: 'Podcast Episodes',
        subtitle: 'Export podcast and Radio Community episodes.',
        rows: podcasts,
        dateField: 'publishedDate',
        statuses: ['Published', 'Draft'],
        columns: [
          { key: 'title', label: 'Title' },
          { key: 'mediaType', label: 'Type' },
          { key: 'host', label: 'Host' },
          { key: 'guest', label: 'Guest' },
          { key: 'duration', label: 'Duration' },
          { key: 'publishedDate', label: 'Published Date' },
          { key: 'episodeNumber', label: 'Episode' },
          { key: 'status', label: 'Status' },
        ],
      };
    }
    if (tab === 'hr') {
      const rows = (hrPolicy?.sections || []).map((s) => ({
        heading: s.heading,
        paragraphs: (s.paragraphs || []).join(' '),
        points: (s.points || []).join('; '),
        updatedAt: hrPolicy?.updatedAt || '',
      }));
      return {
        title: 'HR Policy Sections',
        subtitle: 'Export the structured Organisation & HR Policy.',
        rows,
        dateField: 'updatedAt',
        statuses: [],
        columns: [
          { key: 'heading', label: 'Section' },
          { key: 'paragraphs', label: 'Paragraphs' },
          { key: 'points', label: 'Key Points' },
        ],
      };
    }
    if (tab === 'feedback') {
      return {
        title: 'Community Feedback',
        subtitle: 'Export community feedback submissions and moderation status.',
        rows: feedbacks,
        dateField: 'createdAt',
        statuses: FEEDBACK_STATUSES,
        columns: [
          { key: 'refNo', label: 'Reference' },
          { key: 'name', label: 'Name' },
          { key: 'category', label: 'Category' },
          { key: 'rating', label: 'Rating' },
          { key: 'status', label: 'Status' },
          { key: 'createdAt', label: 'Date' },
          { key: 'message', label: 'Message' },
          { key: 'adminReply', label: 'Admin Reply' },
        ],
      };
    }
    return {
      title: 'Vault Documents',
      subtitle: 'Export audit reports and certificates vault documents.',
      rows: documents,
      dateField: 'issueDate',
      statuses: ['Published', 'Draft'],
      columns: [
        { key: 'title', label: 'Title' },
        { key: 'group', label: 'Group' },
        { key: 'category', label: 'Category' },
        { key: 'fiscalYear', label: 'Fiscal Year' },
        { key: 'referenceNumber', label: 'Reference' },
        { key: 'issuedBy', label: 'Issued By' },
        { key: 'issueDate', label: 'Issue Date' },
        { key: 'status', label: 'Status' },
      ],
    };
  }, [tab, documents, podcasts, feedbacks, hrPolicy]);

  const docCategories = docForm.group === 'audit' ? AUDIT_CATEGORIES : CERTIFICATE_CATEGORIES;

  return (
    <div className="adm-sec">
      <div className="adm-sec-header">
        <div className="adm-sec-title-wrap">
          <h2>Documents &amp; Community</h2>
          <p>Manage audit reports, the certificates vault, podcast &amp; radio episodes, the HR policy, and community feedback moderation.</p>
        </div>
        <div className="adm-sec-actions">
          <button type="button" className="adm-btn adm-btn-outline" onClick={() => setExportOpen(true)}>
            <Download size={14} /> Export Report
          </button>
        </div>
      </div>

      <div className="adm-stats-grid">
        <div className="adm-stat-card">
          <span className="adm-stat-icon"><ScrollText size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{documents.length}</span>
            <span className="adm-stat-label">Vault Documents</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon purple"><Mic size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{podcasts.length}</span>
            <span className="adm-stat-label">Podcast Episodes</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon amber"><FileText size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{hrPolicy ? (hrPolicy.sections || []).length : 0}</span>
            <span className="adm-stat-label">HR Policy Sections</span>
          </span>
        </div>
        <div className="adm-stat-card">
          <span className="adm-stat-icon emerald"><MessageSquareHeart size={20} /></span>
          <span className="adm-stat-info">
            <span className="adm-stat-value">{feedbacks.length}</span>
            <span className="adm-stat-label">Feedback ({fbStatus === 'all' ? 'All' : fbStatus})</span>
          </span>
        </div>
      </div>

      <div className="adm-tabs" role="tablist" aria-label="Documents and community modules">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`adm-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === 'vault' && (
        <div className="adm-card">
          <div className="adm-control-bar">
            <div className="adm-search-wrap">
              <SearchIcon />
              <input
                className="adm-search-input"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search documents, references, authorities…"
                aria-label="Search vault documents"
              />
            </div>
            <div className="adm-filters">
              {[
                { id: 'all', label: 'All Documents' },
                { id: 'audit', label: 'Audit Reports' },
                { id: 'certificate', label: 'Certificates' },
              ].map((f) => (
                <button key={f.id} type="button" className={`adm-btn adm-btn-sm ${docGroup === f.id ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setDocGroup(f.id)}>
                  {f.label}
                </button>
              ))}
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openNewDoc}>
                <Plus size={14} /> Add Document
              </button>
            </div>
          </div>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin-animation" /></div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Title</th><th>Category</th><th>Reference</th><th>Issued By</th><th>FY</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id}>
                      <td><strong>{doc.title}</strong></td>
                      <td>{doc.category} <small style={{ color: '#64748b' }}>({doc.group})</small></td>
                      <td>{doc.referenceNumber || '—'}</td>
                      <td>{doc.issuedBy || '—'}</td>
                      <td>{doc.fiscalYear || '—'}</td>
                      <td><span className={`adm-badge ${doc.status === 'Published' ? 'green' : 'gray'}`}>{doc.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditDoc(doc)}><Pencil size={13} /> Edit</button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => jsonReq('/api/admin/documents/', 'DELETE', { entity: 'document', id: doc.id }, 'Document deleted.')}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {documents.length === 0 && (
                    <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No vault documents found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'podcast' && (
        <div className="adm-card">
          <div className="adm-control-bar">
            <div className="adm-search-wrap">
              <SearchIcon />
              <input
                className="adm-search-input"
                value={podSearch}
                onChange={(e) => setPodSearch(e.target.value)}
                placeholder="Search episodes, hosts, guests…"
                aria-label="Search podcast episodes"
              />
            </div>
            <div className="adm-filters">
              {[
                { id: 'all', label: 'All Episodes' },
                { id: 'Video', label: 'Video' },
                { id: 'Radio Community', label: 'Radio Community' },
              ].map((f) => (
                <button key={f.id} type="button" className={`adm-btn adm-btn-sm ${podType === f.id ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setPodType(f.id)}>
                  {f.label}
                </button>
              ))}
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openNewPod}>
                <Plus size={14} /> Add Episode
              </button>
            </div>
          </div>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin-animation" /></div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Episode</th><th>Type</th><th>Host / Guest</th><th>Date</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {podcasts.map((pod) => (
                    <tr key={pod.id}>
                      <td>
                        <strong>{pod.title}</strong>
                        {pod.episodeNumber ? <small style={{ color: '#64748b' }}> · Ep. {pod.episodeNumber}</small> : null}
                        {pod.duration ? <small style={{ color: '#64748b' }}> · {pod.duration}</small> : null}
                      </td>
                      <td><span className={`adm-badge ${pod.mediaType === 'Radio Community' ? 'purple' : 'blue'}`}>{pod.mediaType}</span></td>
                      <td><div>{pod.host || '—'}</div><small style={{ color: '#64748b' }}>{pod.guest || ''}</small></td>
                      <td>{pod.publishedDate || '—'}</td>
                      <td><span className={`adm-badge ${pod.status === 'Published' ? 'green' : 'gray'}`}>{pod.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditPod(pod)}><Pencil size={13} /> Edit</button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => jsonReq('/api/admin/documents/', 'DELETE', { entity: 'podcast', id: pod.id }, 'Episode deleted.')}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {podcasts.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b' }}>No episodes found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'hr' && (
        <div className="adm-card" style={{ padding: 20 }}>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin-animation" /></div>
          ) : (
            <form onSubmit={saveHr} style={{ display: 'grid', gap: 16 }}>
              <div className="adm-form-grid">
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="hr-title">Policy Title</label>
                  <input id="hr-title" className="adm-form-control" value={hrForm.title} onChange={(e) => setHrForm({ ...hrForm, title: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="hr-effective">Effective Date</label>
                  <input id="hr-effective" type="date" className="adm-form-control" value={hrForm.effectiveDate} onChange={(e) => setHrForm({ ...hrForm, effectiveDate: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="hr-version">Version</label>
                  <input id="hr-version" className="adm-form-control" value={hrForm.version} onChange={(e) => setHrForm({ ...hrForm, version: e.target.value })} />
                </div>
              </div>

              {hrForm.sections.map((section, index) => (
                <fieldset key={index} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 16, margin: 0, display: 'grid', gap: 10 }}>
                  <legend style={{ fontSize: 12, fontWeight: 700, color: '#334155', padding: '0 6px' }}>Section {index + 1}</legend>
                  <div className="adm-form-grid">
                    <div className="adm-form-group">
                      <label htmlFor={`hr-sec-id-${index}`}>Section ID (anchor)</label>
                      <input id={`hr-sec-id-${index}`} className="adm-form-control" value={section.id} onChange={(e) => updateHrSection(index, 'id', e.target.value)} placeholder="code-of-conduct" />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor={`hr-sec-head-${index}`}>Heading *</label>
                      <input id={`hr-sec-head-${index}`} required className="adm-form-control" value={section.heading} onChange={(e) => updateHrSection(index, 'heading', e.target.value)} />
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor={`hr-sec-para-${index}`}>Paragraphs (separate with a blank line)</label>
                      <textarea id={`hr-sec-para-${index}`} rows={4} className="adm-form-control" value={section.paragraphsText} onChange={(e) => updateHrSection(index, 'paragraphsText', e.target.value)} />
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor={`hr-sec-points-${index}`}>Key Points (one per line)</label>
                      <textarea id={`hr-sec-points-${index}`} rows={4} className="adm-form-control" value={section.pointsText} onChange={(e) => updateHrSection(index, 'pointsText', e.target.value)} />
                    </div>
                  </div>
                  <div>
                    <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => removeHrSection(index)} disabled={hrForm.sections.length <= 1}>
                      <Trash2 size={13} /> Remove Section
                    </button>
                  </div>
                </fieldset>
              ))}

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="adm-btn adm-btn-outline" onClick={addHrSection}>
                  <Plus size={14} /> Add Section
                </button>
                <button type="submit" className="adm-btn adm-btn-primary">Save HR Policy</button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'feedback' && (
        <div className="adm-card">
          <div className="adm-control-bar">
            <div className="adm-search-wrap">
              <SearchIcon />
              <input
                className="adm-search-input"
                value={fbSearch}
                onChange={(e) => setFbSearch(e.target.value)}
                placeholder="Search reference, name, category, message…"
                aria-label="Search community feedback"
              />
            </div>
            <div className="adm-filters">
              {['all', ...FEEDBACK_STATUSES].map((st) => (
                <button key={st} type="button" className={`adm-btn adm-btn-sm ${fbStatus === st ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setFbStatus(st)}>
                  {st === 'all' ? 'All Feedback' : st}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin-animation" /></div>
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Reference</th><th>From</th><th>Rating</th><th>Feedback</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {feedbacks.map((item) => (
                    <tr key={item.id}>
                      <td><strong>{item.refNo}</strong><div><small style={{ color: '#64748b' }}>{String(item.createdAt || '').slice(0, 10)}</small></div></td>
                      <td><div><strong>{item.name}</strong></div><small style={{ color: '#64748b' }}>{item.category}{item.email ? ` · ${item.email}` : ''}</small></td>
                      <td>{item.rating ? `${item.rating} / 5` : '—'}</td>
                      <td style={{ maxWidth: 260 }}><small>{item.message}</small>{item.adminReply ? <div><small style={{ color: '#15803d' }}>Reply: {item.adminReply}</small></div> : null}</td>
                      <td><span className={`adm-badge ${item.status === 'Published' ? 'green' : item.status === 'Reviewed' ? 'blue' : 'amber'}`}>{item.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openReview(item)}><Eye size={13} /> Review &amp; Reply</button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => jsonReq('/api/admin/feedback/', 'DELETE', { id: item.id }, 'Feedback deleted.')}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {feedbacks.length === 0 && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', color: '#64748b' }}>No feedback found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Vault document modal */}
      {docModal && (
        <div className="adm-modal-overlay" onClick={() => setDocModal(null)}>
          <form className="adm-modal-box large" onSubmit={saveDoc} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{docModal === 'new' ? 'Add Vault Document' : 'Edit Vault Document'}</h3>
              <button type="button" className="adm-btn-icon" onClick={() => setDocModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="adm-modal-body">
              <div className="adm-form-grid">
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="doc-title">Title *</label>
                  <input id="doc-title" required className="adm-form-control" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-group">Group</label>
                  <select id="doc-group" className="adm-form-control" value={docForm.group} onChange={(e) => { const group = e.target.value; setDocForm({ ...docForm, group, category: group === 'audit' ? AUDIT_CATEGORIES[0] : CERTIFICATE_CATEGORIES[0] }); }}>
                    <option value="audit">Audit Report</option>
                    <option value="certificate">Certificate</option>
                  </select>
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-category">Category</label>
                  <select id="doc-category" className="adm-form-control" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
                    {docCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-ref">Reference Number</label>
                  <input id="doc-ref" className="adm-form-control" value={docForm.referenceNumber} onChange={(e) => setDocForm({ ...docForm, referenceNumber: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-fy">Fiscal Year</label>
                  <input id="doc-fy" className="adm-form-control" value={docForm.fiscalYear} onChange={(e) => setDocForm({ ...docForm, fiscalYear: e.target.value })} placeholder="2026-27" />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-issuedby">Issued By</label>
                  <input id="doc-issuedby" className="adm-form-control" value={docForm.issuedBy} onChange={(e) => setDocForm({ ...docForm, issuedBy: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-date">Issue Date</label>
                  <input id="doc-date" type="date" className="adm-form-control" value={docForm.issueDate} onChange={(e) => setDocForm({ ...docForm, issueDate: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-status">Status</label>
                  <select id="doc-status" className="adm-form-control" value={docForm.status} onChange={(e) => setDocForm({ ...docForm, status: e.target.value })}>
                    <option>Published</option>
                    <option>Draft</option>
                  </select>
                </div>
                <div className="adm-form-group">
                  <label htmlFor="doc-url">Document URL (optional)</label>
                  <input id="doc-url" className="adm-form-control" value={docForm.documentUrl} onChange={(e) => setDocForm({ ...docForm, documentUrl: e.target.value })} placeholder="https://… or /path" />
                </div>
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="doc-summary">Summary</label>
                  <textarea id="doc-summary" rows={3} className="adm-form-control" value={docForm.summary} onChange={(e) => setDocForm({ ...docForm, summary: e.target.value })} />
                </div>
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="doc-highlights">Highlights (one per line)</label>
                  <textarea id="doc-highlights" rows={4} className="adm-form-control" value={docForm.highlightsText} onChange={(e) => setDocForm({ ...docForm, highlightsText: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="adm-modal-footer">
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setDocModal(null)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Document</button>
            </div>
          </form>
        </div>
      )}

      {/* Podcast modal */}
      {podModal && (
        <div className="adm-modal-overlay" onClick={() => setPodModal(null)}>
          <form className="adm-modal-box large" onSubmit={savePod} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{podModal === 'new' ? 'Add Podcast Episode' : 'Edit Podcast Episode'}</h3>
              <button type="button" className="adm-btn-icon" onClick={() => setPodModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="adm-modal-body">
              <div className="adm-form-grid">
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="pod-title">Episode Title *</label>
                  <input id="pod-title" required className="adm-form-control" value={podForm.title} onChange={(e) => setPodForm({ ...podForm, title: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-type">Media Type</label>
                  <select id="pod-type" className="adm-form-control" value={podForm.mediaType} onChange={(e) => setPodForm({ ...podForm, mediaType: e.target.value })}>
                    {PODCAST_MEDIA_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-status">Status</label>
                  <select id="pod-status" className="adm-form-control" value={podForm.status} onChange={(e) => setPodForm({ ...podForm, status: e.target.value })}>
                    <option>Published</option>
                    <option>Draft</option>
                  </select>
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-host">Host</label>
                  <input id="pod-host" className="adm-form-control" value={podForm.host} onChange={(e) => setPodForm({ ...podForm, host: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-guest">Guest</label>
                  <input id="pod-guest" className="adm-form-control" value={podForm.guest} onChange={(e) => setPodForm({ ...podForm, guest: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-duration">Duration</label>
                  <input id="pod-duration" className="adm-form-control" value={podForm.duration} onChange={(e) => setPodForm({ ...podForm, duration: e.target.value })} placeholder="18:24" />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-epnum">Episode Number</label>
                  <input id="pod-epnum" type="number" min="0" className="adm-form-control" value={podForm.episodeNumber} onChange={(e) => setPodForm({ ...podForm, episodeNumber: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-date">Published Date</label>
                  <input id="pod-date" type="date" className="adm-form-control" value={podForm.publishedDate} onChange={(e) => setPodForm({ ...podForm, publishedDate: e.target.value })} />
                </div>
                <div className="adm-form-group">
                  <label htmlFor="pod-thumb">Thumbnail URL</label>
                  <input id="pod-thumb" className="adm-form-control" value={podForm.thumbnailUrl} onChange={(e) => setPodForm({ ...podForm, thumbnailUrl: e.target.value })} />
                </div>
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="pod-embed">Video Embed / Watch URL (YouTube / Vimeo)</label>
                  <input id="pod-embed" className="adm-form-control" value={podForm.embedUrl} onChange={(e) => setPodForm({ ...podForm, embedUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
                </div>
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="pod-audio">Radio Audio URL</label>
                  <input id="pod-audio" className="adm-form-control" value={podForm.audioUrl} onChange={(e) => setPodForm({ ...podForm, audioUrl: e.target.value })} placeholder="/audio/episode.mp3 or https://storage.googleapis.com/…" />
                </div>
                <div className="adm-form-group adm-form-col-full">
                  <label htmlFor="pod-desc">Episode Notes / Description</label>
                  <textarea id="pod-desc" rows={4} className="adm-form-control" value={podForm.description} onChange={(e) => setPodForm({ ...podForm, description: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="adm-modal-footer">
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setPodModal(null)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Episode</button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback review modal */}
      {fbModal && (
        <div className="adm-modal-overlay" onClick={() => setFbModal(null)}>
          <form className="adm-modal-box" onSubmit={saveReview} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>Review Feedback — {fbModal.refNo}</h3>
              <button type="button" className="adm-btn-icon" onClick={() => setFbModal(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="adm-modal-body" style={{ display: 'grid', gap: 12 }}>
              <div style={{ fontSize: 13, color: '#475569' }}>
                <strong>{fbModal.name}</strong> · {fbModal.category} · {fbModal.rating ? `${fbModal.rating} / 5 stars` : 'No rating'}
                {fbModal.email ? <> · {fbModal.email}</> : null}
                {fbModal.phone ? <> · {fbModal.phone}</> : null}
              </div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.65, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 12 }}>{fbModal.message}</p>
              <div className="adm-form-group">
                <label htmlFor="fb-status">Moderation Status</label>
                <select id="fb-status" className="adm-form-control" value={fbForm.status} onChange={(e) => setFbForm({ ...fbForm, status: e.target.value })}>
                  {FEEDBACK_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="adm-form-group">
                <label htmlFor="fb-reply">Admin Reply (shown publicly when Published)</label>
                <textarea id="fb-reply" rows={4} className="adm-form-control" value={fbForm.adminReply} onChange={(e) => setFbForm({ ...fbForm, adminReply: e.target.value })} placeholder="Thank the reviewer and respond…" />
              </div>
            </div>
            <div className="adm-modal-footer">
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setFbModal(null)}>Cancel</button>
              <button
                type="button"
                className="adm-btn adm-btn-outline"
                onClick={async () => {
                  if (await jsonReq('/api/admin/feedback/', 'PATCH', { id: fbModal.id, status: 'Published', adminReply: fbForm.adminReply }, 'Feedback published.')) setFbModal(null);
                }}
              >
                Publish Now
              </button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Review</button>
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
        filenameBase={tab === 'vault' ? 'gsdd-vault-documents' : tab === 'podcast' ? 'gsdd-podcast-episodes' : tab === 'hr' ? 'gsdd-hr-policy' : 'gsdd-community-feedback'}
      />
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
