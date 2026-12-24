'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { adminFetch, useDebouncedValue } from '../../lib/admin-fetch';
import './hospital-management.css';

const DEFAULT_STATS = {
  totalHospitals: 0,
  activeHospitals: 0,
  totalServers: 0,
  totalUsers: 0,
};

const USER_ROLES = ['Hospital Admin', 'Doctor', 'Nurse', 'Staff', 'Operator', 'Viewer'];
const SERVER_ENVS = ['Production', 'Staging', 'Development', 'Backup'];
const PAGE_SIZE = 10;

const EMPTY_USER_ROW = () => ({
  name: '',
  email: '',
  phone: '',
  role: 'Staff',
  status: 'Active',
});

const EMPTY_HOSPITAL_FORM = () => ({
  id: null,
  hospitalId: '',
  name: '',
  address: '',
  contactNumber: '',
  email: '',
  adminName: '',
  status: 'Active',
  serverId: null,
  serverName: '',
  serverHost: '',
  serverPort: '',
  serverRegion: '',
  serverEnvironment: 'Production',
  serverStatus: 'Active',
  serverNotes: '',
  associatedUsers: [],
});

const EMPTY_SERVER_FORM = (hospitalId = '') => ({
  id: null,
  hospitalId,
  serverName: '',
  host: '',
  port: '',
  region: '',
  environment: 'Production',
  status: 'Active',
  notes: '',
});

