'use client';

import { Printer } from 'lucide-react';
import { donorTaxDetails } from '../donor-data';
import { organization } from '../../data/site-data';
import QRCodeSvg from '../../components/QRCodeSvg';

  function numberToWords(num) {
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function inWords(n) {
      if (n < 20) return a[n];
      if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
      if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + inWords(n % 100) : '');
      if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
      if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
      return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
    }

    return num ? `Rupees ${inWords(num)} Only` : 'Rupees Zero Only';
  }

export function CancelSubscriptionModal({ subId, reason, onReasonChange, onClose, onConfirm }) {
  if (!subId) return null;
  return (
        <div
          className="modal-overlay"
          onClick={() => onClose()}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#FFF',
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '440px',
              width: '90%',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
            }}
          >
            <h3 style={{ margin: '0 0 10px', color: '#DC2626', fontSize: '18px' }}>
              Cancel Recurring Pledge ({subId})
            </h3>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
              Are you sure you want to cancel your monthly recurring donation pledge? You can pause it anytime instead without losing your recurring donation history.
            </p>
            <div className="donor-form-group">
              <label style={{ fontSize: '12px', fontWeight: '700', color: '#0F172A', display: 'block', marginBottom: '6px' }}>
                Reason for cancellation (Optional)
              </label>
              <select
                value={reason}
                onChange={(e) => onReasonChange(e.target.value)}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              >
                <option value="Temporary financial budget">Temporary financial budget</option>
                <option value="Prefer one-time donations">Prefer one-time donations</option>
                <option value="Want to change cause/amount">Want to change cause/amount</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button
                type="button"
                className="button button-outline"
                onClick={() => onClose()}
                style={{ padding: '8px 16px', fontSize: '13px' }}
              >
                Keep Active
              </button>
              <button
                type="button"
                className="button"
                style={{ background: '#DC2626', color: '#FFF', padding: '8px 16px', fontSize: '13px', fontWeight: '700' }}
                onClick={() => onConfirm(subId)}
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
  );
}

export function ReceiptModal({ receipt, donor, onClose }) {
  if (!receipt) return null;
  return (
        <div className="modal-overlay" onClick={() => onClose()}>
          <div className="receipt-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="receipt-modal-topbar">
              <span style={{ fontSize: '13px', fontWeight: '700' }}>
                Official Section 80G Donation Receipt ({receipt.id})
              </span>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="button button-gold"
                  onClick={() => window.print()}
                  style={{ padding: '4px 12px', fontSize: '12px', fontWeight: '700' }}
                >
                  <Printer size={13} /> Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => onClose()}
                  style={{ background: 'transparent', border: 'none', color: '#FFF', cursor: 'pointer', fontSize: '18px' }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="receipt-paper-frame">
              <div className="receipt-header-box">
                <h2 className="receipt-org-title">{donorTaxDetails.bankAccount.accountName}</h2>
                <p className="receipt-org-sub">
                  A Statutory Section 8 Non-Profit Organization • Ministry of Corporate Affairs, Govt. of India
                </p>
                <p className="receipt-org-sub">
                  MCA Reg: {donorTaxDetails.mcaRegNumber} • PAN: {donorTaxDetails.panNumber} • 12A Reg: {donorTaxDetails.section12ANumber}
                </p>
                <p className="receipt-org-sub">
                  Head Office: {organization.address}
                </p>
                <span className="receipt-title-badge">OFFICIAL DONATION RECEIPT (UNDER SECTION 80G)</span>
              </div>

              <div className="receipt-statutory-row">
                <span><strong>Receipt No:</strong> {receipt.id}</span>
                <span><strong>Date:</strong> {receipt.date}</span>
                <span><strong>80G Approval:</strong> {donorTaxDetails.section80GNumber}</span>
              </div>

              <div className="receipt-detail-grid">
                <div>
                  <strong>Received with thanks from:</strong> {donor.name}
                </div>
                <div>
                  <strong>Donor ID:</strong> {donor.id}
                </div>
                <div>
                  <strong>Donor PAN:</strong> <span style={{ color: '#2563EB', fontWeight: '700' }}>{donor.pan || 'PAN PENDING'}</span>
                </div>
                <div>
                  <strong>Payment Mode:</strong> {receipt.method}
                </div>
                <div>
                  <strong>Bank Ref / UTR:</strong> <span style={{ fontFamily: 'monospace' }}>{receipt.utr}</span>
                </div>
                <div>
                  <strong>Contribution Type:</strong> {receipt.type}
                </div>
                <div className="full-span">
                  <strong>Residential / Office Address:</strong> {donor.address}
                </div>
              </div>

              <div className="table-responsive">
              <table className="receipt-table-box">
                <thead>
                  <tr>
                    <th>Allocation / Purpose of Donation</th>
                    <th style={{ textAlign: 'right' }}>Amount (INR)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <strong>{receipt.program}</strong>
                      <span style={{ fontSize: '11px', color: '#64748B', display: 'block' }}>
                        Voluntary contribution for non-profit charitable social empowerment programs
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '800', fontSize: '15px' }}>
                      ₹{receipt.amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={2} style={{ background: '#F8FAFC', fontWeight: '700' }}>
                      In Words: {numberToWords(receipt.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>
              </div>

              <div className="receipt-statutory-notice">
                <strong>Tax Exemption Note:</strong> Donations to Global Skills & Digital Development Foundation are eligible for 50% tax deduction under Section 80G(5)(vi) of the Income Tax Act, 1961 vide Order No. {donorTaxDetails.section80GNumber}. Donor PAN is required to file Form 10BD with the Income Tax portal.
              </div>

              <div className="receipt-footer-signatures">
                <div className="signature-box">
                  <QRCodeSvg
                    value={`https://gsddfoundation.org/verify/?code=${encodeURIComponent(receipt.receiptNo || receipt.id)}`}
                    size={76}
                    label="Verify Receipt"
                  />
                </div>

                <div className="signature-box">
                  <div className="signature-line" />
                  <strong>Authorized Treasurer / Secretary</strong>
                  <span style={{ display: 'block' }}>GSDD Foundation Board of Trustees</span>
                </div>
              </div>
            </div>
          </div>
        </div>
  );
}
