'use client';

import { useState, useEffect } from 'react';
import {
  User, ShieldCheck, Mail, Phone, Building, Calendar, Edit2,
  Save, CheckCircle2, KeyRound, ArrowRight, X, Shield, Users,
  UserCheck, UserX, Plus, Search, Lock, AlertCircle, RefreshCw
} from 'lucide-react';
import { adminFetch } from '../../lib/admin-fetch';

export default function AdminProfileSection({ notify, onGoToSecurity }) {
  const [activeSubTab, setActiveSubTab] = useState('profile'); // 'profile' | 'access'
  const [profile, setProfile] = useState({
    name: 'Foundation Administrator',
    username: 'admin',
    role: 'Super Administrator',
    organization: 'Global Skills & Digital Development Foundation',
    email: 'foundationgsdd@gmail.com',
    phone: '+91 95467 52915',
    address: 'Dhak Bangla, Near Maa Ashawaar Mandir, Raniganj, NH 327E, Araria, Bihar',
    cin: 'U88900BR2026NPL086114',
    lastLogin: 'Today, 05:30 PM (Active Session)',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ ...profile });

  useEffect(() => {
    async function load() {
      try {
        const res = await adminFetch('/api/admin/auth/profile/');
        if (res.ok) {
          const data = await res.json();
          if (data?.profile) {
            setProfile((prev) => ({
              ...prev,
              ...data.profile,
            }));
            setEditData((prev) => ({
              ...prev,
              ...data.profile,
            }));
          }
        }
      } catch {}
    }
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const res = await adminFetch('/api/admin/auth/profile/', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editData.name,
          email: editData.email,
          phone: editData.phone,
          address: editData.address,
          cin: editData.cin,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok && data.profile) {
        setProfile((prev) => ({ ...prev, ...data.profile }));
        setEditData((prev) => ({ ...prev, ...data.profile }));
        setIsEditing(false);
        notify?.('Administrator profile details updated successfully.');
        return;
      }
      notify?.(data?.error || res.error || 'Could not update profile.');
    } catch {
      notify?.('Network error saving profile.');
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    try {
      const res = await adminFetch('/api/admin/profile/photo/', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data?.ok && data.profile) {
        setProfile((prev) => ({ ...prev, ...data.profile }));
        notify?.('Admin profile photo updated.');
      } else {
        notify?.(data?.error || res.error || 'Could not upload photo.');
      }
    } catch {
      notify?.('Network error uploading photo.');
    }
  };

  const handleRemovePhoto = async () => {
    try {
      const res = await adminFetch('/api/admin/profile/photo/', { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data?.ok && data.profile) {
        setProfile((prev) => ({ ...prev, ...data.profile }));
        notify?.('Admin profile photo removed.');
      } else {
        notify?.(data?.error || res.error || 'Could not remove photo.');
      }
    } catch {
      notify?.('Network error removing photo.');
    }
  };

  return (
    <div className="adm-sec">
      <div className="adm-sec-header">
        <div className="adm-sec-title-wrap">
          <h2>Admin Profile &amp; Security Controls</h2>
          <p>Super Administrator identity, contact details, and password security.</p>
        </div>
        <div className="adm-sec-actions">
          <button className="adm-btn adm-btn-outline" onClick={onGoToSecurity}>
            <KeyRound size={15} /> Change / Reset Password
          </button>
          {activeSubTab === 'profile' && (
            <button className="adm-btn adm-btn-primary" onClick={() => setIsEditing(true)}>
              <Edit2 size={15} /> Edit Profile Details
            </button>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="adm-profile-subtabs">
        <button
          type="button"
          className={`adm-btn adm-btn-sm ${activeSubTab === 'profile' ? 'adm-btn-primary' : 'adm-btn-outline'}`}
          onClick={() => setActiveSubTab('profile')}
        >
          <User size={14} /> Admin Identity &amp; Profile
        </button>
        <button
          type="button"
          className={`adm-btn adm-btn-sm ${activeSubTab === 'access' ? 'adm-btn-primary' : 'adm-btn-outline'}`}
          onClick={() => setActiveSubTab('access')}
        >
          <ShieldCheck size={14} /> Authentication &amp; Admin Access
        </button>
      </div>

      {activeSubTab === 'profile' ? (
        <div className="adm-profile-layout">
          {/* Left Profile Avatar Card */}
          <div className="adm-card adm-profile-avatar-card">
            <div className="adm-profile-avatar-circle">
              {profile.photoSrc ? (
                <img
                  src={profile.photoSrc}
                  alt={profile.name || 'Admin avatar'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                'FA'
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
              <label
                className="adm-btn adm-btn-sm adm-btn-outline"
                style={{ cursor: 'pointer' }}
              >
                Upload Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handlePhotoUpload}
                  style={{ display: 'none' }}
                />
              </label>
              {profile.photoSrc && (
                <button
                  type="button"
                  className="adm-btn adm-btn-sm adm-btn-danger"
                  onClick={handleRemovePhoto}
                >
                  Remove Photo
                </button>
              )}
            </div>
            <h3 className="adm-profile-display-name">
              {profile.name}
            </h3>
            <span className="adm-badge blue" style={{ marginBottom: '16px' }}>
              {profile.role}
            </span>
            <div className="adm-profile-meta-box">
              <div>
                Username: <strong>{profile.username}</strong>
              </div>
              <div>
                Status: <strong className="adm-profile-status-active">Active &amp; Authenticated</strong>
              </div>
              <div>
                Session: <span className="adm-profile-meta-val">{profile.lastLogin}</span>
              </div>
              <div>
                Authorization: <span className="adm-profile-meta-accent">Level 0 (Full Control)</span>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <button
                className="adm-btn adm-btn-sm adm-btn-outline"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={onGoToSecurity}
              >
                <Lock size={13} /> Reset Password Using Old Password
              </button>
            </div>
          </div>

          {/* Right Info Details Card */}
          <div className="adm-card adm-profile-details-card">
            <div className="adm-profile-details-head">
              <h3>
                Foundation &amp; Contact Information
              </h3>
              <button className="adm-btn adm-btn-sm adm-btn-outline" onClick={() => setIsEditing(true)}>
                <Edit2 size={13} /> Update
              </button>
            </div>

            <div className="adm-profile-details-grid">
              <div>
                <span className="adm-profile-field-label">
                  Legal Organization
                </span>
                <strong className="adm-profile-field-val">{profile.organization}</strong>
              </div>
              <div>
                <span className="adm-profile-field-label">
                  Corporate CIN
                </span>
                <strong className="adm-profile-field-mono">{profile.cin}</strong>
              </div>
              <div>
                <span className="adm-profile-field-label">
                  Primary Official Email
                </span>
                <strong className="adm-profile-field-val">{profile.email}</strong>
              </div>
              <div>
                <span className="adm-profile-field-label">
                  Official Phone
                </span>
                <strong className="adm-profile-field-val">{profile.phone}</strong>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span className="adm-profile-field-label">
                  Registered Head Office
                </span>
                <span className="adm-profile-field-address">{profile.address}</span>
              </div>
            </div>

            <div className="adm-profile-details-foot">
              <span className="adm-profile-session-note">
                Cryptographic session window: <strong>8 Hours</strong> &bull; Scrypt key verification
              </span>
              <button className="adm-btn adm-btn-sm adm-btn-primary" onClick={onGoToSecurity}>
                Security Settings <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Single configured administrator credential */
        <div className="adm-card adm-profile-access-card">
          <h3 className="adm-profile-access-heading">
            <ShieldCheck size={16} aria-hidden="true" /> Single-Administrator Authentication
          </h3>
          <p className="adm-profile-access-copy">
            Authentication uses the single configured Super Administrator credential. This panel
            operates one administrator account — there are no sub-admin accounts to provision,
            suspend, or activate here, and no role-based operator list is managed in the browser.
          </p>
          <p className="adm-profile-access-copy" style={{ marginBottom: '18px' }}>
            Administrator access is controlled server-side through the configured credential and
            an 8-hour session. Rotate the password from Security settings when needed; expired
            sessions redirect to admin sign-in.
          </p>
          <button className="adm-btn adm-btn-outline" onClick={onGoToSecurity}>
            <KeyRound size={15} /> Change / Reset Password
          </button>
        </div>
      )}

      {/* Edit Profile Details Modal */}
      {isEditing && (
        <div className="adm-modal-overlay" onClick={() => setIsEditing(false)}>
          <div className="adm-modal-box large" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>Edit Profile Details</h3>
              <button className="adm-btn-icon" onClick={() => setIsEditing(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="adm-modal-body">
                <div className="adm-form-grid">
                  <div className="adm-form-group">
                    <label>Administrator Display Name</label>
                    <input
                      type="text"
                      required
                      className="adm-form-control"
                      value={editData.name}
                      onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                    />
                  </div>
                  <div className="adm-form-group">
                    <label>Official Email</label>
                    <input
                      type="email"
                      required
                      className="adm-form-control"
                      value={editData.email}
                      onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                    />
                  </div>
                  <div className="adm-form-group">
                    <label>Official Phone Number</label>
                    <input
                      type="text"
                      required
                      className="adm-form-control"
                      value={editData.phone}
                      onChange={(e) => setEditData({ ...editData, phone: e.target.value })}
                    />
                  </div>
                  <div className="adm-form-group">
                    <label>Corporate CIN / Reg ID</label>
                    <input
                      type="text"
                      className="adm-form-control"
                      value={editData.cin}
                      onChange={(e) => setEditData({ ...editData, cin: e.target.value })}
                    />
                  </div>
                  <div className="adm-form-group adm-form-col-full">
                    <label>Registered Head Office Address</label>
                    <textarea
                      rows={2}
                      className="adm-form-control"
                      value={editData.address}
                      onChange={(e) => setEditData({ ...editData, address: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="adm-modal-footer">
                <button type="button" className="adm-btn adm-btn-outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </button>
                <button type="submit" className="adm-btn adm-btn-primary">
                  <Save size={14} /> Save Profile Details
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
