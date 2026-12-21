'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Download, Loader2, X, Ban, CheckCircle2 } from 'lucide-react';
import { adminFetch } from '../../lib/admin-fetch';
import ReportExportModal from '../../components/ReportExportModal';

const MANAGER_LEVELS = ['State Manager', 'District Manager', 'Operations Manager'];
const PARTNER_TYPES = ['NGO to NGO', 'NGO to School', 'NGO to Coaching', 'NGO to College', 'NGO to Hospital', 'NGO to Farmer', 'NGO to CSR Company', 'Franchise', 'DSA', 'Affiliate'];

const inputStyle = { padding: '9px 10px', borderRadius: 8, border: '1px solid #cbd5e1', width: '100%' };

export default function RoleAccountsSection({ notify }) {
  const [tab, setTab] = useState('manager');
  const [managers, setManagers] = useState([]);
  const [partnerAccounts, setPartnerAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [managerForm, setManagerForm] = useState({ name: '', email: '', phone: '', level: 'District Manager', state: 'Bihar', district: 'Araria', status: 'Active', password: '' });
  const [partnerForm, setPartnerForm] = useState({ organizationName: '', contactPerson: '', partnerType: 'Franchise', email: '', phone: '', state: 'Bihar', district: 'Araria', commissionRate: 0, status: 'Active', password: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/role-accounts/', { cache: 'no-store' });
      const json = res.data || await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setManagers(json.managers || []);
        setPartnerAccounts(json.partnerAccounts || []);
      } else {
        notify?.(res.error || json?.error || 'Could not load role accounts.');
      }
    } catch {
      notify?.('Could not load role accounts.');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openNew = () => {
    setEditingId(null);
    setManagerForm({ name: '', email: '', phone: '', level: 'District Manager', state: 'Bihar', district: 'Araria', status: 'Active', password: '' });
    setPartnerForm({ organizationName: '', contactPerson: '', partnerType: 'Franchise', email: '', phone: '', state: 'Bihar', district: 'Araria', commissionRate: 0, status: 'Active', password: '' });
    setModalOpen(true);
  };

  const openEditManager = (m) => {
    setEditingId(m.id);
    setManagerForm({ name: m.name || '', email: m.email || '', phone: m.phone || '', level: m.level || 'District Manager', state: m.state || '', district: m.district || '', status: m.status || 'Active', password: '' });
    setModalOpen(true);
  };

  const openEditPartner = (p) => {
    setEditingId(p.id);
    setPartnerForm({ organizationName: p.organizationName || '', contactPerson: p.contactPerson || '', partnerType: p.partnerType || 'Franchise', email: p.email || '', phone: p.phone || '', state: p.state || '', district: p.district || '', commissionRate: p.commissionRate || 0, status: p.status || 'Active', password: '' });
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    const isManager = tab === 'manager';
    const payload = isManager
      ? { kind: 'manager', ...(editingId ? { id: editingId } : {}), ...managerForm }
      : { kind: 'partner', ...(editingId ? { id: editingId } : {}), ...partnerForm, commissionRate: Number(partnerForm.commissionRate || 0) };
    const res = await adminFetch('/api/admin/role-accounts/', {
      method: editingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = res.data || await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { notify?.(res.error || json?.error || 'Could not save account.'); return; }
    setModalOpen(false);
    await load();
    notify?.(editingId ? 'Account updated.' : 'Account created.');
  };

  const toggleStatus = async (kind, row) => {
    const next = row.status === 'Active' ? 'Blocked' : 'Active';
    const res = await adminFetch('/api/admin/role-accounts/', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id: row.id, status: next }),
    });
    if (res.ok) { await load(); notify?.(next === 'Blocked' ? 'Account blocked. Existing sessions revoked.' : 'Account unblocked.'); }
    else notify?.(res.error || 'Could not update account status.');
  };

  const remove = async (kind, id) => {
    if (!window.confirm('Delete this account?')) return;
    const res = await adminFetch('/api/admin/role-accounts/', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, id }),
    });
    if (res.ok) { await load(); notify?.('Account deleted.'); }
    else notify?.(res.error || 'Could not delete account.');
  };

  const isManager = tab === 'manager';
  const exportRows = isManager ? managers : partnerAccounts;
  const exportColumns = isManager
    ? [{ key: 'managerCode', label: 'Code' }, { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'level', label: 'Level' }, { key: 'district', label: 'District' }, { key: 'state', label: 'State' }, { key: 'status', label: 'Status' }]
    : [{ key: 'partnerCode', label: 'Code' }, { key: 'organizationName', label: 'Organization' }, { key: 'partnerType', label: 'Type' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'district', label: 'District' }, { key: 'state', label: 'State' }, { key: 'commissionRate', label: 'Commission %' }, { key: 'status', label: 'Status' }];

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: '0 0 4px', fontSize: 22 }}>Manager &amp; Partner Portal Accounts</h1>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>Create, edit, block/unblock, reset passwords, and export Manager and Partner/Franchise/DSA logins.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setExportOpen(true)}><Download size={13} /> Export Report</button>
          <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openNew}><Plus size={14} /> {isManager ? 'Add Manager' : 'Add Partner Account'}</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button type="button" className={`adm-btn adm-btn-sm ${isManager ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setTab('manager')}>Manager Accounts</button>
        <button type="button" className={`adm-btn adm-btn-sm ${!isManager ? 'adm-btn-primary' : 'adm-btn-outline'}`} onClick={() => setTab('partner')}>Partner/Franchise/DSA Accounts</button>
      </div>

      <div className="adm-card" style={{ padding: 20 }}>
        {loading ? (
          <div style={{ padding: 36, textAlign: 'center' }}><Loader2 size={22} className="spin" /></div>
        ) : isManager ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Code</th><th>Name &amp; Level</th><th>Contact</th><th>District / State</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {managers.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.managerCode}</strong></td>
                    <td><div><strong>{m.name}</strong></div><small style={{ color: '#64748b' }}>{m.level}</small></td>
                    <td><div>{m.email}</div><small style={{ color: '#64748b' }}>{m.phone}</small></td>
                    <td>{m.district}, {m.state}</td>
                    <td><span className={`adm-badge ${m.status === 'Active' ? 'green' : 'gray'}`}>{m.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditManager(m)}><Edit2 size={13} /></button>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" title={m.status === 'Active' ? 'Block' : 'Unblock'} onClick={() => toggleStatus('manager', m)}>{m.status === 'Active' ? <Ban size={13} /> : <CheckCircle2 size={13} />}</button>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => remove('manager', m.id)}><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Code</th><th>Organization &amp; Type</th><th>Contact</th><th>Region</th><th>Commission</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {partnerAccounts.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.partnerCode}</strong></td>
                    <td><div><strong>{p.organizationName}</strong></div><small style={{ color: '#64748b' }}>{p.partnerType} • {p.contactPerson}</small></td>
                    <td><div>{p.email}</div><small style={{ color: '#64748b' }}>{p.phone}</small></td>
                    <td>{p.district}, {p.state}</td>
                    <td>{p.commissionRate}%</td>
                    <td><span className={`adm-badge ${p.status === 'Active' ? 'green' : 'gray'}`}>{p.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => openEditPartner(p)}><Edit2 size={13} /></button>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" title={p.status === 'Active' ? 'Block' : 'Unblock'} onClick={() => toggleStatus('partner', p)}>{p.status === 'Active' ? <Ban size={13} /> : <CheckCircle2 size={13} />}</button>
                        <button type="button" className="adm-btn adm-btn-sm adm-btn-outline" style={{ color: '#dc2626' }} onClick={() => remove('partner', p.id)}><Trash2 size={13} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.55)', padding: 16 }} onClick={() => setModalOpen(false)}>
          <div style={{ width: 'min(520px, 100%)', background: '#fff', borderRadius: 12, padding: 20, maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>{editingId ? 'Edit Account' : (isManager ? 'Add Manager' : 'Add Partner Account')}</h3>
              <button type="button" onClick={() => setModalOpen(false)} style={{ border: 0, background: 'transparent', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <form onSubmit={save} style={{ display: 'grid', gap: 10 }}>
              {isManager ? (
                <>
                  <input required placeholder="Full Name *" value={managerForm.name} onChange={(e) => setManagerForm({ ...managerForm, name: e.target.value })} style={inputStyle} />
                  <input required type="email" placeholder="Email *" value={managerForm.email} onChange={(e) => setManagerForm({ ...managerForm, email: e.target.value })} style={inputStyle} />
                  <input placeholder="Phone" value={managerForm.phone} onChange={(e) => setManagerForm({ ...managerForm, phone: e.target.value })} style={inputStyle} />
                  <select value={managerForm.level} onChange={(e) => setManagerForm({ ...managerForm, level: e.target.value })} style={inputStyle}>
                    {MANAGER_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input placeholder="District" value={managerForm.district} onChange={(e) => setManagerForm({ ...managerForm, district: e.target.value })} style={inputStyle} />
                    <input placeholder="State" value={managerForm.state} onChange={(e) => setManagerForm({ ...managerForm, state: e.target.value })} style={inputStyle} />
                  </div>
                </>
              ) : (
                <>
                  <input required placeholder="Organization Name *" value={partnerForm.organizationName} onChange={(e) => setPartnerForm({ ...partnerForm, organizationName: e.target.value })} style={inputStyle} />
                  <input placeholder="Contact Person" value={partnerForm.contactPerson} onChange={(e) => setPartnerForm({ ...partnerForm, contactPerson: e.target.value })} style={inputStyle} />
                  <select value={partnerForm.partnerType} onChange={(e) => setPartnerForm({ ...partnerForm, partnerType: e.target.value })} style={inputStyle}>
                    {PARTNER_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <input required type="email" placeholder="Email *" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} style={inputStyle} />
                  <input placeholder="Phone" value={partnerForm.phone} onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })} style={inputStyle} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input placeholder="District" value={partnerForm.district} onChange={(e) => setPartnerForm({ ...partnerForm, district: e.target.value })} style={inputStyle} />
                    <input placeholder="State" value={partnerForm.state} onChange={(e) => setPartnerForm({ ...partnerForm, state: e.target.value })} style={inputStyle} />
                  </div>
                  <input type="number" min="0" max="100" placeholder="Commission Rate %" value={partnerForm.commissionRate} onChange={(e) => setPartnerForm({ ...partnerForm, commissionRate: e.target.value })} style={inputStyle} />
                </>
              )}
              <select value={isManager ? managerForm.status : partnerForm.status} onChange={(e) => isManager ? setManagerForm({ ...managerForm, status: e.target.value }) : setPartnerForm({ ...partnerForm, status: e.target.value })} style={inputStyle}>
                <option value="Active">Active</option>
                <option value="Blocked">Blocked</option>
              </select>
              <input
                type="password"
                minLength={8}
                placeholder={editingId ? 'Reset Portal Password (optional, min 8 chars)' : 'Set Portal Password (min 8 chars)'}
                value={isManager ? managerForm.password : partnerForm.password}
                onChange={(e) => isManager ? setManagerForm({ ...managerForm, password: e.target.value }) : setPartnerForm({ ...partnerForm, password: e.target.value })}
                style={inputStyle}
              />
              <button type="submit" className="adm-btn adm-btn-primary" style={{ justifyContent: 'center' }}>Save Account</button>
            </form>
          </div>
        </div>
      )}

      <ReportExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={isManager ? 'Manager Accounts' : 'Partner Accounts'}
        subtitle="Role portal accounts export"
        columns={exportColumns}
        rows={exportRows}
        statuses={['Active', 'Blocked']}
        filenameBase={isManager ? 'manager-accounts' : 'partner-accounts'}
      />
    </div>
  );
}
