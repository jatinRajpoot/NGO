'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Video,
  Calendar,
  GraduationCap,
  Receipt,
  Briefcase,
  FolderKanban,
  Plus,
  Trash2,
  Download,
  ExternalLink,
  Eye,
  Award,
  Loader2,
  X,
} from 'lucide-react';
import {
  EVENT_TYPES,
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_MODES,
  INTERNSHIP_WORK_MODES,
  PROJECT_CATEGORIES,
} from '../../lib/operations-constants';
import { adminFetch, useDebouncedValue } from '../../lib/admin-fetch';
import ReportExportModal from '../../components/ReportExportModal';
import { INDIAN_STATES, getDistrictsForState } from '../../lib/geo-data';

const INTERNSHIP_DEPARTMENTS = [
  { group: 'Administrative', options: ['HR', 'Office Management', 'Data Entry', 'Administration'] },
  { group: 'Programs & Field Work', options: ['Field Work', 'Community Development', 'Health Programs', 'Education Programs'] },
  { group: 'Fundraising & Growth', options: ['Fundraising', 'Marketing', 'Social Media', 'Outreach'] },
  { group: 'Agriculture & Animal Husbandry Support', options: ['Agriculture Support', 'Animal Husbandry Support'] },
];

const COORDINATOR_TIERS = ['State Coordinator', 'District Coordinator', 'Block Coordinator', 'Panchayat Coordinator', 'General / Office'];

const SUB_MODULES = [
  { id: 'events', label: 'Event Management', icon: Calendar },
  { id: 'internships', label: 'Internship Management', icon: GraduationCap },
  { id: 'expenses', label: 'Expense Management', icon: Receipt },
  { id: 'jobs', label: 'Job Management', icon: Briefcase },
  { id: 'projects', label: 'Project Management', icon: FolderKanban },
  { id: 'videos', label: 'Video Management', icon: Video },
];

