'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  Award,
  Bell,
  BadgeCheck,
  Shield,
  Plus,
  Trash2,
  Download,
  Edit2,
  CheckCircle2,
  Ban,
  Loader2,
  KeyRound,
  X,
} from 'lucide-react';
import { adminFetch, useDebouncedValue } from '../../lib/admin-fetch';
import ReportExportModal from '../../components/ReportExportModal';
import RichTextEditor from './RichTextEditor';
import { INDIAN_STATES, getDistrictsForState } from '../../lib/geo-data';

const CERT_DESIGNS = ['Classic Navy Emblem', 'Royal Gold Seal', 'Modern Minimal Crest'];

function stripHtml(html) {
  return String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value).slice(0, 10) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function humanAddedBy(member) {
  const raw = String(member?.addedBy || '').trim();
  if (!raw) return 'Self';
  if (/self/i.test(raw)) return 'Self';
  if (/admin/i.test(raw)) return 'Admin Office';
  return raw;
}

function ReconciliationQueue({ kind, notify, onSaved }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isFee = kind === 'fee_payment';

  useEffect(() => {
    const controller = new AbortController();
    adminFetch('/api/admin/reconcile/', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Unable to load pending records.');
        const data = await response.json();
        setRows((isFee ? data.pendingFeePayments : data.pendingCertificates) || []);
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [isFee]);

  async function review(row, action) {
    if (isFee && action === 'approve' && !window.confirm('Confirm this reference matches a received membership payment.')) return;
    setError('');
    setSaving(true);
    try {
      const response = await adminFetch('/api/admin/reconcile/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, action, id: row.id, bankRef: isFee ? row.utr : undefined }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || 'Unable to save review.');
      setRows(current => current.filter(item => item.id !== row.id));
      notify?.(action === 'approve' ? (isFee ? 'Membership fee verified.' : 'Visitor certificate issued.') : 'Request rejected.');
      await onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h2>{isFee ? 'Pending membership fee payments' : 'Pending visitor certificate requests'}</h2>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <p role="status">Loading pending records…</p>}
      {rows?.length === 0 && <p>No pending records.</p>}
      {!!rows?.length && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Submitted by</th><th>{isFee ? 'Payment reference and amount' : 'Visit and purpose'}</th><th>Actions</th></tr></thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id}>
                  <td>{isFee ? row.memberName : row.recipient}</td>
                  <td>{isFee ? row.utr + ' · ₹' + row.amount : row.date + ' · ' + row.purpose}</td>
                  <td>
                    <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" disabled={saving} onClick={() => review(row, 'approve')}>{isFee ? 'Verify payment' : 'Issue certificate'}</button>{' '}
                    <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" disabled={saving} onClick={() => review(row, 'reject')}>Reject</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function MembershipSuiteSection({ notify, initialModule = 'members' }) {
  const [module, setModule] = useState(initialModule); // 'members' | 'designations' | 'notices' | 'certificates' | 'management'
  const [loading, setLoading] = useState(true);

  // Members
  const [memTab, setMemTab] = useState('all'); // 'all' | 'inactive' | 'active' | 'blocked' | 'paid' | 'pending'
  const [memSearch, setMemSearch] = useState('');
  const debouncedMemSearch = useDebouncedValue(memSearch, 300);
  const [members, setMembers] = useState([]);
  const [allMembersForCounts, setAllMembersForCounts] = useState([]);
  const [memStateFilter, setMemStateFilter] = useState('all');
  const [memDistrictFilter, setMemDistrictFilter] = useState('all');
  const [memDesignationFilter, setMemDesignationFilter] = useState('all');
  const [memExportOpen, setMemExportOpen] = useState(false);
  const [desExportOpen, setDesExportOpen] = useState(false);
  const [desSearch, setDesSearch] = useState('');
  const [allDesignations, setAllDesignations] = useState([]);
  const [confirmAction, setConfirmAction] = useState(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [memSelected, setMemSelected] = useState([]);
  const [memModal, setMemModal] = useState(false);
  const [passwordMember, setPasswordMember] = useState(null);
  const [initialPassword, setInitialPassword] = useState('');
  const [memForm, setMemForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: 'Male',
    maritalStatus: 'Single',
    bloodGroup: 'O+',
    category: 'General',
    occupation: '',
    state: 'Bihar',
    district: 'Araria',
    designation: 'General Member',
    membershipFee: '500',
    paymentMode: 'Cash/UPI Received by Admin',
    accountStatus: 'Active',
  });

  // Designations
  const [desFilter, setDesFilter] = useState('all');
  const [designations, setDesignations] = useState([]);
  const [desSelected, setDesSelected] = useState([]);
  const [desModal, setDesModal] = useState(false);
  const [desForm, setDesForm] = useState({ title: '', feeRs: '500', validityYears: '1', renewalFeeRs: '', benefitsSummary: '', status: 1 });

  // Notices
  const [noticeTab, setNoticeTab] = useState('send'); // 'send' | 'history'
  const [notices, setNotices] = useState([]);
  const [noticeSelected, setNoticeSelected] = useState([]);
  const [noticeForm, setNoticeForm] = useState({ title: '', message: '', recipientIds: ['all'] });

  // Certificates
  const [certTab, setCertTab] = useState('active');
  const [certificates, setCertificates] = useState([]);
  const [certSelected, setCertSelected] = useState([]);
  const [certForm, setCertForm] = useState({
    kind: 'Visitor',
    recipientName: '',
    memberRegNo: '',
    program: '',
    design: CERT_DESIGNS[0],
  });

  // Management Body
  const [mgmtTab, setMgmtTab] = useState('all');
  const [mgmtList, setMgmtList] = useState([]);
  const [mgmtSelected, setMgmtSelected] = useState([]);
  const [mgmtModal, setMgmtModal] = useState(false);
  const [mgmtForm, setMgmtForm] = useState({ name: '', designation: '', about: '', displayOrder: '1', status: 'Active' });

  const loadCurrent = useCallback(async (signal) => {
    setLoading(true);
    try {
      if (module === 'members') {
        const apiTab = memTab === 'paid' || memTab === 'pending' ? 'all' : memTab;
        const res = await adminFetch(
          `/api/admin/membership-suite/members/?tab=${encodeURIComponent(apiTab)}&search=${encodeURIComponent(debouncedMemSearch)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) {
          setMembers(j.members || []);
          setMemSelected([]);
        }
      } else if (module === 'designations') {
        const res = await adminFetch(
          `/api/admin/membership-suite/designations/?status=${encodeURIComponent(desFilter)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) {
          setDesignations(j.designations || []);
          setDesSelected([]);
        }
      } else if (module === 'notices') {
        const [nRes, mRes] = await Promise.all([
          adminFetch('/api/admin/membership-suite/notices/', { cache: 'no-store', signal }),
          adminFetch('/api/admin/membership-suite/members/?tab=active', { cache: 'no-store', signal }),
        ]);
        const nJson = await nRes.json();
        const mJson = await mRes.json();
        if (nJson.ok) {
          setNotices(nJson.notices || []);
          setNoticeSelected([]);
        }
        if (mJson.ok) setMembers(mJson.members || []);
      } else if (module === 'certificates') {
        const res = await adminFetch('/api/admin/membership-suite/certificates/?status=active', { cache: 'no-store', signal });
        const j = await res.json();
        if (j.ok) {
          setCertificates(j.certificates || []);
          setCertSelected([]);
        }
      } else if (module === 'management') {
        const res = await adminFetch(
          `/api/admin/membership-suite/management-body/?tab=${encodeURIComponent(mgmtTab)}`,
          { cache: 'no-store', signal }
        );
        const j = await res.json();
        if (j.ok) {
          setMgmtList(j.members || []);
          setMgmtSelected([]);
        }
      }
    } catch {
      // adminFetch resolves on failure; keep current lists.
    }
    if (!signal?.aborted) setLoading(false);
  }, [module, memTab, debouncedMemSearch, desFilter, mgmtTab]);

  useEffect(() => {
    const controller = new AbortController();
    loadCurrent(controller.signal);
    return () => controller.abort();
  }, [loadCurrent]);

  // Live counts + filter-option sources (full lists, independent of the
  // currently filtered server page) — built from existing GET endpoints.
  useEffect(() => {
    if (module !== 'members') return undefined;
    const controller = new AbortController();
    adminFetch('/api/admin/membership-suite/members/?tab=all', { cache: 'no-store', signal: controller.signal })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setAllMembersForCounts(j.members || []); })
      .catch(() => { /* keep previous counts */ });
    adminFetch('/api/admin/membership-suite/designations/?status=all', { cache: 'no-store', signal: controller.signal })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setAllDesignations(j.designations || []); })
      .catch(() => { /* keep previous options */ });
    return () => controller.abort();
  }, [module]);

  useEffect(() => {
    if (module !== 'designations') return undefined;
    const controller = new AbortController();
    adminFetch('/api/admin/membership-suite/designations/?status=all', { cache: 'no-store', signal: controller.signal })
      .then((r) => r.json())
      .then((j) => { if (j.ok) setAllDesignations(j.designations || []); })
      .catch(() => { /* keep previous KPIs */ });
    return () => controller.abort();
  }, [module]);

  const memCounts = useMemo(() => {
    const list = allMembersForCounts.length ? allMembersForCounts : members;
    const byAccount = (s) => list.filter((m) => String(m.accountStatus || '').toLowerCase() === s).length;
    const paid = list.filter((m) => /paid|success/i.test(String(m.paymentStatus || ''))).length;
    const pendingPay = list.filter((m) => /pending/i.test(String(m.paymentStatus || ''))).length;
    return {
      all: list.length,
      active: byAccount('active'),
      inactive: byAccount('inactive'),
      blocked: byAccount('blocked'),
      paid,
      pending: pendingPay,
    };
  }, [allMembersForCounts, members]);

  const memDistricts = useMemo(() => (memStateFilter === 'all' ? [] : getDistrictsForState(memStateFilter)), [memStateFilter]);

  const filteredMembers = useMemo(() => {
    let list = members;
    if (memTab === 'paid') list = list.filter((m) => /paid|success/i.test(String(m.paymentStatus || '')));
    if (memTab === 'pending') list = list.filter((m) => /pending/i.test(String(m.paymentStatus || '')));
    if (memStateFilter !== 'all') list = list.filter((m) => String(m.state || '').toLowerCase() === memStateFilter.toLowerCase());
    if (memDistrictFilter !== 'all') list = list.filter((m) => String(m.district || '').toLowerCase() === memDistrictFilter.toLowerCase());
    if (memDesignationFilter !== 'all') list = list.filter((m) => String(m.designation || '') === memDesignationFilter);
    return list;
  }, [members, memTab, memStateFilter, memDistrictFilter, memDesignationFilter]);

  const desKpis = useMemo(() => {
    const list = allDesignations.length ? allDesignations : designations;
    const active = list.filter((d) => Number(d.status) === 1);
    const avgFee = active.length ? Math.round(active.reduce((a, d) => a + Number(d.feeRs || 0), 0) / active.length) : 0;
    return { total: list.length, active: active.length, inactive: list.length - active.length, avgFee };
  }, [allDesignations, designations]);

  const filteredDesignations = useMemo(() => {
    const q = desSearch.trim().toLowerCase();
    if (!q) return designations;
    return designations.filter((d) => `${d.title || ''} ${d.benefitsSummary || ''}`.toLowerCase().includes(q));
  }, [designations, desSearch]);

  const jsonReq = async (url, method, body, successMsg) => {
    if (method === 'DELETE' && !window.confirm('Delete the selected record(s)? This cannot be undone.')) return null;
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
    await loadCurrent();
    return j;
  };

  const toggleNoticeRecipient = (id) => {
    if (id === 'all') {
      setNoticeForm((f) => ({ ...f, recipientIds: ['all'] }));
      return;
    }
    setNoticeForm((f) => {
      const withoutAll = f.recipientIds.filter((x) => x !== 'all');
      const next = withoutAll.includes(id) ? withoutAll.filter((x) => x !== id) : [...withoutAll, id];
      return { ...f, recipientIds: next.length ? next : ['all'] };
    });
  };

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>Membership, Certificates &amp; Governance Suite</h1>
        <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
          Full member lifecycle &amp; referrals, designations with renewal fees, multi-select notices, certificate templates, and management body directory.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {[
          { id: 'members', label: 'Members Directory', icon: Users },
          { id: 'fees', label: 'Fee Payments', icon: CheckCircle2 },
          { id: 'designations', label: 'Designations', icon: BadgeCheck },
          { id: 'notices', label: 'Member Notices', icon: Bell },
          { id: 'certificates', label: 'Member & Visitor Certificates', icon: Award },
          { id: 'management', label: 'Management Body', icon: Shield },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`adm-btn adm-btn-sm ${module === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
              onClick={() => setModule(t.id)}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="adm-card" style={{ padding: 20 }}>
        {module === 'fees' && <ReconciliationQueue kind="fee_payment" notify={notify} />}

        {/* MEMBERS */}
        {module === 'members' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', label: `All (${memCounts.all})` },
                  { id: 'active', label: `Active (${memCounts.active})` },
                  { id: 'inactive', label: `Inactive (${memCounts.inactive})` },
                  { id: 'blocked', label: `Blocked (${memCounts.blocked})` },
                  { id: 'paid', label: `Payment Done (${memCounts.paid})` },
                  { id: 'pending', label: `Payment Pending (${memCounts.pending})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`adm-btn adm-btn-sm ${memTab === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
                    onClick={() => setMemTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {memSelected.length > 0 && (
                  <button
                    type="button"
                    className="adm-btn adm-btn-sm"
                    style={{ background: '#dc2626', color: '#fff' }}
                    onClick={() => setConfirmAction({
                      title: 'Delete selected members?',
                      body: `Delete ${memSelected.length} selected member(s)? This cannot be undone.`,
                      confirmLabel: 'Delete',
                      danger: true,
                      onConfirm: () => jsonReq('/api/admin/membership-suite/members/', 'DELETE', { ids: memSelected }, 'Members deleted.'),
                    })}
                  >
                    <Trash2 size={13} /> Bulk Delete ({memSelected.length})
                  </button>
                )}
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setMemExportOpen(true)}>
                  <Download size={13} /> Export
                </button>
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => setMemModal(true)}>
                  <Plus size={14} /> Add Member
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                value={memSearch}
                onChange={(e) => setMemSearch(e.target.value)}
                placeholder="Search by name, mobile, email, registration no…"
                style={{ flex: '1 1 260px', maxWidth: 380, padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }}
              />
              <select value={memStateFilter} onChange={(e) => { setMemStateFilter(e.target.value); setMemDistrictFilter('all'); }} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} aria-label="Filter by state">
                <option value="all">All States</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={memDistrictFilter} onChange={(e) => setMemDistrictFilter(e.target.value)} disabled={memStateFilter === 'all'} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} aria-label="Filter by district">
                <option value="all">All Districts</option>
                {memDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <select value={memDesignationFilter} onChange={(e) => setMemDesignationFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} aria-label="Filter by designation">
                <option value="all">All Designations</option>
                {(allDesignations.length ? allDesignations : []).map((d) => <option key={d.id || d.title} value={d.title}>{d.title}</option>)}
              </select>
              {(memSearch || memStateFilter !== 'all' || memDesignationFilter !== 'all') && (
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => { setMemSearch(''); setMemStateFilter('all'); setMemDistrictFilter('all'); setMemDesignationFilter('all'); }}>Clear Filters</button>
              )}
            </div>

            {loading ? (
              <div style={{ padding: 30, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th style={{ width: 34 }}><input type="checkbox" checked={filteredMembers.length > 0 && memSelected.length === filteredMembers.length} onChange={(e) => setMemSelected(e.target.checked ? filteredMembers.map((m) => m.id) : [])} /></th>
                      <th>Member &amp; Mobile</th>
                      <th>District / State</th>
                      <th>Designation &amp; Fee</th>
                      <th>Added By</th>
                      <th>Joined</th>
                      <th>Payment</th>
                      <th>Referrals</th>
                      <th>Account</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMembers.map((m) => {
                      const isPaid = /paid|success/i.test(String(m.paymentStatus || ''));
                      return (
                        <tr key={m.id}>
                          <td><input type="checkbox" checked={memSelected.includes(m.id)} onChange={() => setMemSelected((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))} /></td>
                          <td>
                            <div><strong>{m.name}</strong> ({m.regNo})</div>
                            <small style={{ color: '#64748b' }}>{m.mobile} • {m.email}</small>
                          </td>
                          <td>{m.district}, {m.state}</td>
                          <td>
                            <div>{m.designation}</div>
                            <small style={{ color: '#64748b' }}>Rs. {m.membershipFee}</small>
                          </td>
                          <td>{humanAddedBy(m)}</td>
                          <td>{fmtDate(m.joinedDate || m.createdAt || m.created_at)}</td>
                          <td><span className={`adm-badge ${isPaid ? 'green' : 'amber'}`}>{m.paymentStatus || 'Pending'}</span></td>
                          <td>{m.referredCount || 0} joined • Rs. {m.referredDonationsTotal || 0}</td>
                          <td>
                            <span className={`adm-badge ${m.accountStatus === 'Active' ? 'green' : m.accountStatus === 'Blocked' ? 'red' : 'amber'}`}>
                              {m.accountStatus}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {m.accountStatus !== 'Active' && (
                                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#059669' }} title="Verify & Activate" onClick={() => setConfirmAction({
                                  title: 'Activate Member?',
                                  body: `Activate '${m.name}'? They will be able to access their account.`,
                                  confirmLabel: 'Activate',
                                  danger: false,
                                  onConfirm: () => jsonReq('/api/admin/membership-suite/members/', 'PATCH', { id: m.id, accountStatus: 'Active', verified: true }, `${m.name} activated!`),
                                })}>
                                  <CheckCircle2 size={13} /> Activate
                                </button>
                              )}
                              {!m.hasPassword && (
                                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" aria-label={'Set initial password for ' + m.name} onClick={() => { setInitialPassword(''); setPasswordMember(m); }}>
                                  <KeyRound size={13} />
                                </button>
                              )}
                              <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#b45309' }} title={m.accountStatus === 'Blocked' ? 'Unblock' : 'Block'} onClick={() => setConfirmAction({
                                title: m.accountStatus === 'Blocked' ? 'Unblock Member?' : 'Block Member?',
                                body: m.accountStatus === 'Blocked' ? `Unblock '${m.name}'? They will regain account access.` : `Block '${m.name}'? They will lose account access until unblocked.`,
                                confirmLabel: m.accountStatus === 'Blocked' ? 'Unblock' : 'Block',
                                danger: m.accountStatus !== 'Blocked',
                                onConfirm: () => jsonReq('/api/admin/membership-suite/members/', 'PATCH', { id: m.id, accountStatus: m.accountStatus === 'Blocked' ? 'Active' : 'Blocked' }, 'Member status updated.'),
                              })}>
                                <Ban size={13} /> {m.accountStatus === 'Blocked' ? 'Unblock' : 'Block'}
                              </button>
                              <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} title="Delete member" onClick={() => setConfirmAction({
                                title: 'Delete Member?',
                                body: `Delete '${m.name}' (${m.regNo})? This cannot be undone.`,
                                confirmLabel: 'Delete',
                                danger: true,
                                onConfirm: () => jsonReq('/api/admin/membership-suite/members/', 'DELETE', { ids: [m.id] }, 'Member deleted.'),
                              })}>
                                <Trash2 size={13} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredMembers.length === 0 && (
                      <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No members match these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* DESIGNATIONS */}
        {module === 'designations' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
              {[
                { label: 'Total Designations', value: desKpis.total },
                { label: 'Active', value: desKpis.active },
                { label: 'Inactive', value: desKpis.inactive },
                { label: 'Avg. Fee (Active)', value: `₹${desKpis.avgFee.toLocaleString('en-IN')}` },
              ].map((kpi) => (
                <div key={kpi.label} style={{ border: '1px solid #e2e8f0', borderTop: '3px solid #059669', borderRadius: 10, padding: 12, background: '#f8fafc' }}>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{kpi.value}</div>
                  <div style={{ fontSize: 12, color: '#64748b', fontWeight: 700 }}>{kpi.label}</div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {[
                  { id: 'all', label: 'All Designations' },
                  { id: '1', label: 'Active' },
                  { id: '0', label: 'Inactive' },
                ].map((t) => (
                  <button key={t.id} type="button" className={`adm-btn adm-btn-sm ${desFilter === t.id ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setDesFilter(t.id)}>{t.label}</button>
                ))}
                <input value={desSearch} onChange={(e) => setDesSearch(e.target.value)} placeholder="Search designations…" style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, minWidth: 200 }} />
                <select value={desFilter} onChange={(e) => setDesFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13 }} aria-label="Filter by status">
                  <option value="all">All Status</option>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {desSelected.length > 0 && (
                  <button type="button" className="adm-btn adm-btn-sm" style={{ background: '#dc2626', color: '#fff' }} onClick={() => jsonReq('/api/admin/membership-suite/designations/', 'DELETE', { ids: desSelected }, 'Designations deleted.')}>
                    <Trash2 size={13} /> Bulk Delete ({desSelected.length})
                  </button>
                )}
                <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setDesExportOpen(true)}><Download size={13} /> Export</button>
                <button
                  type="button"
                  className="adm-btn adm-btn-primary adm-btn-sm"
                  onClick={() => {
                    setDesForm({ id: '', title: '', feeRs: 500, validityYears: 1, renewalFeeRs: '', benefitsSummary: '', status: 1 });
                    setDesModal(true);
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> Add Designation
                </button>
              </div>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}><input type="checkbox" checked={filteredDesignations.length > 0 && desSelected.length === filteredDesignations.length} onChange={(e) => setDesSelected(e.target.checked ? filteredDesignations.map((d) => d.id) : [])} /></th>
                    <th>Title</th><th>Fee (₹)</th><th>Validity</th><th>Renewal Fee</th><th>Status</th><th>Created At</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDesignations.map((d) => (
                    <tr key={d.id}>
                      <td><input type="checkbox" checked={desSelected.includes(d.id)} onChange={() => setDesSelected((p) => (p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]))} /></td>
                      <td><strong>{d.title}</strong><div><small style={{ color: '#64748b' }}>{d.benefitsSummary}</small></div></td>
                      <td>₹{Number(d.feeRs || 0).toLocaleString('en-IN')}</td>
                      <td><span className="adm-badge blue">{d.validityYears} Year{d.validityYears === 1 ? '' : 's'}</span></td>
                      <td>₹{Number(d.renewalFeeRs || 0).toLocaleString('en-IN')}{Number(d.renewalFeeRs) === Number(d.feeRs) ? ' (same as fee)' : ''}</td>
                      <td><span className={`adm-badge ${Number(d.status) === 1 ? 'green' : 'gray'}`}>{Number(d.status) === 1 ? 'Active' : 'Inactive'}</span></td>
                      <td>{fmtDate(d.createdAt || d.created_at)}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" aria-label={`Edit designation ${d.title}`} className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => { setDesForm({ ...d, renewalFeeRs: d.renewalFeeRs === d.feeRs ? '' : d.renewalFeeRs }); setDesModal(true); }}><Edit2 size={13} aria-hidden="true" /> Edit</button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => jsonReq('/api/admin/membership-suite/designations/', 'PATCH', { id: d.id, status: Number(d.status) === 1 ? 0 : 1 }, Number(d.status) === 1 ? 'Designation deactivated.' : 'Designation activated.')}>
                            {Number(d.status) === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => setConfirmAction({
                            title: 'Delete Designation?',
                            body: `Delete designation '${d.title}'? This cannot be undone.`,
                            confirmLabel: 'Delete',
                            danger: true,
                            onConfirm: () => jsonReq('/api/admin/membership-suite/designations/', 'DELETE', { ids: [d.id] }, 'Designation deleted.'),
                          })}><Trash2 size={13} /> Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredDesignations.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>No designations match.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* NOTICES */}
        {module === 'notices' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className={`adm-btn adm-btn-sm ${noticeTab === 'send' ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setNoticeTab('send')}>Send To Users</button>
                <button type="button" className={`adm-btn adm-btn-sm ${noticeTab === 'history' ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setNoticeTab('history')}>Previous Notices ({notices.length})</button>
              </div>
              {noticeSelected.length > 0 && (
                <button type="button" className="adm-btn adm-btn-sm" style={{ background: '#dc2626', color: '#fff' }} onClick={() => jsonReq('/api/admin/membership-suite/notices/', 'DELETE', { ids: noticeSelected }, 'Notices deleted.')}>
                  <Trash2 size={13} /> Delete Selected
                </button>
              )}
            </div>
            {noticeTab === 'send' ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <strong style={{ fontSize: 13 }}>Select Recipient Members</strong>
                  <span className="adm-badge blue">
                    {noticeForm.recipientIds.includes('all') ? `All Members (${members.length})` : `${noticeForm.recipientIds.length}/${members.length} selected`}
                  </span>
                </div>
                <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input type="checkbox" checked={noticeForm.recipientIds.includes('all')} onChange={() => toggleNoticeRecipient('all')} /> All Members
                </label>
                <div className="adm-table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
                  <table className="adm-table">
                    <thead><tr><th style={{ width: 34 }} /><th>Member</th><th>Mobile / Email</th><th>Designation</th><th>Payment</th><th>Account</th></tr></thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td><input type="checkbox" checked={noticeForm.recipientIds.includes(m.id)} onChange={() => toggleNoticeRecipient(m.id)} aria-label={`Select ${m.name}`} /></td>
                          <td><strong>{m.name}</strong><div><small style={{ color: '#64748b' }}>{m.regNo}</small></div></td>
                          <td><small>{m.mobile} • {m.email}</small></td>
                          <td>{m.designation}</td>
                          <td><span className={`adm-badge ${/paid|success/i.test(String(m.paymentStatus || '')) ? 'green' : 'amber'}`}>{m.paymentStatus || 'Pending'}</span></td>
                          <td><span className={`adm-badge ${m.accountStatus === 'Active' ? 'green' : 'gray'}`}>{m.accountStatus}</span></td>
                        </tr>
                      ))}
                      {members.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>No active members to select.</td></tr>}
                    </tbody>
                  </table>
                </div>
                {noticeForm.recipientIds.length > 0 && !noticeForm.recipientIds.includes('all') && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} aria-label="Selected recipients">
                    {members.filter((m) => noticeForm.recipientIds.includes(m.id)).map((m) => (
                      <span key={m.id} className="adm-badge blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {m.name}
                        <button type="button" aria-label={`Remove ${m.name}`} onClick={() => toggleNoticeRecipient(m.id)} style={{ border: 0, background: 'transparent', cursor: 'pointer', fontWeight: 800 }}>×</button>
                      </span>
                    ))}
                  </div>
                )}
                <div>
                  <button type="button" className="adm-btn adm-btn-primary" onClick={() => setComposeOpen(true)}>Compose Message</button>
                </div>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th style={{ width: 34 }} /><th>Subject</th><th>Type</th><th>Recipients</th><th>Delivery</th><th>Status</th><th>Sent By</th><th>Date</th></tr></thead>
                  <tbody>
                    {notices.map((n) => (
                      <tr key={n.id}>
                        <td><input type="checkbox" checked={noticeSelected.includes(n.id)} onChange={() => setNoticeSelected((p) => (p.includes(n.id) ? p.filter((x) => x !== n.id) : [...p, n.id]))} /></td>
                        <td><strong>{n.title}</strong><div><small style={{ color: '#64748b' }}>{stripHtml(n.message)}</small></div></td>
                        <td>{n.type || 'Notice'}</td>
                        <td>{Array.isArray(n.recipientNames) ? n.recipientNames.join(', ') : n.recipientsCount ? `${n.recipientsCount} member(s)` : '—'}</td>
                        <td>{n.delivery || 'Member Dashboard'}</td>
                        <td><span className="adm-badge green">{n.status || 'Sent'}</span></td>
                        <td>{n.sentBy || 'Admin'}</td>
                        <td>{fmtDate(n.sentAt || n.createdAt)}</td>
                      </tr>
                    ))}
                    {notices.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>No previous notices.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* CERTIFICATES */}
        {module === 'certificates' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className={`adm-btn adm-btn-sm ${certTab === 'active' ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setCertTab('active')}>Active Certificates ({certificates.length})</button>
                <button type="button" className={'adm-btn adm-btn-sm ' + (certTab === 'requests' ? 'adm-btn-primary' : 'adm-btn-outline')} onClick={() => setCertTab('requests')}>Visitor Requests</button>
                <button type="button" className={`adm-btn adm-btn-sm ${certTab === 'issue' ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setCertTab('issue')}>Issue Certificate</button>
              </div>
              {certTab === 'active' && certSelected.length > 0 && (
                <button type="button" className="adm-btn adm-btn-sm" style={{ background: '#dc2626', color: '#fff' }} onClick={() => jsonReq('/api/admin/membership-suite/certificates/', 'DELETE', { ids: certSelected }, 'Certificates deleted.')}>
                  <Trash2 size={13} /> Delete Selected
                </button>
              )}
            </div>
            {certTab === 'requests' ? <ReconciliationQueue kind="certificate" notify={notify} onSaved={loadCurrent} /> : certTab === 'issue' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await jsonReq('/api/admin/membership-suite/certificates/', 'POST', certForm, 'Certificate generated!')) {
                    setCertForm({ kind: 'Visitor', recipientName: '', memberRegNo: '', program: '', design: CERT_DESIGNS[0] });
                    setCertTab('active');
                  }
                }}
                style={{ display: 'grid', gap: 10, maxWidth: 520 }}
              >
                <select value={certForm.kind} onChange={(e) => setCertForm({ ...certForm, kind: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                  <option value="Visitor">Visitor Certificate</option>
                  <option value="Member">Member Certificate</option>
                </select>
                <input required placeholder="Recipient Name *" value={certForm.recipientName} onChange={(e) => setCertForm({ ...certForm, recipientName: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <input placeholder="Program / Event Title *" required value={certForm.program} onChange={(e) => setCertForm({ ...certForm, program: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <label style={{ fontSize: 12, fontWeight: 700 }}>Choose Your Preferred Certificate Design</label>
                <select value={certForm.design} onChange={(e) => setCertForm({ ...certForm, design: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                  {CERT_DESIGNS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <button type="submit" className="adm-btn adm-btn-primary">Generate Certificate</button>
              </form>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th style={{ width: 34 }} /><th>Cert No</th><th>Kind &amp; Recipient</th><th>Program / Event</th><th>Template Design</th><th>Issued</th></tr></thead>
                  <tbody>
                    {certificates.map((c) => (
                      <tr key={c.id}>
                        <td><input type="checkbox" checked={certSelected.includes(c.id)} onChange={() => setCertSelected((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))} /></td>
                        <td><strong>{c.certNo}</strong></td>
                        <td><div>{c.recipientName}</div><small style={{ color: '#64748b' }}>{c.kind}</small></td>
                        <td>{c.program}</td>
                        <td><span className="adm-badge blue">{c.design}</span></td>
                        <td>{c.issuedDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* MANAGEMENT BODY */}
        {module === 'management' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {['all', 'active', 'inactive'].map((t) => (
                  <button key={t} type="button" className={`adm-btn adm-btn-sm ${mgmtTab === t ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setMgmtTab(t)}>
                    {t === 'all' ? 'All Members' : `${t[0].toUpperCase() + t.slice(1)} Members`}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {mgmtSelected.length > 0 && (
                  <button type="button" className="adm-btn adm-btn-sm" style={{ background: '#dc2626', color: '#fff' }} onClick={() => jsonReq('/api/admin/membership-suite/management-body/', 'DELETE', { ids: mgmtSelected }, 'Deleted selected.')}>
                    <Trash2 size={13} /> Bulk Delete
                  </button>
                )}
                <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={() => { setMgmtForm({ name: '', designation: '', about: '', displayOrder: '1', status: 'Active' }); setMgmtModal(true); }}>
                  <Plus size={14} /> Add Leader
                </button>
              </div>
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th style={{ width: 34 }} /><th>Order</th><th>Name</th><th>Designation</th><th>About</th><th>Status</th></tr></thead>
                <tbody>
                  {mgmtList.map((m) => (
                    <tr key={m.id}>
                      <td><input type="checkbox" checked={mgmtSelected.includes(m.id)} onChange={() => setMgmtSelected((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]))} /></td>
                      <td>#{m.displayOrder}</td>
                      <td><strong>{m.name}</strong></td>
                      <td>{m.designation}</td>
                      <td><small>{m.about}</small></td>
                      <td><span className={`adm-badge ${m.status === 'Active' ? 'green' : 'gray'}`}>{m.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add Member Modal */}
      {passwordMember && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'grid', placeItems: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }}>
          <form style={{ width: 'min(480px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }} role="dialog" aria-modal="true" aria-labelledby="initial-member-password" onSubmit={async event => {
            event.preventDefault();
            if (await jsonReq('/api/admin/membership-suite/members/', 'PATCH', { id: passwordMember.id, initialPassword }, 'Initial password saved.')) {
              setInitialPassword('');
              setPasswordMember(null);
            }
          }}>
            <h2 id="initial-member-password">Set initial password for {passwordMember.name}</h2>
            <label>
              Initial password
              <input required type="password" autoComplete="new-password" minLength={12} maxLength={1024} value={initialPassword} onChange={event => setInitialPassword(event.target.value)} />
            </label>
            <button type="submit" className="adm-btn adm-btn-primary">Save initial password</button>{' '}
            <button type="button" className="adm-btn adm-btn-outline" onClick={() => { setInitialPassword(''); setPasswordMember(null); }}>Cancel</button>
          </form>
        </div>
      )}

      {memModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setMemModal(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await jsonReq('/api/admin/membership-suite/members/', 'POST', memForm, 'Member enrolled!')) setMemModal(false);
            }}
            style={{ width: 'min(540px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0 }}>Enroll Member (Full Demographics)</h3>
            <input required placeholder="Full Name *" value={memForm.name} onChange={(e) => setMemForm({ ...memForm, name: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input required type="email" placeholder="Email *" value={memForm.email} onChange={(e) => setMemForm({ ...memForm, email: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input required placeholder="Mobile *" value={memForm.mobile} onChange={(e) => setMemForm({ ...memForm, mobile: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
              <select value={memForm.gender} onChange={(e) => setMemForm({ ...memForm, gender: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}><option>Male</option><option>Female</option><option>Other</option></select>
              <select value={memForm.maritalStatus} onChange={(e) => setMemForm({ ...memForm, maritalStatus: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}><option>Single</option><option>Married</option></select>
              <input placeholder="Blood Group" value={memForm.bloodGroup} onChange={(e) => setMemForm({ ...memForm, bloodGroup: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 8 }}>
              <input placeholder="Designation" value={memForm.designation} onChange={(e) => setMemForm({ ...memForm, designation: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <select value={memForm.paymentMode} onChange={(e) => setMemForm({ ...memForm, paymentMode: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <option>Cash/UPI Received by Admin</option>
                <option>Online Payment Gateway</option>
                <option>Free Membership</option>
              </select>
            </div>
            <button type="submit" className="adm-btn adm-btn-primary">Create Member</button>
          </form>
        </div>
      )}

      {/* Designation Modal */}
      {desModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setDesModal(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const payload = { ...desForm, renewalFeeRs: desForm.renewalFeeRs === '' || desForm.renewalFeeRs == null ? desForm.feeRs : desForm.renewalFeeRs, status: Number(desForm.status) };
              if (await jsonReq('/api/admin/membership-suite/designations/', desForm.id ? 'PATCH' : 'POST', payload, 'Designation saved.')) setDesModal(false);
            }}
            style={{ width: 'min(440px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0 }}>Designation Settings</h3>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Designation Name *
              <input required placeholder="Designation Name *" value={desForm.title} onChange={(e) => setDesForm({ ...desForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Membership Fee (₹)
                <input type="number" min="0" placeholder="Membership Fee (₹)" value={desForm.feeRs} onChange={(e) => setDesForm({ ...desForm, feeRs: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Membership Validity (Years)
                <input type="number" min="1" placeholder="Membership Validity (Years)" value={desForm.validityYears} onChange={(e) => setDesForm({ ...desForm, validityYears: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
                <small style={{ color: '#64748b', fontWeight: 400 }}>How long this membership stays valid before renewal.</small>
              </label>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Renewal Fee (₹) — leave blank for same as fee
                <input type="number" min="0" placeholder="Leave blank = same as fee" value={desForm.renewalFeeRs ?? ''} onChange={(e) => setDesForm({ ...desForm, renewalFeeRs: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
                <small style={{ color: '#64748b', fontWeight: 400 }}>Leave blank to charge the same amount as the membership fee at renewal.</small>
              </label>
            </div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Status: Active / Inactive
              <select value={Number(desForm.status)} onChange={(e) => setDesForm({ ...desForm, status: Number(e.target.value) })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </label>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Benefits Summary
              <input placeholder="Short benefits summary (optional)" value={desForm.benefitsSummary || ''} onChange={(e) => setDesForm({ ...desForm, benefitsSummary: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
            </label>
            <button type="submit" className="adm-btn adm-btn-primary">Save Designation</button>
          </form>
        </div>
      )}

      {/* Management Body Modal */}
      {mgmtModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setMgmtModal(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await jsonReq('/api/admin/membership-suite/management-body/', 'POST', mgmtForm, 'Management member saved.')) setMgmtModal(false);
            }}
            style={{ width: 'min(460px, 100%)', background: '#fff', borderRadius: 12, padding: 20, display: 'grid', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: 0 }}>Add Management Leader</h3>
            <input required placeholder="Full Name *" value={mgmtForm.name} onChange={(e) => setMgmtForm({ ...mgmtForm, name: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input required placeholder="Designation *" value={mgmtForm.designation} onChange={(e) => setMgmtForm({ ...mgmtForm, designation: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input type="number" min="1" placeholder="Display Order" value={mgmtForm.displayOrder} onChange={(e) => setMgmtForm({ ...mgmtForm, displayOrder: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <textarea rows={2} placeholder="About / Role" value={mgmtForm.about} onChange={(e) => setMgmtForm({ ...mgmtForm, about: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <button type="submit" className="adm-btn adm-btn-primary">Save Leader</button>
          </form>
        </div>
      )}

      {/* Compose Message Modal */}
      {composeOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.6)', padding: 16 }} onClick={() => setComposeOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const count = noticeForm.recipientIds.includes('all') ? members.length : noticeForm.recipientIds.length;
              setConfirmAction({
                title: 'Send Notice?',
                body: `Send this notice to ${count} member(s)? They will see it in their Member Dashboard.`,
                confirmLabel: 'Send Notice',
                danger: false,
                onConfirm: async () => {
                  const names = noticeForm.recipientIds.includes('all')
                    ? ['All Members']
                    : members.filter((m) => noticeForm.recipientIds.includes(m.id)).map((m) => m.name);
                  if (await jsonReq('/api/admin/membership-suite/notices/', 'POST', { ...noticeForm, recipientNames: names, type: 'Notice', delivery: 'Member Dashboard', status: 'Sent' }, 'Notice dispatched!')) {
                    setNoticeForm({ title: '', message: '', recipientIds: ['all'] });
                    setComposeOpen(false);
                  }
                },
              });
            }}
            style={{ width: 'min(640px, 100%)', maxHeight: '92vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 22, display: 'grid', gap: 12 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>Compose Message</h3>
              <button type="button" aria-label="Close compose" onClick={() => setComposeOpen(false)} style={{ border: 0, background: 'transparent', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <div>
              <strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>Recipients</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {noticeForm.recipientIds.includes('all') ? (
                  <span className="adm-badge blue">All Members</span>
                ) : members.filter((m) => noticeForm.recipientIds.includes(m.id)).map((m) => (
                  <span key={m.id} className="adm-badge blue">{m.name}</span>
                ))}
                {noticeForm.recipientIds.length === 0 && <span style={{ fontSize: 12, color: '#94a3b8' }}>No recipients selected</span>}
              </div>
            </div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Subject *
              <input required placeholder="Subject *" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1', width: '100%', marginTop: 4 }} />
            </label>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Message *
              <div style={{ marginTop: 4 }}>
                <RichTextEditor value={noticeForm.message} onChange={(html) => setNoticeForm({ ...noticeForm, message: html })} placeholder="Write your notice message…" />
              </div>
              <small style={{ color: '#64748b', fontWeight: 400 }}>Supports formatting. Content is sanitized before delivery.</small>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setComposeOpen(false)}>Cancel</button>
              <button type="submit" className="adm-btn adm-btn-primary" disabled={!stripHtml(noticeForm.message)}>
                Send to {noticeForm.recipientIds.includes('all') ? members.length : noticeForm.recipientIds.length} Member(s)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Generic confirmation modal */}
      {confirmAction && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 130, display: 'grid', placeItems: 'center', background: 'rgba(15,23,42,0.6)', padding: 16 }} onClick={() => setConfirmAction(null)}>
          <div role="alertdialog" aria-modal="true" aria-label={confirmAction.title} style={{ width: 'min(420px, 100%)', background: '#fff', borderRadius: 12, padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px' }}>{confirmAction.title}</h3>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: '#475569' }}>{confirmAction.body}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setConfirmAction(null)}>Cancel</button>
              <button
                type="button"
                className="adm-btn adm-btn-primary"
                style={confirmAction.danger ? { background: '#dc2626', borderColor: '#dc2626' } : undefined}
                onClick={async () => { const action = confirmAction.onConfirm; setConfirmAction(null); await action?.(); }}
              >
                {confirmAction.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ReportExportModal
        open={memExportOpen}
        onClose={() => setMemExportOpen(false)}
        title="Members Report"
        subtitle="Export members as PDF, Excel or CSV."
        filenameBase="members-report"
        columns={[
          { key: 'name', label: 'Member' },
          { key: 'regNo', label: 'Registration No' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'email', label: 'Email' },
          { key: 'district', label: 'District' },
          { key: 'state', label: 'State' },
          { key: 'designation', label: 'Designation' },
          { key: 'addedByLabel', label: 'Added By' },
          { key: 'paymentStatus', label: 'Payment' },
          { key: 'accountStatus', label: 'Account Status' },
          { key: 'createdAt', label: 'Joined' },
        ]}
        rows={filteredMembers.map((m) => ({ ...m, addedByLabel: humanAddedBy(m) }))}
        dateField="createdAt"
        statusField="accountStatus"
        statuses={['Active', 'Inactive', 'Blocked']}
        summaryCards={[
          { label: 'Total Members', value: String(memCounts.all) },
          { label: 'Active', value: String(memCounts.active) },
          { label: 'Payment Done', value: String(memCounts.paid) },
          { label: 'Payment Pending', value: String(memCounts.pending) },
        ]}
      />

      <ReportExportModal
        open={desExportOpen}
        onClose={() => setDesExportOpen(false)}
        title="Designations Report"
        subtitle="Export designations as PDF, Excel or CSV."
        filenameBase="designations-report"
        columns={[
          { key: 'title', label: 'Designation' },
          { key: 'feeRs', label: 'Fee (₹)' },
          { key: 'validityYears', label: 'Validity (Years)' },
          { key: 'renewalFeeRs', label: 'Renewal Fee (₹)' },
          { key: 'statusLabel', label: 'Status' },
          { key: 'createdAt', label: 'Created At' },
        ]}
        rows={filteredDesignations.map((d) => ({ ...d, statusLabel: Number(d.status) === 1 ? 'Active' : 'Inactive' }))}
        dateField="createdAt"
        statusField="statusLabel"
        statuses={['Active', 'Inactive']}
        summaryCards={[
          { label: 'Total Designations', value: String(desKpis.total) },
          { label: 'Active', value: String(desKpis.active) },
          { label: 'Avg. Fee (Active)', value: `₹${desKpis.avgFee.toLocaleString('en-IN')}` },
        ]}
      />
    </div>
  );
}
