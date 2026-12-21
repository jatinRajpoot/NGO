'use client';

import { Award, Printer, QrCode } from 'lucide-react';
import { organization } from '../../data/site-data';

export default function CertificatesTab({ member, certSubtab, onCertSubtabChange, currentYear }) {
  const achievementCert = (member.certificates || []).find((c) => c.type === 'Achievement Certificate');
  return (
          <div className="member-dashboard-card">
            <div className="card-header-bar">
              <div>
                <h2>Certificates & Letters</h2>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--gsdd-text-muted)' }}>
                  Download and print your official membership certificate, appointment letter, and achievement certificates.
                </p>
              </div>
              <button
                type="button"
                className="btn-action-primary"
                onClick={() => window.print()}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <Printer size={16} />
                <span>Print / Download PDF</span>
              </button>
            </div>

            <div className="subtab-switcher">
              <button
                type="button"
                className={`subtab-btn ${certSubtab === 'membership' ? 'active' : ''}`}
                onClick={() => onCertSubtabChange('membership')}
              >
                1. Membership Certificate
              </button>
              <button
                type="button"
                className={`subtab-btn ${certSubtab === 'appointment' ? 'active' : ''}`}
                onClick={() => onCertSubtabChange('appointment')}
              >
                2. Appointment Letter
              </button>
              <button
                type="button"
                className={`subtab-btn ${certSubtab === 'achievement' ? 'active' : ''}`}
                onClick={() => onCertSubtabChange('achievement')}
              >
                3. Achievement Certificate
              </button>
            </div>

            {/* Feature 9: Membership Certificate */}
            {certSubtab === 'membership' && (
              <div className="cert-paper-frame">
                <div className="cert-inner-border">
                  <div className="cert-badge-icon">
                    <Award size={32} />
                  </div>
                  <h3 className="cert-org-title">{organization.legalName}</h3>
                  <div className="cert-org-subtitle">
                    Registered Section 8 Non-Profit &bull; CIN: {organization.cin} &bull; Reg: {organization.darpan}
                  </div>

                  <div className="cert-main-heading">Certificate of Membership</div>
                  <div className="cert-presentation-text">This official certificate is proudly presented to</div>

                  <div className="cert-recipient-name">{member.name}</div>

                  <div className="cert-body-text">
                    Having duly fulfilled all enrollment qualifications under the foundation charter, is hereby certified and admitted as an esteemed <strong>{member.category}</strong> with portfolio designation of <strong>{member.designation}</strong> in Global Skills &amp; Digital Development Foundation, entitled to all official privileges and representation rights.
                  </div>

                  <div className="cert-meta-grid">
                    <div className="cert-meta-item">
                      <span>MEMBER ID</span>
                      <strong>{member.id}</strong>
                    </div>
                    <div className="cert-meta-item">
                      <span>INDUCTION DATE</span>
                      <strong>{member.joinDate}</strong>
                    </div>
                    <div className="cert-meta-item">
                      <span>VALIDITY</span>
                      <strong>{member.validTill || 'Lifetime'}</strong>
                    </div>
                  </div>

                  <div className="cert-footer-row">
                    <div className="cert-sign-box">
                      <div className="cert-sign-line" />
                      <div className="cert-sign-label">General Secretary</div>
                      <div className="cert-sign-sub">GSDD Foundation</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <QrCode size={48} color="#D97706" />
                      <div style={{ fontSize: '9px', color: '#92400E', marginTop: '2px' }}>VERIFIED SEAL</div>
                    </div>
                    <div className="cert-sign-box">
                      <div className="cert-sign-line" />
                      <div className="cert-sign-label">National President</div>
                      <div className="cert-sign-sub">GSDD Foundation</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Feature 10: Appointment Letter */}
            {certSubtab === 'appointment' && (
              <div className="appointment-letter-paper">
                <div className="apt-header">
                  <div>
                    <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--gsdd-navy-dark)', fontFamily: 'var(--display)' }}>
                      {organization.legalName}
                    </h3>
                    <small style={{ color: '#64748B' }}>
                      Section 8 Not-For-Profit Enterprise &bull; CIN: {organization.cin}
                    </small>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '11px', color: '#64748B' }}>
                    <div>{organization.email}</div>
                    <div>{organization.phone}</div>
                  </div>
                </div>

                <div className="apt-ref-row">
                  <span><strong>Ref:</strong> GSDD/APT/{member.id}/{currentYear}</span>
                  <span><strong>Date:</strong> {member.joinDate}</span>
                </div>

                <div className="apt-recipient">
                  <div><strong>To,</strong></div>
                  <div><strong>{member.name}</strong></div>
                  <div>{member.address}</div>
                  <div>Phone: {member.phone}</div>
                </div>

                <div className="apt-subject">
                  Subject: Letter of Appointment as {member.designation} ({member.category})
                </div>

                <div className="apt-body">
                  <p>Dear {member.name},</p>
                  <p>
                    On behalf of the Governing Board of <strong>Global Skills &amp; Digital Development Foundation</strong>, we are delighted to officially convey your appointment as <strong>{member.designation}</strong> within our <strong>{member.category}</strong> cadre, effective from {member.joinDate}.
                  </p>
                  <p>
                    As an appointed office-bearer, your key portfolio responsibilities and duties include:
                  </p>
                  <ul className="apt-duties-list">
                    <li>Steering grassroots community empowerment initiatives in health, education, and social welfare.</li>
                    <li>Representing the foundation at governmental, CSR, and inter-organizational conferences.</li>
                    <li>Ensuring strict adherence to Section 8 statutory guidelines, ethics, and transparent operations.</li>
                    <li>Mentoring new members, mobilizing voluntary resources, and driving district-level outreach.</li>
                  </ul>
                  <p>
                    This appointment is subject to the Constitution and bylaws of the Foundation. We are confident that your distinguished expertise and dedication will steer our shared vision of holistic upliftment.
                  </p>
                </div>

                <div className="apt-sign-row">
                  <div>
                    <div style={{ fontSize: '12px', color: '#64748B' }}>Official Seal of Foundation</div>
                    <div style={{ marginTop: '8px', padding: '6px 14px', border: '1px dashed #94A3B8', display: 'inline-block', fontSize: '11px', fontWeight: '700', color: '#0F172A', borderRadius: '4px' }}>
                      GSDD ARARIA OFFICE
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '160px', borderTop: '1px solid #0F172A', marginBottom: '6px' }} />
                    <div style={{ fontSize: '13px', fontWeight: '800', color: '#0F172A' }}>National President</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>Global Skills & Digital Development Foundation</div>
                  </div>
                </div>
              </div>
            )}

            {/* Feature 11: Achievement Certificate */}
            {certSubtab === 'achievement' && (!achievementCert ? (
              <div role="status" style={{ padding: '28px', textAlign: 'center', color: '#64748B' }}>
                <p style={{ margin: 0 }}>No verified achievement certificate has been issued for this account yet.</p>
              </div>
            ) : (
              <div className="cert-paper-frame">
                <div className="cert-inner-border">
                  <div className="cert-badge-icon">
                    <Award size={32} />
                  </div>
                  <h3 className="cert-org-title">{organization.legalName}</h3>
                  <div className="cert-org-subtitle">
                    Recognizing Selfless Public Service &bull; Registered Section 8 NGO
                  </div>

                  <div className="cert-main-heading">Certificate of Achievement</div>
                  <div className="cert-presentation-text">Awarded in recognition of outstanding humanitarian contribution to</div>

                  <div className="cert-recipient-name">{member.name}</div>

                  <div className="cert-body-text">
                    For exemplary leadership, relentless commitment, and exceptional contribution in social service, rural outreach camps, and community welfare programs conducted under Global Skills & Digital Development Foundation.
                  </div>

                  <div className="cert-meta-grid">
                    <div className="cert-meta-item">
                      <span>AWARD REF</span>
                      <strong>{achievementCert?.certNo || 'Not issued'}</strong>
                    </div>
                    <div className="cert-meta-item">
                      <span>AWARDED ON</span>
                      <strong>{achievementCert?.date || '—'}</strong>
                    </div>
                    <div className="cert-meta-item">
                      <span>CADRE</span>
                      <strong>{member.designation}</strong>
                    </div>
                  </div>

                  <div className="cert-footer-row">
                    <div className="cert-sign-box">
                      <div className="cert-sign-line" />
                      <div className="cert-sign-label">Governing Patron</div>
                      <div className="cert-sign-sub">GSDD Foundation</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <QrCode size={48} color="#D97706" />
                      <div style={{ fontSize: '9px', color: '#92400E', marginTop: '2px' }}>MERIT VERIFIED</div>
                    </div>
                    <div className="cert-sign-box">
                      <div className="cert-sign-line" />
                      <div className="cert-sign-label">National President</div>
                      <div className="cert-sign-sub">GSDD Foundation</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
  );
}