export default function OperationsManagementSection({ notify }) {
  const [mod, setMod] = useState('events');
  const [loading, setLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [internAll, setInternAll] = useState([]);
  const [editingInternId, setEditingInternId] = useState(null);

  // Videos
  const [videos, setVideos] = useState([]);
  const [videoSearch, setVideoSearch] = useState('');
  const debouncedVideoSearch = useDebouncedValue(videoSearch, 300);
  const [videoStatus, setVideoStatus] = useState('all');
  const [videoModal, setVideoModal] = useState(false);
  const [videoPreview, setVideoPreview] = useState(null);
  const [videoForm, setVideoForm] = useState({ title: '', videoUrl: '', category: 'Programs', description: '', status: 'Active' });

  // Events
  const [eventTab, setEventTab] = useState('all');
  const [events, setEvents] = useState([]);
  const [eventApplicants, setEventApplicants] = useState([]);
  const [eventModal, setEventModal] = useState(false);
  const [eventForm, setEventForm] = useState({
    title: '',
    eventType: EVENT_TYPES[0],
    date: new Date().toISOString().slice(0, 10),
    time: '10:30 AM',
    venue: '',
    capacity: '60',
    fee: '0',
    status: 'Active',
    description: '',
  });

  // Internships
  const [internTab, setInternTab] = useState('all');
  const [internships, setInternships] = useState([]);
  const [internApps, setInternApps] = useState([]);
  const [internModal, setInternModal] = useState(false);
  const [internForm, setInternForm] = useState({
    title: '',
    workMode: 'Office',
    type: 'Offline',
    category: 'Field Work',
    department: 'Field Work',
    skillsRequired: '',
    country: 'India',
    state: 'Bihar',
    district: 'Araria',
    city: 'Araria',
    startDate: '',
    endDate: '',
    duration: '8 Weeks',
    workingHours: '10:00 AM – 5:00 PM',
    fee: '0',
    seats: '15',
    stipend: 'No',
    stipendAmount: '',
    minQualification: 'Undergraduate / Graduate',
    ageRange: '18 – 35 years',
    language: 'Hindi / English',
    status: 'Active',
    description: '',
  });

  // Expenses
  const [expenses, setExpenses] = useState([]);
  const [expCategory, setExpCategory] = useState('all');
  const [expPreset, setExpPreset] = useState('all');
  const [expSelected, setExpSelected] = useState([]);
  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    title: '',
    category: EXPENSE_CATEGORIES[0],
    amount: '',
    paymentMode: 'UPI',
    payee: '',
    projectTitle: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [expFile, setExpFile] = useState(null);

  // Jobs
  const [jobTab, setJobTab] = useState('Active');
  const [jobs, setJobs] = useState([]);
  const [jobApps, setJobApps] = useState([]);
  const [jobModal, setJobModal] = useState(false);
  const [jobForm, setJobForm] = useState({
    title: '',
    jobType: 'Full-Time',
    experience: '1–3 Years',
    coordinatorTier: 'General / Office',
    state: 'Bihar',
    district: 'Araria',
    location: 'Araria, Bihar',
    fee: '0',
    status: 'Active',
    description: '',
  });

  // Projects
  const [prjTab, setPrjTab] = useState('all');
  const [projects, setProjects] = useState([]);
  const [prjModal, setPrjModal] = useState(false);
  const [prjForm, setPrjForm] = useState({
    title: '',
    category: 'Education',
    goalAmount: '200000',
    spentAmount: '0',
    status: 'Active',
    location: 'Araria, Bihar',
    description: '',
  });

  const loadCurrent = useCallback(async (signal) => {
    setLoading(true);
    try {
      if (mod === 'videos') {
        const res = await adminFetch(
          `/api/admin/operations/videos/?status=${encodeURIComponent(videoStatus)}&search=${encodeURIComponent(debouncedVideoSearch)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) setVideos(j.videos || []);
      } else if (mod === 'events') {
        const res = await adminFetch(`/api/admin/operations/events/?tab=${encodeURIComponent(eventTab)}`, {
          cache: 'no-store', signal,
        });
        const j = await res.json();
        if (j.ok) {
          if (eventTab === 'applicants') setEventApplicants(j.applicants || []);
          else setEvents(j.events || []);
        }
      } else if (mod === 'internships') {
        const res = await adminFetch(`/api/admin/operations/internships/?tab=${encodeURIComponent(internTab)}`, {
          cache: 'no-store', signal,
        });
        const j = await res.json();
        if (j.ok) {
          if (internTab === 'applications') setInternApps(j.applications || []);
          else setInternships(j.internships || []);
        }
      } else if (mod === 'expenses') {
        const res = await adminFetch(
          `/api/admin/operations/expenses/?category=${encodeURIComponent(expCategory)}&preset=${encodeURIComponent(expPreset)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) {
          setExpenses(j.expenses || []);
          setExpSelected([]);
        }
      } else if (mod === 'jobs') {
        const res = await adminFetch(`/api/admin/operations/jobs/?tab=${encodeURIComponent(jobTab)}`, {
          cache: 'no-store', signal,
        });
        const j = await res.json();
        if (j.ok) {
          if (jobTab === 'applications') setJobApps(j.applications || []);
          else setJobs(j.jobs || []);
        }
      } else if (mod === 'projects') {
        const apiTab = prjTab === 'upcoming' || prjTab === 'submitted' ? 'all' : prjTab;
        const res = await adminFetch(`/api/admin/operations/projects/?tab=${encodeURIComponent(apiTab)}`, {
          cache: 'no-store', signal,
        });
        const j = await res.json();
        if (j.ok) setProjects(j.projects || []);
      }
    } catch {
      // adminFetch resolves on failure; keep current lists.
    }
    if (!signal?.aborted) setLoading(false);
  }, [mod, videoStatus, debouncedVideoSearch, eventTab, internTab, expCategory, expPreset, jobTab, prjTab]);

  useEffect(() => {
    const controller = new AbortController();
    loadCurrent(controller.signal);
    return () => controller.abort();
  }, [loadCurrent]);

  const jsonReq = async (url, method, body, successMsg) => {
    if (method === 'DELETE' && !window.confirm('Delete the selected record(s)? This cannot be undone.')) return false;
    const res = await adminFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      notify?.(j?.error || res.error || 'Action failed.');
      return false;
    }
    notify?.(successMsg);
    await loadCurrent();
    return true;
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(expForm).forEach(([k, v]) => fd.append(k, String(v)));
    if (expFile) fd.append('attachment', expFile);
    const res = await adminFetch('/api/admin/operations/expenses/', { method: 'POST', body: fd });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      notify?.(j?.error || 'Could not record expense.');
      return;
    }
    setExpModal(false);
    setExpFile(null);
    await loadCurrent();
    notify?.('Expense recorded.');
  };

  useEffect(() => {
    if (mod !== 'internships') return undefined;
    const controller = new AbortController();
    adminFetch('/api/admin/operations/internships/?tab=all', { cache: 'no-store', signal: controller.signal })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setInternAll(j.internships || []); })
      .catch(() => { /* keep previous KPIs */ });
    return () => controller.abort();
  }, [mod]);

  const internKpis = useMemo(() => {
    const list = internAll.length ? internAll : internships;
    const by = (s) => list.filter((i) => String(i.status || '').toLowerCase() === s).length;
    return { total: list.length, active: by('active'), ongoing: by('ongoing'), completed: by('completed'), inactive: by('inactive') };
  }, [internAll, internships]);

  const displayProjects = useMemo(() => {
    if (prjTab === 'upcoming') return projects.filter((p) => String(p.status).toLowerCase() === 'upcoming');
    if (prjTab === 'submitted') return projects.filter((p) => String(p.status).toLowerCase() === 'submitted');
    return projects;
  }, [projects, prjTab]);

  const projectSummary = useMemo(() => {
    const goal = projects.reduce((a, p) => a + Number(p.goalAmount || 0), 0);
    const spent = projects.reduce((a, p) => a + Number(p.spentAmount || 0), 0);
    return { count: projects.length, incomeTarget: goal, expense: spent, remaining: goal - spent };
  }, [projects]);

  const exportConfig = useMemo(() => {
    if (mod === 'events') return {
      title: 'Events Report', filenameBase: 'events-report', rows: events, dateField: 'date', statusField: 'status', statuses: ['Active', 'Completed'],
      columns: [{ key: 'title', label: 'Event' }, { key: 'eventType', label: 'Type' }, { key: 'date', label: 'Date' }, { key: 'venue', label: 'Venue' }, { key: 'capacity', label: 'Capacity' }, { key: 'fee', label: 'Fee (₹)' }, { key: 'status', label: 'Status' }],
    };
    if (mod === 'internships') return {
      title: 'Internships Report', filenameBase: 'internships-report', rows: internships, dateField: 'startDate', statusField: 'status', statuses: ['Active', 'Ongoing', 'Completed', 'Inactive'],
      columns: [{ key: 'title', label: 'Internship' }, { key: 'category', label: 'Category/Department' }, { key: 'workMode', label: 'Type' }, { key: 'duration', label: 'Duration' }, { key: 'city', label: 'City' }, { key: 'state', label: 'State' }, { key: 'seats', label: 'Seats' }, { key: 'status', label: 'Status' }],
    };
    if (mod === 'expenses') return {
      title: 'Expenses Report', filenameBase: 'expenses-report', rows: expenses, dateField: 'date', statusField: 'category', statuses: EXPENSE_CATEGORIES,
      columns: [{ key: 'title', label: 'Title' }, { key: 'category', label: 'Category' }, { key: 'amount', label: 'Amount (₹)' }, { key: 'paymentMode', label: 'Mode' }, { key: 'payee', label: 'Payee' }, { key: 'date', label: 'Date' }],
    };
    if (mod === 'jobs') return {
      title: 'Jobs Report', filenameBase: 'jobs-report', rows: jobs, dateField: 'createdAt', statusField: 'status', statuses: ['Active', 'Inactive'],
      columns: [{ key: 'title', label: 'Role' }, { key: 'coordinatorTier', label: 'Coordinator Tier' }, { key: 'jobType', label: 'Type' }, { key: 'experience', label: 'Experience' }, { key: 'location', label: 'Location' }, { key: 'applicationsCount', label: 'Applications' }, { key: 'status', label: 'Status' }],
    };
    return {
      title: 'Projects Report', filenameBase: 'projects-report', rows: displayProjects, dateField: 'createdAt', statusField: 'status', statuses: ['Active', 'Upcoming', 'Submitted', 'Completed'],
      columns: [{ key: 'title', label: 'Project' }, { key: 'category', label: 'Category' }, { key: 'goalAmount', label: 'Goal (₹)' }, { key: 'spentAmount', label: 'Spent (₹)' }, { key: 'status', label: 'Status' }, { key: 'location', label: 'Location' }],
    };
  }, [mod, events, internships, expenses, jobs, displayProjects]);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>Operations Suite</h1>
        <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
          Manage Foundation Events, Internships, Expenses, Job Openings, Projects &amp; Videos.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {SUB_MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              type="button"
              className={`adm-btn adm-btn-sm ${mod === m.id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
              onClick={() => setMod(m.id)}
            >
              <Icon size={14} /> {m.label}
            </button>
          );
        })}
      </div>

      <div className="adm-card" style={{ padding: 20 }}>
        {/* EVENTS */}
        {mod === 'events' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All Events' },
                  { id: 'active', label: 'Active Events' },
                  { id: 'completed', label: 'Completed Events' },
                  { id: 'applicants', label: 'Event Applicants' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`adm-btn adm-btn-sm ${eventTab === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
                    onClick={() => setEventTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}><Download size={13} /> Export</button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setEventModal(true)}>
                  <Plus size={14} /> Add Event
                </button>
              </div>
            </div>
            {loading ? (
              <div style={{ padding: 30, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
            ) : eventTab === 'applicants' ? (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Applicant</th><th>Event</th><th>Email / Phone</th><th>City</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {eventApplicants.map((a) => (
                      <tr key={a.id}>
                        <td><strong>{a.name}</strong></td>
                        <td>{a.eventTitle}</td>
                        <td>{a.email} • {a.phone}</td>
                        <td>{a.city || '—'}</td>
                        <td><span className="adm-badge green">{a.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Event Title</th><th>Type</th><th>Date &amp; Venue</th><th>Capacity / Fee</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.id}>
                        <td><strong>{e.title}</strong></td>
                        <td>{e.eventType}</td>
                        <td><div>{e.date} • {e.time}</div><small style={{ color: '#64748b' }}>{e.venue}</small></td>
                        <td>{e.capacity} seats • Rs. {e.fee}</td>
                        <td><span className={`adm-badge ${e.status === 'Active' ? 'green' : 'blue'}`}>{e.status}</span></td>
                        <td>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => jsonReq('/api/admin/operations/events/', 'DELETE', { ids: [e.id] }, 'Event deleted.')}><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* INTERNSHIPS */}
        {mod === 'internships' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All Internships' },
                  { id: 'active', label: 'Active' },
                  { id: 'ongoing', label: 'Ongoing' },
                  { id: 'completed', label: 'Completed' },
                  { id: 'inactive', label: 'Inactive' },
                  { id: 'applications', label: 'Applicants & Certificates' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`adm-btn adm-btn-sm ${internTab === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
                    onClick={() => setInternTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Link href="/internships/verify-certificate" target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn-sm adm-btn-outline">
                  <ExternalLink size={13} /> Verify Portal
                </Link>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}><Download size={13} /> Export</button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => { setEditingInternId(null); setInternModal(true); }}>
                  <Plus size={14} /> Add Internship
                </button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 14 }}>
              {[
                { label: 'Total', value: internKpis.total },
                { label: 'Active', value: internKpis.active },
                { label: 'Ongoing', value: internKpis.ongoing },
                { label: 'Completed', value: internKpis.completed },
                { label: 'Inactive', value: internKpis.inactive },
              ].map((kpi) => (
                <div key={kpi.label} style={{ border: '1px solid #e2e8f0', borderTop: '3px solid #2563eb', borderRadius: 10, padding: 10, background: '#f8fafc' }}>
                  <div style={{ fontSize: 20, fontWeight: 800 }}>{kpi.value}</div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>{kpi.label}</div>
                </div>
              ))}
            </div>
            {loading ? (
              <div style={{ padding: 30, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
            ) : internTab === 'applications' ? (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Reference ID</th><th>Applicant</th><th>Internship</th><th>Qualification</th><th>Certificate ID</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {internApps.map((a) => (
                      <tr key={a.id}>
                        <td><code>{a.id}</code></td>
                        <td><strong>{a.applicantName}</strong><div><small>{a.email}</small></div></td>
                        <td>{a.internshipTitle}</td>
                        <td>{a.qualification || '—'}</td>
                        <td><code>{a.certificateId || 'Pending'}</code></td>
                        <td><span className={`adm-badge ${a.status === 'Approved' ? 'green' : 'amber'}`}>{a.status}</span></td>
                        <td>
                          {!a.certificateId && (
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-primary"
                              onClick={() => jsonReq('/api/admin/operations/internships/', 'PATCH', { applicationId: a.id, status: 'Approved' }, 'Internship certificate issued!')}
                            >
                              <Award size={13} /> Issue Cert
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr><th>Role</th><th>Work Mode</th><th>Location</th><th>Duration</th><th>Stipend</th><th>Seats</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {internships.map((i) => {
                      const mode = i.workMode || (i.type === 'Online' ? 'Remote' : i.type === 'Hybrid' ? 'Hybrid' : 'Office');
                      const stipendText = i.stipend === 'Yes' ? (i.stipendAmount ? `Paid (${i.stipendAmount})` : 'Paid') : 'Unpaid';
                      return (
                        <tr key={i.id}>
                          <td>
                            <strong>{i.title}</strong>
                            {i.minQualification ? <div><small style={{ color: '#64748b' }}>{i.minQualification}</small></div> : null}
                          </td>
                          <td><span className="adm-badge blue">{mode}</span></td>
                          <td>{[i.city, i.state].filter(Boolean).join(', ') || '—'}</td>
                          <td>{i.duration}</td>
                          <td>
                            <span className={`adm-badge ${i.stipend === 'Yes' ? 'green' : 'gray'}`}>{stipendText}</span>
                          </td>
                          <td>{i.seats}</td>
                          <td><span className="adm-badge green">{i.status}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" title="Edit internship" onClick={() => { setEditingInternId(i.id); setInternForm({ title: i.title || '', workMode: i.workMode || 'Office', type: i.type || (i.workMode === 'Remote' ? 'Online' : i.workMode === 'Hybrid' ? 'Hybrid' : 'Offline'), category: i.category || i.department || 'Field Work', department: i.department || i.category || 'Field Work', skillsRequired: i.skillsRequired || '', country: i.country || 'India', state: i.state || 'Bihar', district: i.district || i.city || 'Araria', city: i.city || i.district || 'Araria', startDate: i.startDate || '', endDate: i.endDate || '', duration: i.duration || '8 Weeks', workingHours: i.workingHours || '', fee: String(i.fee ?? '0'), seats: String(i.seats ?? '15'), stipend: i.stipend || 'No', stipendAmount: i.stipendAmount || '', minQualification: i.minQualification || 'Undergraduate / Graduate', ageRange: i.ageRange || '', language: i.language || 'Hindi / English', status: i.status || 'Active', description: i.description || '' }); setInternModal(true); }}>Edit</button>
                              <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => jsonReq('/api/admin/operations/internships/', 'DELETE', { ids: [i.id] }, 'Internship deleted.')}><Trash2 size={13} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* EXPENSES */}
        {mod === 'expenses' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
                  <option value="all">All Categories</option>
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={expPreset} onChange={(e) => setExpPreset(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="this_week">This Week</option>
                  <option value="this_month">This Month</option>
                  <option value="last_3_months">Last 3 Months</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {expSelected.length > 0 && (
                  <button type="button" className="adm-btn adm-btn-sm" style={{ background: '#dc2626', color: '#fff' }} onClick={() => jsonReq('/api/admin/operations/expenses/', 'DELETE', { ids: expSelected }, 'Expenses deleted.')}>
                    <Trash2 size={13} /> Bulk Delete ({expSelected.length})
                  </button>
                )}
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}>
                  <Download size={13} /> Export
                </button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setExpModal(true)}>
                  <Plus size={14} /> Add Expense
                </button>
              </div>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}><input type="checkbox" checked={expenses.length > 0 && expSelected.length === expenses.length} onChange={(e) => setExpSelected(e.target.checked ? expenses.map((x) => x.id) : [])} /></th>
                    <th>Title</th><th>Category</th><th>Amount</th><th>Mode</th><th>Attachment</th><th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((x) => (
                    <tr key={x.id}>
                      <td><input type="checkbox" checked={expSelected.includes(x.id)} onChange={() => setExpSelected((p) => p.includes(x.id) ? p.filter((i) => i !== x.id) : [...p, x.id])} /></td>
                      <td><strong>{x.title}</strong><div><small style={{ color: '#64748b' }}>{x.payee}</small></div></td>
                      <td>{x.category}</td>
                      <td><strong>Rs. {Number(x.amount).toLocaleString('en-IN')}</strong></td>
                      <td>{x.paymentMode}</td>
                      <td>{x.attachmentSrc ? <a href={x.attachmentSrc} target="_blank" rel="noopener noreferrer">View Bill</a> : '—'}</td>
                      <td>{x.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* JOBS */}
        {mod === 'jobs' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {[
                  { id: 'Active', label: 'Active Jobs' },
                  { id: 'Inactive', label: 'Inactive Jobs' },
                  { id: 'applications', label: 'Career Applications' },
                ].map((t) => (
                  <button key={t.id} type="button" className={`adm-btn adm-btn-sm ${jobTab === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setJobTab(t.id)}>{t.label}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}><Download size={13} /> Export</button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setJobModal(true)}>
                  <Plus size={14} /> Add Job
                </button>
              </div>
            </div>
            {jobTab === 'applications' ? (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Applicant</th><th>Job Title</th><th>Email / Phone</th><th>Experience</th></tr></thead>
                  <tbody>
                    {jobApps.map((a) => (
                      <tr key={a.id}><td><strong>{a.name}</strong></td><td>{a.jobTitle}</td><td>{a.email} • {a.phone}</td><td>{a.experience}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Role Title</th><th>Coordinator Tier</th><th>Type &amp; Experience</th><th>Location</th><th>Applications</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td><strong>{j.title}</strong></td>
                        <td><span className="adm-badge blue">{j.coordinatorTier || 'General / Office'}</span></td>
                        <td>{j.jobType} • {j.experience}</td>
                        <td>{j.location}</td>
                        <td>{j.applicationsCount}</td>
                        <td><span className={`adm-badge ${j.status === 'Active' ? 'green' : 'gray'}`}>{j.status}</span></td>
                        <td><button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => jsonReq('/api/admin/operations/jobs/', 'DELETE', { ids: [j.id] }, 'Job removed.')}><Trash2 size={13} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* PROJECTS */}
        {mod === 'projects' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: 'All Projects' },
                  { id: 'active', label: 'Active' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'submitted', label: 'Submitted' },
                  { id: 'completed', label: 'Completed' },
                ].map((t) => (
                  <button key={t.id} type="button" className={`adm-btn adm-btn-sm ${prjTab === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setPrjTab(t.id)}>{t.label}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}><Download size={13} /> Export</button>
                <Link href="/projects" target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn-sm adm-btn-outline"><ExternalLink size={13} /> Public Projects</Link>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setPrjModal(true)}><Plus size={14} /> New Project</button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 14 }}>
              {[
                { label: 'Projects', value: String(projectSummary.count) },
                { label: 'Total Income Target (Goal)', value: `₹${projectSummary.incomeTarget.toLocaleString('en-IN')}` },
                { label: 'Total Expense (Spent)', value: `₹${projectSummary.expense.toLocaleString('en-IN')}` },
                { label: 'Remaining', value: `₹${projectSummary.remaining.toLocaleString('en-IN')}` },
              ].map((kpi) => (
                <div key={kpi.label} style={{ border: '1px solid #e2e8f0', borderTop: '3px solid #059669', borderRadius: 10, padding: 10, background: '#f8fafc' }}>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>{kpi.value}</div>
                  <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>{kpi.label}</div>
                </div>
              ))}
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Project</th><th>Category</th><th>Goal vs Spent</th><th>Progress</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {displayProjects.map((p) => (
                    <tr key={p.id}>
                      <td><strong>{p.title}</strong><div><small style={{ color: '#64748b' }}>{p.location}</small></div></td>
                      <td>{p.category}</td>
                      <td>Rs. {Number(p.spentAmount).toLocaleString('en-IN')} / Rs. {Number(p.goalAmount).toLocaleString('en-IN')}</td>
                      <td><strong>{p.progressPercent}%</strong></td>
                      <td><span className={`adm-badge ${p.status === 'Completed' ? 'blue' : 'green'}`}>{p.status}</span></td>
                      <td><button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => jsonReq('/api/admin/operations/projects/', 'DELETE', { ids: [p.id] }, 'Project removed.')}><Trash2 size={13} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* VIDEOS */}
        {mod === 'videos' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 8, flex: '1 1 280px' }}>
                <input value={videoSearch} onChange={(e) => setVideoSearch(e.target.value)} placeholder="Search videos by title, link..." style={{ flex: 1, padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} />
                <select value={videoStatus} onChange={(e) => setVideoStatus(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}>
                  <option value="all">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
              <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setVideoModal(true)}><Plus size={14} /> Add Video</button>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Video Title</th><th>Category</th><th>Link</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {videos.map((v) => (
                    <tr key={v.id}>
                      <td><strong>{v.title}</strong></td>
                      <td>{v.category}</td>
                      <td><small>{v.videoUrl}</small></td>
                      <td><span className="adm-badge green">{v.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setVideoPreview(v)}><Eye size={13} /></button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => jsonReq('/api/admin/operations/videos/', 'DELETE', { ids: [v.id] }, 'Video deleted.')}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add Video Modal */}
      {videoModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setVideoModal(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); if (await jsonReq('/api/admin/operations/videos/', 'POST', videoForm, 'Video added.')) setVideoModal(false); }} style={{ width: 'min(480px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Add Video</h3>
            <input required placeholder="Video Title *" value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input required type="url" placeholder="HTTPS YouTube or Vimeo URL *" value={videoForm.videoUrl} onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input placeholder="Category" value={videoForm.category} onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <textarea rows={2} placeholder="Description" value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setVideoModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Video</button>
            </div>
          </form>
        </div>
      )}

      {/* Video Preview Modal */}
      {videoPreview && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.75)', padding: 16 }} onClick={() => setVideoPreview(null)}>
          <div style={{ width: 'min(680px, 100%)', background: '#0f172a', color: '#fff', borderRadius: 12, padding: 18 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong>{videoPreview.title}</strong>
              <button type="button" onClick={() => setVideoPreview(null)} style={{ background: 'transparent', border: 0, color: '#fff', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <iframe src={videoPreview.embedUrl} title={videoPreview.title} style={{ width: '100%', aspectRatio: '16/9', border: 0, borderRadius: 8 }} allowFullScreen />
          </div>
        </div>
      )}

      {/* Add Event Modal */}
      {eventModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setEventModal(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); if (await jsonReq('/api/admin/operations/events/', 'POST', eventForm, 'Event created.')) setEventModal(false); }} style={{ width: 'min(500px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Create Event</h3>
            <input required placeholder="Event Title *" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <select value={eventForm.eventType} onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
              {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input required type="date" value={eventForm.date} onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input placeholder="Time" value={eventForm.time} onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <input required placeholder="Venue *" value={eventForm.venue} onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
              <input type="number" min="1" placeholder="Capacity" value={eventForm.capacity} onChange={(e) => setEventForm({ ...eventForm, capacity: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input type="number" min="0" placeholder="Fee Rs." value={eventForm.fee} onChange={(e) => setEventForm({ ...eventForm, fee: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <select value={eventForm.status} onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <textarea rows={2} placeholder="Description" value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setEventModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Event</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Internship Modal */}
      {internModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setInternModal(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); const payload = { ...internForm, city: internForm.district || internForm.city }; if (editingInternId) { if (await jsonReq('/api/admin/operations/internships/', 'PATCH', { id: editingInternId, ...payload }, 'Internship updated.')) { setInternModal(false); setEditingInternId(null); } } else if (await jsonReq('/api/admin/operations/internships/', 'POST', payload, 'Internship created.')) setInternModal(false); }} style={{ width: 'min(620px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10, maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>{editingInternId ? 'Edit Internship' : 'Add New Internship'}</h3>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Internship Title *
              <input required placeholder="Internship Title *" value={internForm.title} onChange={(e) => setInternForm({ ...internForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Category / Department
                <select value={internForm.category} onChange={(e) => setInternForm({ ...internForm, category: e.target.value, department: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  {INTERNSHIP_DEPARTMENTS.map((g) => (
                    <optgroup key={g.group} label={g.group}>
                      {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Type (Offline / Online / Hybrid)
                <select aria-label="Internship Type" value={internForm.type || 'Offline'} onChange={(e) => { const t = e.target.value; const wm = t === 'Online' ? 'Remote' : t === 'Hybrid' ? 'Hybrid' : 'Office'; setInternForm({ ...internForm, type: t, workMode: wm }); }} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  <option value="Offline">Offline</option>
                  <option value="Online">Online</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
                <small style={{ color: '#64748b', fontWeight: 400 }}>Stored as work mode: {internForm.workMode} ({INTERNSHIP_WORK_MODES.join(', ')} legacy values remain compatible).</small>
              </label>
            </div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Skills Required
              <input placeholder="e.g. MS Excel, Communication, Data Entry" value={internForm.skillsRequired} onChange={(e) => setInternForm({ ...internForm, skillsRequired: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>State
                <select value={internForm.state} onChange={(e) => { const s = e.target.value; const ds = getDistrictsForState(s); setInternForm({ ...internForm, state: s, district: ds[0] || '', city: ds[0] || '' }); }} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>District
                <select value={internForm.district || internForm.city} onChange={(e) => setInternForm({ ...internForm, district: e.target.value, city: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  {(getDistrictsForState(internForm.state).length ? getDistrictsForState(internForm.state) : [internForm.city || internForm.district || '']).filter(Boolean).map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Start Date
                <input type="date" value={internForm.startDate || ''} onChange={(e) => setInternForm({ ...internForm, startDate: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>End Date
                <input type="date" value={internForm.endDate || ''} onChange={(e) => setInternForm({ ...internForm, endDate: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Duration *
                <input required placeholder="Duration (e.g. 8 Weeks) *" value={internForm.duration} onChange={(e) => setInternForm({ ...internForm, duration: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Working Hours
                <input placeholder="Working Hours" value={internForm.workingHours} onChange={(e) => setInternForm({ ...internForm, workingHours: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Stipend Offered
                <select aria-label="Stipend" value={internForm.stipend} onChange={(e) => setInternForm({ ...internForm, stipend: e.target.value, stipendAmount: e.target.value === 'No' ? '' : internForm.stipendAmount })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  <option value="No">No — Unpaid / Volunteer</option>
                  <option value="Yes">Yes — Paid Stipend</option>
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Stipend Amount
                <input
                  placeholder={internForm.stipend === 'Yes' ? 'Stipend Amount (e.g. ₹5,000 / month)' : 'Stipend Amount (optional if Paid)'}
                  value={internForm.stipendAmount}
                  disabled={internForm.stipend !== 'Yes'}
                  onChange={(e) => setInternForm({ ...internForm, stipendAmount: e.target.value })}
                  style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4, background: internForm.stipend === 'Yes' ? '#fff' : '#f8fafc' }}
                />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Application Fee (₹)
                <input type="number" min="0" placeholder="Application Fee (₹)" value={internForm.fee} onChange={(e) => setInternForm({ ...internForm, fee: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
                <small style={{ color: '#64748b', fontWeight: 400 }}>Payment gateway triggers only if fee &gt; 0.</small>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Total Seats
                <input type="number" min="1" placeholder="Total Seats" value={internForm.seats} onChange={(e) => setInternForm({ ...internForm, seats: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Qualification
                <select value={internForm.minQualification} onChange={(e) => setInternForm({ ...internForm, minQualification: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  <option>10th Pass</option>
                  <option>12th Pass</option>
                  <option>Undergraduate / Graduate</option>
                  <option>Post Graduate</option>
                  <option>Any</option>
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Age Range
                <input placeholder="Age Range (e.g. 18 – 35 years)" value={internForm.ageRange} onChange={(e) => setInternForm({ ...internForm, ageRange: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Language Preference
                <select value={internForm.language} onChange={(e) => setInternForm({ ...internForm, language: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  <option>Hindi / English</option>
                  <option>Hindi</option>
                  <option>English</option>
                  <option>Regional Language</option>
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Status: Active / Ongoing / Completed / Inactive
                <select aria-label="Status" value={internForm.status} onChange={(e) => setInternForm({ ...internForm, status: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  <option value="Active">Active</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>
            <textarea rows={2} placeholder="Description / Responsibilities" value={internForm.description} onChange={(e) => setInternForm({ ...internForm, description: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setInternModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Internship</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Expense Modal */}
      {expModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setExpModal(false)}>
          <form onSubmit={handleSaveExpense} style={{ width: 'min(500px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Record Expense &amp; Voucher</h3>
            <input required placeholder="Expense Title *" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={expForm.paymentMode} onChange={(e) => setExpForm({ ...expForm, paymentMode: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                {EXPENSE_PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input required type="number" min="1" placeholder="Amount Rs. *" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <input placeholder="Payee / Vendor" value={expForm.payee} onChange={(e) => setExpForm({ ...expForm, payee: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={(e) => setExpFile(e.target.files?.[0] || null)} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setExpModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Expense</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Job Modal */}
      {jobModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setJobModal(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); const payload = { ...jobForm, location: jobForm.district && jobForm.state ? `${jobForm.district}, ${jobForm.state}` : jobForm.location }; if (await jsonReq('/api/admin/operations/jobs/', 'POST', payload, 'Job published.')) setJobModal(false); }} style={{ width: 'min(520px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Post Career Opening</h3>
            <input required placeholder="Job Title *" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <label style={{ fontSize: 12, fontWeight: 700 }}>Coordinator Tier
              <select value={jobForm.coordinatorTier} onChange={(e) => setJobForm({ ...jobForm, coordinatorTier: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                {COORDINATOR_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <small style={{ color: '#64748b', fontWeight: 400 }}>Jobs created for a tier appear under that filter on the public /jobs page.</small>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>State
                <select value={jobForm.state} onChange={(e) => { const s = e.target.value; const ds = getDistrictsForState(s); setJobForm({ ...jobForm, state: s, district: ds[0] || '', location: ds[0] ? `${ds[0]}, ${s}` : jobForm.location }); }} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>District
                <select value={jobForm.district} onChange={(e) => setJobForm({ ...jobForm, district: e.target.value, location: `${e.target.value}, ${jobForm.state}` })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                  {(getDistrictsForState(jobForm.state).length ? getDistrictsForState(jobForm.state) : [jobForm.district]).filter(Boolean).map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
            </div>
            <input required placeholder="Location *" value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input placeholder="Job Type (Full-Time)" value={jobForm.jobType} onChange={(e) => setJobForm({ ...jobForm, jobType: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input placeholder="Experience" value={jobForm.experience} onChange={(e) => setJobForm({ ...jobForm, experience: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <textarea rows={3} placeholder="Description" value={jobForm.description} onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setJobModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Save Job</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Project Modal */}
      {prjModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setPrjModal(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); if (await jsonReq('/api/admin/operations/projects/', 'POST', prjForm, 'Project created.')) setPrjModal(false); }} style={{ width: 'min(480px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Create Programme Project</h3>
            <input required placeholder="Project Title *" value={prjForm.title} onChange={(e) => setPrjForm({ ...prjForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <select value={prjForm.category} onChange={(e) => setPrjForm({ ...prjForm, category: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
              {PROJECT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input required type="number" min="100" placeholder="Goal Rs. *" value={prjForm.goalAmount} onChange={(e) => setPrjForm({ ...prjForm, goalAmount: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input type="number" min="0" placeholder="Spent Rs." value={prjForm.spentAmount} onChange={(e) => setPrjForm({ ...prjForm, spentAmount: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <select aria-label="Project Status" value={prjForm.status} onChange={(e) => setPrjForm({ ...prjForm, status: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <option value="Active">Active</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Submitted">Submitted</option>
                <option value="Completed">Completed</option>
              </select>
              <input placeholder="Location" value={prjForm.location} onChange={(e) => setPrjForm({ ...prjForm, location: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <textarea rows={2} placeholder="Description" value={prjForm.description} onChange={(e) => setPrjForm({ ...prjForm, description: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setPrjModal(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary">Create Project</button>
            </div>
          </form>
        </div>
      )}

      <ReportExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={exportConfig.title}
        subtitle="Choose a date range, status and format. PDF / Excel / CSV."
        filenameBase={exportConfig.filenameBase}
        columns={exportConfig.columns}
        rows={exportConfig.rows}
        dateField={exportConfig.dateField}
        statusField={exportConfig.statusField}
        statuses={exportConfig.statuses}
        summaryCards={
          mod === 'projects'
            ? [
                { label: 'Projects', value: String(projectSummary.count) },
                { label: 'Income Target', value: `₹${projectSummary.incomeTarget.toLocaleString('en-IN')}` },
                { label: 'Expense (Spent)', value: `₹${projectSummary.expense.toLocaleString('en-IN')}` },
              ]
            : mod === 'internships'
              ? [
                  { label: 'Total', value: String(internKpis.total) },
                  { label: 'Active', value: String(internKpis.active) },
                  { label: 'Ongoing', value: String(internKpis.ongoing) },
                  { label: 'Completed', value: String(internKpis.completed) },
                ]
              : mod === 'expenses'
                ? [{ label: 'Total Expenses', value: String(expenses.length) }, { label: 'Total Amount', value: `₹${expenses.reduce((a, x) => a + Number(x.amount || 0), 0).toLocaleString('en-IN')}` }]
                : undefined
        }
      />
    </div>
  );
}