const EMPTY_USER_FORM = (hospitalId = '') => ({
  id: null,
  hospitalId,
  name: '',
  email: '',
  phone: '',
  role: 'Staff',
  status: 'Active',
});

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusBadge({ status }) {
  const active = String(status || '').toLowerCase() === 'active';
  return (
    <span className={`adm-badge ${active ? 'green' : 'red'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function PaginationBar({ page, totalPages, total, pageSize, onPage }) {
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <div className="hosp-pagination">
      <span>
        Showing <strong>{start}–{end}</strong> of <strong>{total}</strong> record{total === 1 ? '' : 's'}
      </span>
      <div className="hosp-pagination-btns">
        <button
          type="button"
          className="adm-btn adm-btn-sm adm-btn-outline"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={14} /> Prev
        </button>
        <span style={{ padding: '0 6px', fontWeight: 600 }}>
          Page {page} / {totalPages}
        </span>
        <button
          type="button"
          className="adm-btn adm-btn-sm adm-btn-outline"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default function HospitalManagementSection({ notify }) {
  const [mode, setMode] = useState('hospitals'); // 'hospitals' | 'servers' | 'users'
  const [stats, setStats] = useState(DEFAULT_STATS);
  const [globalError, setGlobalError] = useState('');

  // Hospital Directory state
  const [hospitals, setHospitals] = useState([]);
  const [hospLoading, setHospLoading] = useState(true);
  const [hospQuery, setHospQuery] = useState('');
  const [hospStatus, setHospStatus] = useState('all');
  const [hospServerStatus, setHospServerStatus] = useState('all');
  const [hospPage, setHospPage] = useState(1);
  const [hospMeta, setHospMeta] = useState({ total: 0, totalPages: 1 });
  const dHospQuery = useDebouncedValue(hospQuery, 250);

  // Server Search state
  const [servers, setServers] = useState([]);
  const [srvLoading, setSrvLoading] = useState(false);
  const [srvQuery, setSrvQuery] = useState('');
  const [srvStatus, setSrvStatus] = useState('all');
  const [srvPage, setSrvPage] = useState(1);
  const [srvMeta, setSrvMeta] = useState({ total: 0, totalPages: 1 });
  const dSrvQuery = useDebouncedValue(srvQuery, 250);

  // User Search state
  const [users, setUsers] = useState([]);
  const [usrLoading, setUsrLoading] = useState(false);
  const [usrQuery, setUsrQuery] = useState('');
  const [usrStatus, setUsrStatus] = useState('all');
  const [usrRole, setUsrRole] = useState('all');
  const [usrPage, setUsrPage] = useState(1);
  const [usrMeta, setUsrMeta] = useState({ total: 0, totalPages: 1 });
  const dUsrQuery = useDebouncedValue(usrQuery, 250);

  // Hospital Detail view state
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState('overview'); // 'overview' | 'servers' | 'users'

  // Modals
  const [hospitalModalOpen, setHospitalModalOpen] = useState(false);
  const [hospitalForm, setHospitalForm] = useState(EMPTY_HOSPITAL_FORM);
  const [hospitalFormError, setHospitalFormError] = useState('');
  const [savingHospital, setSavingHospital] = useState(false);

  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [serverForm, setServerForm] = useState(EMPTY_SERVER_FORM);
  const [serverFormError, setServerFormError] = useState('');
  const [savingServer, setSavingServer] = useState(false);

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState(EMPTY_USER_FORM);
  const [userFormError, setUserFormError] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Accessible Delete Confirmation Modal
  const [confirmTarget, setConfirmTarget] = useState(null); // { type, id, label, extra }
  const [deleting, setDeleting] = useState(false);

  const toast = useCallback((msg) => {
    if (typeof notify === 'function') notify(msg);
  }, [notify]);

  const loadHospitals = useCallback(async (signal) => {
    setHospLoading(true);
    setGlobalError('');
    const params = new URLSearchParams({
      q: dHospQuery,
      status: hospStatus,
      serverStatus: hospServerStatus,
      page: String(hospPage),
      pageSize: String(PAGE_SIZE),
    });
    const res = await adminFetch(`/api/admin/hospitals/?${params.toString()}`, { cache: 'no-store', signal });
    if (signal?.aborted) return;
    if (res.ok && res.data?.ok) {
      setHospitals(Array.isArray(res.data.hospitals) ? res.data.hospitals : []);
      setHospMeta({ total: res.data.total || 0, totalPages: res.data.totalPages || 1 });
      if (res.data.stats) setStats(res.data.stats);
    } else if (!res.aborted) {
      setGlobalError(res.error || 'Failed to load hospitals.');
    }
    setHospLoading(false);
  }, [dHospQuery, hospStatus, hospServerStatus, hospPage]);

  const loadServers = useCallback(async (signal) => {
    setSrvLoading(true);
    setGlobalError('');
    const params = new URLSearchParams({
      q: dSrvQuery,
      status: srvStatus,
      page: String(srvPage),
      pageSize: String(PAGE_SIZE),
    });
    const res = await adminFetch(`/api/admin/hospitals/servers/?${params.toString()}`, { cache: 'no-store', signal });
    if (signal?.aborted) return;
    if (res.ok && res.data?.ok) {
      setServers(Array.isArray(res.data.servers) ? res.data.servers : []);
      setSrvMeta({ total: res.data.total || 0, totalPages: res.data.totalPages || 1 });
    } else if (!res.aborted) {
      setGlobalError(res.error || 'Failed to search servers.');
    }
    setSrvLoading(false);
  }, [dSrvQuery, srvStatus, srvPage]);

  const loadUsers = useCallback(async (signal) => {
    setUsrLoading(true);
    setGlobalError('');
    const params = new URLSearchParams({
      q: dUsrQuery,
      status: usrStatus,
      role: usrRole,
      page: String(usrPage),
      pageSize: String(PAGE_SIZE),
    });
    const res = await adminFetch(`/api/admin/hospitals/users/?${params.toString()}`, { cache: 'no-store', signal });
    if (signal?.aborted) return;
    if (res.ok && res.data?.ok) {
      setUsers(Array.isArray(res.data.users) ? res.data.users : []);
      setUsrMeta({ total: res.data.total || 0, totalPages: res.data.totalPages || 1 });
    } else if (!res.aborted) {
      setGlobalError(res.error || 'Failed to search hospital users.');
    }
    setUsrLoading(false);
  }, [dUsrQuery, usrStatus, usrRole, usrPage]);

  const openHospitalDetails = useCallback(async (idOrHospitalId, tab = 'overview') => {
    if (!idOrHospitalId) return;
    setDetailLoading(true);
    setDetailTab(tab);
    setGlobalError('');
    const res = await adminFetch(`/api/admin/hospitals/${encodeURIComponent(idOrHospitalId)}/`, { cache: 'no-store' });
    if (res.ok && res.data?.ok) {
      setSelectedHospital(res.data.hospital);
    } else {
      setGlobalError(res.error || 'Failed to load hospital details.');
      toast(res.error || 'Failed to load hospital details.');
    }
    setDetailLoading(false);
  }, [toast]);

  useEffect(() => {
    const controller = new AbortController();
    loadHospitals(controller.signal);
    return () => controller.abort();
  }, [loadHospitals]);

  useEffect(() => {
    if (mode !== 'servers') return;
    const controller = new AbortController();
    loadServers(controller.signal);
    return () => controller.abort();
  }, [mode, loadServers]);

  useEffect(() => {
    if (mode !== 'users') return;
    const controller = new AbortController();
    loadUsers(controller.signal);
    return () => controller.abort();
  }, [mode, loadUsers]);

  const refreshActive = useCallback(async () => {
    await loadHospitals();
    if (mode === 'servers') await loadServers();
    if (mode === 'users') await loadUsers();
    if (selectedHospital) await openHospitalDetails(selectedHospital.hospitalId, detailTab);
  }, [loadHospitals, loadServers, loadUsers, mode, selectedHospital, openHospitalDetails, detailTab]);

  // -------------------------------------------------------------------------
  // Hospital Form Handlers
  // -------------------------------------------------------------------------
  const openCreateHospital = () => {
    setHospitalForm(EMPTY_HOSPITAL_FORM());
    setHospitalFormError('');
    setHospitalModalOpen(true);
  };

  const openEditHospital = async (row) => {
    setHospitalFormError('');
    let detail = row;
    if (!row.servers) {
      const res = await adminFetch(`/api/admin/hospitals/${encodeURIComponent(row.hospitalId || row.id)}/`, { cache: 'no-store' });
      if (res.ok && res.data?.ok) detail = res.data.hospital;
    }
    const primary = detail.primaryServer || (detail.servers && detail.servers[0]) || null;
    setHospitalForm({
      id: detail.id,
      hospitalId: detail.hospitalId || '',
      name: detail.name || '',
      address: detail.address || '',
      contactNumber: detail.contactNumber || '',
      email: detail.email || '',
      adminName: detail.adminName || '',
      status: detail.status || 'Active',
      serverId: primary?.id || null,
      serverName: primary?.serverName || '',
      serverHost: primary?.host || '',
      serverPort: primary?.port != null ? String(primary.port) : '',
      serverRegion: primary?.region || '',
      serverEnvironment: primary?.environment || 'Production',
      serverStatus: primary?.status || detail.serverStatus || 'Active',
      serverNotes: primary?.notes || '',
      associatedUsers: [],
    });
    setHospitalModalOpen(true);
  };

  const handleSaveHospital = async (e) => {
    e.preventDefault();
    setHospitalFormError('');
    if (!hospitalForm.name.trim() || !hospitalForm.address.trim() || !hospitalForm.contactNumber.trim() || !hospitalForm.email.trim() || !hospitalForm.adminName.trim()) {
      setHospitalFormError('Please fill in all required hospital details.');
      return;
    }
    setSavingHospital(true);
    const isEdit = Boolean(hospitalForm.id);
    const payload = {
      ...(isEdit ? { id: hospitalForm.id } : {}),
      name: hospitalForm.name.trim(),
      address: hospitalForm.address.trim(),
      contactNumber: hospitalForm.contactNumber.trim(),
      email: hospitalForm.email.trim(),
      adminName: hospitalForm.adminName.trim(),
      status: hospitalForm.status,
      serverStatus: hospitalForm.serverStatus,
      server: {
        ...(hospitalForm.serverId ? { id: hospitalForm.serverId } : {}),
        serverName: hospitalForm.serverName.trim(),
        host: hospitalForm.serverHost.trim(),
        port: hospitalForm.serverPort.trim(),
        region: hospitalForm.serverRegion.trim(),
        environment: hospitalForm.serverEnvironment,
        status: hospitalForm.serverStatus,
        notes: hospitalForm.serverNotes.trim(),
      },
      ...(!isEdit
        ? {
            associatedUsers: hospitalForm.associatedUsers
              .filter((u) => u.name.trim())
              .map((u) => ({
                name: u.name.trim(),
                email: u.email.trim(),
                phone: u.phone.trim(),
                role: u.role,
                status: u.status,
              })),
          }
        : {}),
    };

    const res = await adminFetch('/api/admin/hospitals/', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setSavingHospital(false);

    if (!res.ok || !res.data?.ok) {
      setHospitalFormError(res.error || 'Could not save hospital.');
      return;
    }
    setHospitalModalOpen(false);
    const saved = res.data.hospital;
    const redactedMsg = res.data.secretsRedacted ? ' Sensitive credential values were automatically redacted.' : '';
    toast(`${isEdit ? 'Hospital updated.' : `Hospital added (${saved.hospitalId}).`}${redactedMsg}`);
    await loadHospitals();
    if (mode === 'servers') await loadServers();
    if (mode === 'users') await loadUsers();
    if (selectedHospital && (selectedHospital.id === saved.id || selectedHospital.hospitalId === saved.hospitalId)) {
      await openHospitalDetails(saved.hospitalId, detailTab);
    }
  };

  // -------------------------------------------------------------------------
  // Server Form Handlers
  // -------------------------------------------------------------------------
  const openAddServer = (hospitalId) => {
    setServerForm(EMPTY_SERVER_FORM(hospitalId));
    setServerFormError('');
    setServerModalOpen(true);
  };

  const openEditServer = (srv) => {
    setServerForm({
      id: srv.id,
      hospitalId: srv.hospitalId,
      serverName: srv.serverName || '',
      host: srv.host || '',
      port: srv.port != null ? String(srv.port) : '',
      region: srv.region || '',
      environment: srv.environment || 'Production',
      status: srv.status || 'Active',
      notes: srv.notes || '',
    });
    setServerFormError('');
    setServerModalOpen(true);
  };

  const handleSaveServer = async (e) => {
    e.preventDefault();
    setServerFormError('');
    if (!serverForm.serverName.trim() || !serverForm.hospitalId.trim()) {
      setServerFormError('Server name and hospital are required.');
      return;
    }
    setSavingServer(true);
    const isEdit = Boolean(serverForm.id);
    const res = await adminFetch('/api/admin/hospitals/servers/', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(isEdit ? { id: serverForm.id } : {}),
        hospitalId: serverForm.hospitalId,
        serverName: serverForm.serverName.trim(),
        host: serverForm.host.trim(),
        port: serverForm.port.trim(),
        region: serverForm.region.trim(),
        environment: serverForm.environment,
        status: serverForm.status,
        notes: serverForm.notes.trim(),
      }),
    });
    setSavingServer(false);
    if (!res.ok || !res.data?.ok) {
      setServerFormError(res.error || 'Could not save server.');
      return;
    }
    setServerModalOpen(false);
    const redactedMsg = res.data.secretsRedacted ? ' Sensitive credential values were automatically redacted.' : '';
    toast(`${isEdit ? 'Server updated.' : 'Server added.'}${redactedMsg}`);
    await refreshActive();
  };

  // -------------------------------------------------------------------------
  // User Form Handlers
  // -------------------------------------------------------------------------
  const openAddUser = (hospitalId) => {
    setUserForm(EMPTY_USER_FORM(hospitalId));
    setUserFormError('');
    setUserModalOpen(true);
  };

  const openEditUser = (usr) => {
    setUserForm({
      id: usr.id,
      hospitalId: usr.hospitalId,
      name: usr.name || '',
      email: usr.email || '',
      phone: usr.phone || '',
      role: usr.role || 'Staff',
      status: usr.status || 'Active',
    });
    setUserFormError('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setUserFormError('');
    if (!userForm.name.trim() || !userForm.hospitalId.trim()) {
      setUserFormError('User name and hospital are required.');
      return;
    }
    setSavingUser(true);
    const isEdit = Boolean(userForm.id);
    const res = await adminFetch('/api/admin/hospitals/users/', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(isEdit ? { id: userForm.id } : {}),
        hospitalId: userForm.hospitalId,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone.trim(),
        role: userForm.role,
        status: userForm.status,
      }),
    });
    setSavingUser(false);
    if (!res.ok || !res.data?.ok) {
      setUserFormError(res.error || 'Could not save user.');
      return;
    }
    setUserModalOpen(false);
    toast(isEdit ? 'User updated.' : 'User added to hospital.');
    await refreshActive();
  };

  // -------------------------------------------------------------------------
  // Delete Confirmation Handler
  // -------------------------------------------------------------------------
  const handleConfirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    let url = '/api/admin/hospitals/';
    if (confirmTarget.type === 'server') url = '/api/admin/hospitals/servers/';
    if (confirmTarget.type === 'user') url = '/api/admin/hospitals/users/';

    const res = await adminFetch(url, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: confirmTarget.id }),
    });
    setDeleting(false);

    if (!res.ok || !res.data?.ok) {
      toast(res.error || 'Delete failed.');
      setGlobalError(res.error || 'Delete failed.');
      return;
    }

    const deletedType = confirmTarget.type;
    const deletedId = confirmTarget.id;
    setConfirmTarget(null);
    toast(
      deletedType === 'hospital'
        ? 'Hospital and its linked servers/users deleted.'
        : deletedType === 'server'
          ? 'Server deleted.'
          : 'User removed from hospital.'
    );
    if (deletedType === 'hospital' && selectedHospital && (selectedHospital.id === deletedId || selectedHospital.hospitalId === deletedId)) {
      setSelectedHospital(null);
    }
    await refreshActive();
  };

  // -------------------------------------------------------------------------
  // Render: Hospital Details View
  // -------------------------------------------------------------------------
  if (selectedHospital) {
    const h = selectedHospital;
    const hServers = Array.isArray(h.servers) ? h.servers : [];
    const hUsers = Array.isArray(h.users) ? h.users : [];
    return (
      <div className="hosp-shell">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="adm-btn adm-btn-sm adm-btn-outline"
            onClick={() => setSelectedHospital(null)}
          >
            <ArrowLeft size={14} /> Back to Hospital Directory
          </button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openHospitalDetails(h.hospitalId, detailTab)}>
              <RefreshCw size={13} /> Refresh
            </button>
            <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openEditHospital(h)}>
              <Edit2 size={13} /> Edit Hospital
            </button>
            <button
              type="button"
              className="adm-btn adm-btn-sm adm-btn-danger"
              onClick={() => setConfirmTarget({
                type: 'hospital',
                id: h.id,
                label: `${h.name} (${h.hospitalId})`,
                extra: `This will also remove ${hServers.length} linked server(s) and ${hUsers.length} associated user(s).`,
              })}
            >
              <Trash2 size={13} /> Delete
            </button>
          </div>
        </div>

        {globalError && <div className="hosp-alert-error" role="alert">{globalError}</div>}

        <div className="hosp-detail-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <h2 style={{ margin: 0, fontSize: 22, color: '#0f172a' }}>{h.name}</h2>
              <span className="hosp-mono-code">{h.hospitalId}</span>
              <StatusBadge status={h.status} />
            </div>
            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>
              {h.address} &bull; Admin: {h.adminName}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5 }}>
            <div>
              <span style={{ color: '#64748b', display: 'block' }}>Server Status</span>
              <StatusBadge status={h.serverStatus} />
            </div>
            <div>
              <span style={{ color: '#64748b', display: 'block' }}>Servers</span>
              <strong style={{ fontSize: 16 }}>{h.totalServers ?? hServers.length}</strong>
            </div>
            <div>
              <span style={{ color: '#64748b', display: 'block' }}>Total Users</span>
              <strong style={{ fontSize: 16 }}>{h.totalUsers ?? hUsers.length}</strong>
            </div>
          </div>
        </div>

        <div className="adm-tabs" role="tablist" aria-label="Hospital detail tabs">
          {[
            { id: 'overview', label: 'Overview', Icon: Building2 },
            { id: 'servers', label: `Servers (${hServers.length})`, Icon: Server },
            { id: 'users', label: `Users (${hUsers.length})`, Icon: Users },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={detailTab === id}
              className={`adm-tab${detailTab === id ? ' active' : ''}`}
              onClick={() => setDetailTab(id)}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {detailLoading ? (
          <div className="adm-card hosp-empty"><Loader2 size={22} className="spin" /><p>Loading hospital profile…</p></div>
        ) : detailTab === 'overview' ? (
          <div className="hosp-detail-grid">
            <div className="adm-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15 }}>Hospital Information</h3>
              <div className="hosp-info-list">
                <div className="hosp-info-row"><span>Hospital Name</span><strong>{h.name}</strong></div>
                <div className="hosp-info-row"><span>Hospital ID</span><strong className="hosp-mono-code">{h.hospitalId}</strong></div>
                <div className="hosp-info-row"><span>Address</span><strong>{h.address}</strong></div>
                <div className="hosp-info-row"><span>Contact Number</span><strong>{h.contactNumber}</strong></div>
                <div className="hosp-info-row"><span>Email Address</span><strong>{h.email}</strong></div>
                <div className="hosp-info-row"><span>Hospital Admin</span><strong>{h.adminName}</strong></div>
                <div className="hosp-info-row"><span>Hospital Status</span><StatusBadge status={h.status} /></div>
                <div className="hosp-info-row"><span>Date Added</span><strong>{fmtDate(h.createdAt)}</strong></div>
                <div className="hosp-info-row"><span>Last Updated</span><strong>{fmtDate(h.updatedAt)}</strong></div>
              </div>
            </div>

            <div className="adm-card" style={{ padding: 20 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15 }}>Infrastructure &amp; Users Summary</h3>
              <div className="hosp-info-list">
                <div className="hosp-info-row"><span>Overall Server Status</span><StatusBadge status={h.serverStatus} /></div>
                <div className="hosp-info-row"><span>Total Linked Servers</span><strong>{hServers.length}</strong></div>
                <div className="hosp-info-row"><span>Active Servers</span><strong>{hServers.filter((s) => s.status === 'Active').length}</strong></div>
                <div className="hosp-info-row"><span>Primary Server</span><strong>{hServers[0]?.serverName || 'Not configured'}</strong></div>
                <div className="hosp-info-row"><span>Primary Endpoint</span><strong>{hServers[0]?.host || '—'}</strong></div>
                <div className="hosp-info-row"><span>Total Registered Users</span><strong>{hUsers.length}</strong></div>
                <div className="hosp-info-row"><span>Active Users</span><strong>{hUsers.filter((u) => u.status === 'Active').length}</strong></div>
                <div className="hosp-info-row">
                  <span>Credential Protection</span>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#059669' }}>
                    <ShieldCheck size={14} /> Protected (never exposed)
                  </strong>
                </div>
              </div>
            </div>
          </div>
        ) : detailTab === 'servers' ? (
          <div className="adm-card">
            <div className="adm-card-head">
              <h3 className="adm-card-title">Associated Servers</h3>
              <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openAddServer(h.hospitalId)}>
                <Plus size={14} /> Add Server
              </button>
            </div>
            {hServers.length === 0 ? (
              <div className="hosp-empty">
                <Server size={28} />
                <h3>No servers linked yet</h3>
                <p>Add a server configuration for this hospital. Secrets and passwords are never exposed in responses.</p>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openAddServer(h.hospitalId)}>
                  <Plus size={14} /> Add Server
                </button>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Server Name</th>
                      <th>Server ID</th>
                      <th>Host / Port</th>
                      <th>Environment</th>
                      <th>Region</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hServers.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.serverName}</strong>
                          {s.hasCredentials && (
                            <div style={{ fontSize: 11, color: '#059669', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <ShieldCheck size={12} /> Credentials protected
                            </div>
                          )}
                          {s.notes && <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{s.notes}</div>}
                        </td>
                        <td><span className="hosp-mono-code">{s.serverId}</span></td>
                        <td>{s.host ? `${s.host}${s.port ? `:${s.port}` : ''}` : '—'}</td>
                        <td>{s.environment}</td>
                        <td>{s.region || '—'}</td>
                        <td><StatusBadge status={s.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditServer(s)}>
                              <Edit2 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-danger"
                              onClick={() => setConfirmTarget({ type: 'server', id: s.id, label: `${s.serverName} (${s.serverId})` })}
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="adm-card">
            <div className="adm-card-head">
              <h3 className="adm-card-title">Associated Users</h3>
              <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openAddUser(h.hospitalId)}>
                <Plus size={14} /> Add User
              </button>
            </div>
            {hUsers.length === 0 ? (
              <div className="hosp-empty">
                <Users size={28} />
                <h3>No users assigned yet</h3>
                <p>Register hospital admins, doctors, staff, or operators associated with {h.name}.</p>
                <button type="button" className="adm-btn adm-btn-sm adm-btn-primary" onClick={() => openAddUser(h.hospitalId)}>
                  <Plus size={14} /> Add User
                </button>
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User Name</th>
                      <th>User ID</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hUsers.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.name}</strong></td>
                        <td><span className="hosp-mono-code">{u.userId}</span></td>
                        <td>{u.email || '—'}</td>
                        <td>{u.phone || '—'}</td>
                        <td><span className="adm-badge blue">{u.role}</span></td>
                        <td><StatusBadge status={u.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditUser(u)}>
                              <Edit2 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-danger"
                              onClick={() => setConfirmTarget({ type: 'user', id: u.id, label: `${u.name} (${u.userId})` })}
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {renderModals()}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Shared Modals Helper
  // -------------------------------------------------------------------------
  function renderModals() {
    return (
      <>
        {/* Add / Edit Hospital Modal */}
        {hospitalModalOpen && (
          <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="hosp-modal-title" onClick={() => !savingHospital && setHospitalModalOpen(false)}>
            <div className="adm-modal-box large" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <h3 id="hosp-modal-title">{hospitalForm.id ? 'Edit Hospital' : 'Add New Hospital'}</h3>
                <button type="button" className="adm-btn-icon" aria-label="Close modal" onClick={() => !savingHospital && setHospitalModalOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveHospital}>
                <div className="adm-modal-body">
                  {hospitalFormError && <div className="hosp-alert-error" role="alert" style={{ marginBottom: 14 }}>{hospitalFormError}</div>}
                  <div className="adm-form-grid">
                    <div className="adm-form-group">
                      <label htmlFor="hosp-name">Hospital Name *</label>
                      <input
                        id="hosp-name"
                        required
                        className="adm-form-control"
                        placeholder="e.g. City Care Multispeciality Hospital"
                        value={hospitalForm.name}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, name: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-id">Hospital ID (Auto-generated)</label>
                      <input
                        id="hosp-id"
                        className="adm-form-control"
                        readOnly
                        disabled
                        value={hospitalForm.id ? hospitalForm.hospitalId : 'Auto-generated on save (HSP-YYYY-XXXXXX)'}
                      />
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="hosp-address">Hospital Address *</label>
                      <input
                        id="hosp-address"
                        required
                        className="adm-form-control"
                        placeholder="Street, city, district, state, PIN"
                        value={hospitalForm.address}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, address: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-phone">Contact Number *</label>
                      <input
                        id="hosp-phone"
                        required
                        className="adm-form-control"
                        placeholder="+91 98XXXXXXXX"
                        value={hospitalForm.contactNumber}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, contactNumber: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-email">Email Address *</label>
                      <input
                        id="hosp-email"
                        type="email"
                        required
                        className="adm-form-control"
                        placeholder="admin@hospital.org"
                        value={hospitalForm.email}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, email: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-admin">Hospital Admin Name *</label>
                      <input
                        id="hosp-admin"
                        required
                        className="adm-form-control"
                        placeholder="Full name of primary administrator"
                        value={hospitalForm.adminName}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, adminName: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-status">Hospital Status</label>
                      <select
                        id="hosp-status"
                        className="adm-form-control"
                        value={hospitalForm.status}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, status: e.target.value })}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>

                    <div className="hosp-form-section-title">
                      <span>Server Details / Configuration</span>
                    </div>
                    <div className="hosp-security-note">
                      <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>Do not store passwords, API keys, or private keys here. Any credential patterns are automatically redacted and never exposed in API or search responses.</span>
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-name">Server Name</label>
                      <input
                        id="hosp-srv-name"
                        className="adm-form-control"
                        placeholder="e.g. Primary HIS Node"
                        value={hospitalForm.serverName}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverName: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-host">Server Host / Endpoint</label>
                      <input
                        id="hosp-srv-host"
                        className="adm-form-control"
                        placeholder="e.g. his-node-01.internal"
                        value={hospitalForm.serverHost}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverHost: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-port">Port</label>
                      <input
                        id="hosp-srv-port"
                        type="number"
                        min="1"
                        max="65535"
                        className="adm-form-control"
                        placeholder="443"
                        value={hospitalForm.serverPort}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverPort: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-region">Region</label>
                      <input
                        id="hosp-srv-region"
                        className="adm-form-control"
                        placeholder="e.g. asia-south1"
                        value={hospitalForm.serverRegion}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverRegion: e.target.value })}
                      />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-env">Environment</label>
                      <select
                        id="hosp-srv-env"
                        className="adm-form-control"
                        value={hospitalForm.serverEnvironment}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverEnvironment: e.target.value })}
                      >
                        {SERVER_ENVS.map((env) => <option key={env} value={env}>{env}</option>)}
                      </select>
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="hosp-srv-status">Server Status</label>
                      <select
                        id="hosp-srv-status"
                        className="adm-form-control"
                        value={hospitalForm.serverStatus}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverStatus: e.target.value })}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="hosp-srv-notes">Server Configuration Notes (Non-secret)</label>
                      <textarea
                        id="hosp-srv-notes"
                        className="adm-form-control"
                        placeholder="OS version, backup schedule, network zone, maintenance window..."
                        value={hospitalForm.serverNotes}
                        onChange={(e) => setHospitalForm({ ...hospitalForm, serverNotes: e.target.value })}
                      />
                    </div>

                    {!hospitalForm.id && (
                      <>
                        <div className="hosp-form-section-title">
                          <span>Associated Users (Optional)</span>
                          <button
                            type="button"
                            className="adm-btn adm-btn-sm adm-btn-outline"
                            onClick={() => setHospitalForm({
                              ...hospitalForm,
                              associatedUsers: [...hospitalForm.associatedUsers, EMPTY_USER_ROW()],
                            })}
                          >
                            <Plus size={12} /> Add User Row
                          </button>
                        </div>
                        <div className="adm-form-col-full" style={{ display: 'grid', gap: 8 }}>
                          {hospitalForm.associatedUsers.length === 0 ? (
                            <span style={{ fontSize: 12, color: '#64748b' }}>
                              You can attach users now or add them later from the Hospital Details &rarr; Users tab.
                            </span>
                          ) : (
                            hospitalForm.associatedUsers.map((row, idx) => (
                              <div key={idx} className="hosp-inline-user-row">
                                <input
                                  className="adm-form-control"
                                  placeholder="Full name"
                                  aria-label={`User ${idx + 1} name`}
                                  value={row.name}
                                  onChange={(e) => {
                                    const next = [...hospitalForm.associatedUsers];
                                    next[idx] = { ...next[idx], name: e.target.value };
                                    setHospitalForm({ ...hospitalForm, associatedUsers: next });
                                  }}
                                />
                                <input
                                  type="email"
                                  className="adm-form-control"
                                  placeholder="Email"
                                  aria-label={`User ${idx + 1} email`}
                                  value={row.email}
                                  onChange={(e) => {
                                    const next = [...hospitalForm.associatedUsers];
                                    next[idx] = { ...next[idx], email: e.target.value };
                                    setHospitalForm({ ...hospitalForm, associatedUsers: next });
                                  }}
                                />
                                <input
                                  className="adm-form-control"
                                  placeholder="Phone"
                                  aria-label={`User ${idx + 1} phone`}
                                  value={row.phone}
                                  onChange={(e) => {
                                    const next = [...hospitalForm.associatedUsers];
                                    next[idx] = { ...next[idx], phone: e.target.value };
                                    setHospitalForm({ ...hospitalForm, associatedUsers: next });
                                  }}
                                />
                                <select
                                  className="adm-form-control"
                                  aria-label={`User ${idx + 1} role`}
                                  value={row.role}
                                  onChange={(e) => {
                                    const next = [...hospitalForm.associatedUsers];
                                    next[idx] = { ...next[idx], role: e.target.value };
                                    setHospitalForm({ ...hospitalForm, associatedUsers: next });
                                  }}
                                >
                                  {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                                </select>
                                <select
                                  className="adm-form-control"
                                  aria-label={`User ${idx + 1} status`}
                                  value={row.status}
                                  onChange={(e) => {
                                    const next = [...hospitalForm.associatedUsers];
                                    next[idx] = { ...next[idx], status: e.target.value };
                                    setHospitalForm({ ...hospitalForm, associatedUsers: next });
                                  }}
                                >
                                  <option value="Active">Active</option>
                                  <option value="Inactive">Inactive</option>
                                </select>
                                <button
                                  type="button"
                                  className="adm-btn-icon"
                                  aria-label={`Remove user ${idx + 1}`}
                                  onClick={() => setHospitalForm({
                                    ...hospitalForm,
                                    associatedUsers: hospitalForm.associatedUsers.filter((_, i) => i !== idx),
                                  })}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div className="adm-modal-footer">
                  <button type="button" className="adm-btn adm-btn-outline" disabled={savingHospital} onClick={() => setHospitalModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="adm-btn adm-btn-primary" disabled={savingHospital}>
                    {savingHospital && <Loader2 size={14} className="spin" />}
                    {hospitalForm.id ? 'Save Changes' : 'Save Hospital'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add / Edit Server Modal */}
        {serverModalOpen && (
          <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="srv-modal-title" onClick={() => !savingServer && setServerModalOpen(false)}>
            <div className="adm-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <h3 id="srv-modal-title">{serverForm.id ? 'Edit Server' : 'Add Server'}</h3>
                <button type="button" className="adm-btn-icon" aria-label="Close modal" onClick={() => !savingServer && setServerModalOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveServer}>
                <div className="adm-modal-body">
                  {serverFormError && <div className="hosp-alert-error" role="alert" style={{ marginBottom: 14 }}>{serverFormError}</div>}
                  <div className="adm-form-grid">
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="srv-name">Server Name *</label>
                      <input id="srv-name" required className="adm-form-control" value={serverForm.serverName} onChange={(e) => setServerForm({ ...serverForm, serverName: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="srv-host">Host / Endpoint</label>
                      <input id="srv-host" className="adm-form-control" value={serverForm.host} onChange={(e) => setServerForm({ ...serverForm, host: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="srv-port">Port</label>
                      <input id="srv-port" type="number" min="1" max="65535" className="adm-form-control" value={serverForm.port} onChange={(e) => setServerForm({ ...serverForm, port: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="srv-region">Region</label>
                      <input id="srv-region" className="adm-form-control" value={serverForm.region} onChange={(e) => setServerForm({ ...serverForm, region: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="srv-env">Environment</label>
                      <select id="srv-env" className="adm-form-control" value={serverForm.environment} onChange={(e) => setServerForm({ ...serverForm, environment: e.target.value })}>
                        {SERVER_ENVS.map((env) => <option key={env} value={env}>{env}</option>)}
                      </select>
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="srv-status">Server Status</label>
                      <select id="srv-status" className="adm-form-control" value={serverForm.status} onChange={(e) => setServerForm({ ...serverForm, status: e.target.value })}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="srv-notes">Non-secret Configuration Notes</label>
                      <textarea id="srv-notes" className="adm-form-control" value={serverForm.notes} onChange={(e) => setServerForm({ ...serverForm, notes: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="adm-modal-footer">
                  <button type="button" className="adm-btn adm-btn-outline" disabled={savingServer} onClick={() => setServerModalOpen(false)}>Cancel</button>
                  <button type="submit" className="adm-btn adm-btn-primary" disabled={savingServer}>
                    {savingServer && <Loader2 size={14} className="spin" />} Save Server
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add / Edit User Modal */}
        {userModalOpen && (
          <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="usr-modal-title" onClick={() => !savingUser && setUserModalOpen(false)}>
            <div className="adm-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <h3 id="usr-modal-title">{userForm.id ? 'Edit Hospital User' : 'Add Associated User'}</h3>
                <button type="button" className="adm-btn-icon" aria-label="Close modal" onClick={() => !savingUser && setUserModalOpen(false)}>
                  <X size={16} />
                </button>
              </div>
              <form onSubmit={handleSaveUser}>
                <div className="adm-modal-body">
                  {userFormError && <div className="hosp-alert-error" role="alert" style={{ marginBottom: 14 }}>{userFormError}</div>}
                  <div className="adm-form-grid">
                    <div className="adm-form-group adm-form-col-full">
                      <label htmlFor="usr-name">Full Name *</label>
                      <input id="usr-name" required className="adm-form-control" value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="usr-email">Email</label>
                      <input id="usr-email" type="email" className="adm-form-control" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="usr-phone">Phone Number</label>
                      <input id="usr-phone" className="adm-form-control" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="usr-role">Role</label>
                      <select id="usr-role" className="adm-form-control" value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
                        {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="adm-form-group">
                      <label htmlFor="usr-status">Status</label>
                      <select id="usr-status" className="adm-form-control" value={userForm.status} onChange={(e) => setUserForm({ ...userForm, status: e.target.value })}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="adm-modal-footer">
                  <button type="button" className="adm-btn adm-btn-outline" disabled={savingUser} onClick={() => setUserModalOpen(false)}>Cancel</button>
                  <button type="submit" className="adm-btn adm-btn-primary" disabled={savingUser}>
                    {savingUser && <Loader2 size={14} className="spin" />} Save User
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        {confirmTarget && (
          <div className="adm-modal-overlay" role="alertdialog" aria-modal="true" aria-labelledby="confirm-del-title" onClick={() => !deleting && setConfirmTarget(null)}>
            <div className="adm-modal-box" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
              <div className="adm-modal-header">
                <h3 id="confirm-del-title">Confirm Deletion</h3>
                <button type="button" className="adm-btn-icon" aria-label="Close confirmation" onClick={() => !deleting && setConfirmTarget(null)}>
                  <X size={16} />
                </button>
              </div>
              <div className="adm-modal-body">
                <p style={{ margin: '0 0 8px', fontSize: 13.5, color: '#0f172a' }}>
                  Are you sure you want to permanently delete <strong>{confirmTarget.label}</strong>?
                </p>
                {confirmTarget.extra && (
                  <p style={{ margin: 0, fontSize: 12.5, color: '#b91c1c' }}>{confirmTarget.extra}</p>
                )}
              </div>
              <div className="adm-modal-footer">
                <button type="button" className="adm-btn adm-btn-outline" disabled={deleting} onClick={() => setConfirmTarget(null)}>Cancel</button>
                <button type="button" className="adm-btn adm-btn-danger" disabled={deleting} onClick={handleConfirmDelete}>
                  {deleting && <Loader2 size={14} className="spin" />} Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // -------------------------------------------------------------------------
  // Render: Main Directory & Global Search View
  // -------------------------------------------------------------------------
  return (
    <div className="hosp-shell">
      <div className="adm-sec-header">
        <div className="adm-sec-title-wrap">
          <h2>Hospital Management &amp; Directory</h2>
          <p>Register partner hospitals, inspect server infrastructure securely, and search hospitals, servers, and associated users from one dashboard.</p>
        </div>
        <div className="adm-sec-actions">
          <a href="/api/admin/hospitals/?export=csv" className="adm-btn adm-btn-outline">
            <Download size={14} /> Export CSV
          </a>
          <button type="button" className="adm-btn adm-btn-outline" onClick={refreshActive}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={openCreateHospital}>
            <Plus size={15} /> Add New Hospital
          </button>
        </div>
      </div>

      {globalError && <div className="hosp-alert-error" role="alert">{globalError}</div>}

      {/* Dynamic Database Statistics */}
      <div className="hosp-kpi-grid">
        <div className="hosp-kpi-card">
          <div className="hosp-kpi-icon"><Building2 size={21} /></div>
          <div>
            <div className="hosp-kpi-value">{stats.totalHospitals}</div>
            <div className="hosp-kpi-label">Total Hospitals</div>
          </div>
        </div>
        <div className="hosp-kpi-card">
          <div className="hosp-kpi-icon green"><CheckCircle2 size={21} /></div>
          <div>
            <div className="hosp-kpi-value">{stats.activeHospitals}</div>
            <div className="hosp-kpi-label">Active Hospitals</div>
          </div>
        </div>
        <div className="hosp-kpi-card">
          <div className="hosp-kpi-icon purple"><Server size={21} /></div>
          <div>
            <div className="hosp-kpi-value">{stats.totalServers}</div>
            <div className="hosp-kpi-label">Total Servers</div>
          </div>
        </div>
        <div className="hosp-kpi-card">
          <div className="hosp-kpi-icon amber"><Users size={21} /></div>
          <div>
            <div className="hosp-kpi-value">{stats.totalUsers}</div>
            <div className="hosp-kpi-label">Total Users</div>
          </div>
        </div>
      </div>

      {/* Global Search with Separate Filters */}
      <div className="hosp-search-panel">
        <div className="hosp-search-tabs" role="tablist" aria-label="Search scope">
          {[
            { id: 'hospitals', label: 'Hospital Search & Directory', Icon: Building2 },
            { id: 'servers', label: 'Server Search', Icon: Server },
            { id: 'users', label: 'User Search', Icon: Users },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`adm-btn adm-btn-sm ${mode === id ? 'adm-btn-primary' : 'adm-btn-outline'}`}
              onClick={() => setMode(id)}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        {mode === 'hospitals' && (
          <div className="hosp-search-row">
            <div className="hosp-search-input-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search hospitals by name, ID, or location"
                placeholder="Search by hospital name, Hospital ID, or location…"
                value={hospQuery}
                onChange={(e) => { setHospQuery(e.target.value); setHospPage(1); }}
              />
            </div>
            <select
              className="adm-select"
              aria-label="Filter by hospital status"
              value={hospStatus}
              onChange={(e) => { setHospStatus(e.target.value); setHospPage(1); }}
            >
              <option value="all">All Hospital Status</option>
              <option value="Active">Active Hospitals</option>
              <option value="Inactive">Inactive Hospitals</option>
            </select>
            <select
              className="adm-select"
              aria-label="Filter by server status"
              value={hospServerStatus}
              onChange={(e) => { setHospServerStatus(e.target.value); setHospPage(1); }}
            >
              <option value="all">All Server Status</option>
              <option value="Active">Server Active</option>
              <option value="Inactive">Server Inactive</option>
            </select>
          </div>
        )}

        {mode === 'servers' && (
          <div className="hosp-search-row">
            <div className="hosp-search-input-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search servers by name, ID, host, or hospital"
                placeholder="Search by server name, Server ID, host, region, or hospital…"
                value={srvQuery}
                onChange={(e) => { setSrvQuery(e.target.value); setSrvPage(1); }}
              />
            </div>
            <select
              className="adm-select"
              aria-label="Filter servers by status"
              value={srvStatus}
              onChange={(e) => { setSrvStatus(e.target.value); setSrvPage(1); }}
            >
              <option value="all">All Server Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        )}

        {mode === 'users' && (
          <div className="hosp-search-row">
            <div className="hosp-search-input-wrap">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search users by name, email, phone, or user ID"
                placeholder="Search by user name, email, phone number, or user ID…"
                value={usrQuery}
                onChange={(e) => { setUsrQuery(e.target.value); setUsrPage(1); }}
              />
            </div>
            <select
              className="adm-select"
              aria-label="Filter users by role"
              value={usrRole}
              onChange={(e) => { setUsrRole(e.target.value); setUsrPage(1); }}
            >
              <option value="all">All Roles</option>
              {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select
              className="adm-select"
              aria-label="Filter users by status"
              value={usrStatus}
              onChange={(e) => { setUsrStatus(e.target.value); setUsrPage(1); }}
            >
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        )}
      </div>

      {/* Results Card */}
      {mode === 'hospitals' && (
        <div className="adm-card">
          {hospLoading ? (
            <div className="hosp-empty"><Loader2 size={24} className="spin" /><p>Loading hospital directory…</p></div>
          ) : hospitals.length === 0 ? (
            <div className="hosp-empty">
              <Building2 size={32} />
              <h3>{dHospQuery || hospStatus !== 'all' || hospServerStatus !== 'all' ? 'No matching hospitals found' : 'No hospitals registered yet'}</h3>
              <p>
                {dHospQuery || hospStatus !== 'all' || hospServerStatus !== 'all'
                  ? 'Try adjusting your search query or status filters.'
                  : 'Click "Add New Hospital" to register your first hospital with its server configuration and associated users.'}
              </p>
              {!(dHospQuery || hospStatus !== 'all' || hospServerStatus !== 'all') && (
                <button type="button" className="adm-btn adm-btn-primary" onClick={openCreateHospital}>
                  <Plus size={15} /> Add New Hospital
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Hospital Name</th>
                      <th>Hospital ID</th>
                      <th>Server Status</th>
                      <th>Total Users</th>
                      <th>Hospital Status</th>
                      <th>Date Added</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hospitals.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <button type="button" className="hosp-link-btn" onClick={() => openHospitalDetails(h.hospitalId)}>
                            {h.name}
                          </button>
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>{h.address}</div>
                        </td>
                        <td><span className="hosp-mono-code">{h.hospitalId}</span></td>
                        <td>
                          <StatusBadge status={h.serverStatus} />
                          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{h.totalServers} server{h.totalServers === 1 ? '' : 's'}</div>
                        </td>
                        <td><strong>{h.totalUsers}</strong></td>
                        <td><StatusBadge status={h.status} /></td>
                        <td>{fmtDate(h.createdAt)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap' }}>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openHospitalDetails(h.hospitalId)}>
                              <Eye size={12} /> View
                            </button>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditHospital(h)}>
                              <Edit2 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-danger"
                              onClick={() => setConfirmTarget({
                                type: 'hospital',
                                id: h.id,
                                label: `${h.name} (${h.hospitalId})`,
                                extra: `This will also remove ${h.totalServers} linked server(s) and ${h.totalUsers} associated user(s).`,
                              })}
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={hospPage}
                totalPages={hospMeta.totalPages}
                total={hospMeta.total}
                pageSize={PAGE_SIZE}
                onPage={setHospPage}
              />
            </>
          )}
        </div>
      )}

      {mode === 'servers' && (
        <div className="adm-card">
          {srvLoading ? (
            <div className="hosp-empty"><Loader2 size={24} className="spin" /><p>Searching servers…</p></div>
          ) : servers.length === 0 ? (
            <div className="hosp-empty">
              <Server size={32} />
              <h3>No matching servers found</h3>
              <p>Servers are automatically linked when you add a hospital with server details or attach one from a hospital&apos;s Servers tab.</p>
            </div>
          ) : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Server Name</th>
                      <th>Server ID</th>
                      <th>Hospital</th>
                      <th>Host / Region</th>
                      <th>Environment</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {servers.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.serverName}</strong>
                          {s.hasCredentials && (
                            <div style={{ fontSize: 11, color: '#059669', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <ShieldCheck size={12} /> Protected
                            </div>
                          )}
                        </td>
                        <td><span className="hosp-mono-code">{s.serverId}</span></td>
                        <td>
                          <button type="button" className="hosp-link-btn" onClick={() => openHospitalDetails(s.hospitalId, 'servers')}>
                            {s.hospitalName || s.hospitalId}
                          </button>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{s.hospitalId}</div>
                        </td>
                        <td>
                          {s.host || '—'}
                          {s.region && <div style={{ fontSize: 11, color: '#64748b' }}>{s.region}</div>}
                        </td>
                        <td>{s.environment}</td>
                        <td><StatusBadge status={s.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openHospitalDetails(s.hospitalId, 'servers')}>
                              <Eye size={12} /> View
                            </button>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditServer(s)}>
                              <Edit2 size={12} /> Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={srvPage}
                totalPages={srvMeta.totalPages}
                total={srvMeta.total}
                pageSize={PAGE_SIZE}
                onPage={setSrvPage}
              />
            </>
          )}
        </div>
      )}

      {mode === 'users' && (
        <div className="adm-card">
          {usrLoading ? (
            <div className="hosp-empty"><Loader2 size={24} className="spin" /><p>Searching hospital users…</p></div>
          ) : users.length === 0 ? (
            <div className="hosp-empty">
              <Users size={32} />
              <h3>No matching users found</h3>
              <p>Search by user name, email, phone number, or user ID once users are registered under a hospital.</p>
            </div>
          ) : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User Name</th>
                      <th>User ID</th>
                      <th>Email / Phone</th>
                      <th>Role</th>
                      <th>Associated Hospital</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.name}</strong></td>
                        <td><span className="hosp-mono-code">{u.userId}</span></td>
                        <td>
                          <div>{u.email || '—'}</div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>{u.phone || '—'}</div>
                        </td>
                        <td><span className="adm-badge blue">{u.role}</span></td>
                        <td>
                          <button type="button" className="hosp-link-btn" onClick={() => openHospitalDetails(u.hospitalId, 'users')}>
                            {u.hospitalName || u.hospitalId}
                          </button>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{u.hospitalId}</div>
                        </td>
                        <td><StatusBadge status={u.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openHospitalDetails(u.hospitalId, 'users')}>
                              <Eye size={12} /> View
                            </button>
                            <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditUser(u)}>
                              <Edit2 size={12} /> Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={usrPage}
                totalPages={usrMeta.totalPages}
                total={usrMeta.total}
                pageSize={PAGE_SIZE}
                onPage={setUsrPage}
              />
            </>
          )}
        </div>
      )}

      {renderModals()}
    </div>
  );
}
