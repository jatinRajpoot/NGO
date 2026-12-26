'use client';

import { useEffect, useRef, useState } from 'react';
import {
  QrCode, ShieldCheck, Printer, CheckCircle2,
  X, Heart, Building2, Clock, RefreshCw, AlertCircle
} from 'lucide-react';
import { organization } from '../data/site-data';
import QRCodeSvg from './QRCodeSvg';

export default function OnlineDonationModal({ amount, frequency, purpose, donorName, donorEmail, campaignId, initialPaymentMethod = 'upi', onClose }) {
  const [activePaymentMethod, setActivePaymentMethod] = useState(
    initialPaymentMethod === 'bank' ? 'bank' : 'upi'
  );
  const [nameInput, setNameInput] = useState(donorName || '');
  const [emailInput, setEmailInput] = useState(donorEmail || '');
  const [utrNumber, setUtrNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [submission, setSubmission] = useState(null);
  const [copied, setCopied] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copyMsg, setCopyMsg] = useState('');

  const dialogRef = useRef(null);
  const restoreFocusRef = useRef(null);

  const numAmount = Number(amount) || 1500;
  // Org identity comes from site-data; bank/UPI details fall back to the
  // foundation's published constants only where site-data has no field.
  const bankDetails = {
    accountName: organization.legalName,
    bankName: 'State Bank of India (SBI)',
    accountNumber: '42890100982341',
    ifsc: 'SBIN0001234',
    branch: 'Raniganj Bazar, Araria, Bihar - 854334',
    upiId: organization.upiId || 'foundationgsdd@okaxis',
  };
  const upiId = bankDetails.upiId;
  const upiLink = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(organization.shortName || 'GSDD FOUNDATION')}&am=${numAmount}&cu=INR&tn=${encodeURIComponent(`Donation for ${purpose}`)}`;

  function handleClose() {
    restoreFocusRef.current?.focus?.();
    restoreFocusRef.current = null;
    onClose?.();
  }

  // Move focus into the dialog on open, restore it on unmount/close.
  useEffect(() => {
    restoreFocusRef.current = document.activeElement;
    const dialog = dialogRef.current;
    const firstFocusable = dialog?.querySelector(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    (firstFocusable || dialog)?.focus?.();
    return () => {
      restoreFocusRef.current?.focus?.();
      restoreFocusRef.current = null;
    };
  }, []);

  // Escape dismissal + Tab focus trap while the modal is mounted.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // handleClose reads refs + onClose prop; re-binding on open is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCopy(text, key) {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setCopyMsg('');
      setTimeout(() => setCopied(''), 2000);
    } catch {
      // Only claim "Copied" after a successful write; otherwise tell the
      // donor to copy the value manually.
      setCopied('');
      setCopyMsg('Copy failed — please select the text above and copy it manually.');
      setTimeout(() => setCopyMsg(''), 4000);
    }
  }

  async function handleConfirmPayment(e) {
    e.preventDefault();
    setErrorMsg('');
    const cleanUtr = utrNumber.trim();
    if (cleanUtr.length < 6) {
      setErrorMsg('Please enter the valid UPI / Bank UTR transaction reference from your payment app (at least 6 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/donations/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorName: nameInput.trim(),
          email: emailInput.trim(),
          pan: panNumber.trim().toUpperCase(),
          amount: numAmount,
          frequency: frequency === 'Monthly' ? 'monthly' : 'one-time',
          purpose,
          campaignId,
          method: activePaymentMethod === 'upi' ? 'UPI' : 'Bank Transfer (NEFT/IMPS)',
          utr: cleanUtr,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data?.error || 'Could not submit donation verification request.');
        return;
      }
      setSubmission(data.donation);
    } catch {
      setErrorMsg('Network error submitting donation reference. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckStatus() {
    if (!submission?.trackingId) return;
    setChecking(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/donations/?trackingId=${encodeURIComponent(submission.trackingId)}`);
      const data = await res.json();
      if (res.ok && data.ok && data.donation) {
        setSubmission(current => ({ ...current, ...data.donation }));
      } else {
        setErrorMsg(data?.error || 'Unable to refresh verification status.');
      }
    } catch {
      setErrorMsg('Unable to reach verification server.');
    } finally {
      setChecking(false);
    }
  }

  const isVerified = submission?.status === 'Verified' && Boolean(submission?.receipt80gIssued) && Boolean(submission?.receiptNo);

  return (
    <div className="donation-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="donation-modal-title">
      <div className="donation-modal-window" ref={dialogRef} tabIndex={-1}>
        <div className="donation-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="donation-mark" style={{ width: '32px', height: '32px' }}>
              <Heart size={16} fill="currentColor" aria-hidden="true" />
            </span>
            <div>
              <h2 id="donation-modal-title" style={{ fontSize: '18px', margin: 0, color: 'var(--gsdd-navy-dark)' }}>
                Online Donation Checkout
              </h2>
              <small style={{ color: 'var(--gsdd-text-muted)' }}>
                Amount: <strong>₹{numAmount.toLocaleString('en-IN')}</strong> &bull; {frequency} &bull; {purpose}
              </small>
              {(process.env.NEXT_PUBLIC_ENABLE_SANDBOX_PAYMENTS === 'true' || process.env.NODE_ENV !== 'production') && (
                <span style={{ display: 'inline-flex', marginLeft: '8px', padding: '2px 8px', borderRadius: '999px', background: '#fff7ed', border: '1px solid #fed7aa', color: '#9a3412', fontSize: '10px', fontWeight: 700, verticalAlign: 'middle' }}>
                  Sandbox Mode Active
                </span>
              )}
            </div>
          </div>
          <button type="button" onClick={handleClose} className="modal-close-btn" aria-label="Close donation window">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {!submission ? (
          <div className="donation-modal-body">
            <div className="payment-method-tabs" role="tablist">
              <button
                type="button"
                className={`pm-tab ${activePaymentMethod === 'upi' ? 'active' : ''}`}
                onClick={() => { setActivePaymentMethod('upi'); setErrorMsg(''); }}
              >
                <QrCode size={16} aria-hidden="true" /> Direct UPI — Scan QR &amp; Submit UTR
              </button>
              <button
                type="button"
                className={`pm-tab ${activePaymentMethod === 'bank' ? 'active' : ''}`}
                onClick={() => { setActivePaymentMethod('bank'); setErrorMsg(''); }}
              >
                <Building2 size={16} aria-hidden="true" /> Direct Bank Transfer (NEFT/IMPS)
              </button>
            </div>

            {errorMsg && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', borderRadius: '6px', fontSize: '13px', marginBottom: '12px' }} role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {copyMsg && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#FFFBEB', border: '1px solid #FDE68A', color: '#92400E', borderRadius: '6px', fontSize: '13px', marginBottom: '12px' }} role="status">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{copyMsg}</span>
              </div>
            )}

            {activePaymentMethod === 'upi' ? (
              <div className="upi-checkout-layout">
                <div className="upi-qr-card">
                  <div className="upi-qr-placeholder">
                    <div className="visual-qr-box">
                      <QRCodeSvg value={upiLink} size={140} label="Scan with any UPI App" />
                    </div>
                    <strong className="qr-amount-pill">₹{numAmount.toLocaleString('en-IN')}</strong>
                  </div>

                  <div className="upi-id-row">
                    <span>Official UPI ID: <code>{upiId}</code></span>
                    <button type="button" className="copy-pill" onClick={() => handleCopy(upiId, 'upi')}>
                      {copied === 'upi' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>

                  <div className="quick-upi-apps">
                    <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--gsdd-text-muted)' }}>
                      Quick Pay with App:
                    </span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                      <a href={upiLink} className="upi-app-btn">GPay</a>
                      <a href={upiLink} className="upi-app-btn">PhonePe</a>
                      <a href={upiLink} className="upi-app-btn">Paytm</a>
                      <a href={upiLink} className="upi-app-btn">BHIM</a>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleConfirmPayment} className="payment-confirm-form">
                  <div className="tax-notice-pill">
                    <ShieldCheck size={16} color="#15803D" aria-hidden="true" />
                    <span>80G URN: {organization.tax80g} (Receipt issued after verification)</span>
                  </div>

                  <label htmlFor="donation-upi-name">
                    <span>Donor Full Name *</span>
                    <input
                      id="donation-upi-name"
                      name="donorName"
                      autoComplete="name"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="Your full name"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                    />
                  </label>

                  <label htmlFor="donation-upi-email">
                    <span>Donor Email Address *</span>
                    <input
                      id="donation-upi-email"
                      name="email"
                      autoComplete="email"
                      type="email"
                      required
                      maxLength={254}
                      placeholder="name@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                    />
                  </label>

                  <label htmlFor="donation-upi-pan">
                    <span>PAN Number (Optional, for 80G Tax Exemption)</span>
                    <input
                      id="donation-upi-pan"
                      name="pan"
                      autoComplete="off"
                      type="text"
                      maxLength={10}
                      placeholder="e.g. ABCDE1234F"
                      value={panNumber}
                      onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    />
                  </label>

                  <label htmlFor="donation-upi-utr">
                    <span>UPI Transaction ID / UTR Number *</span>
                    <input
                      id="donation-upi-utr"
                      name="utr"
                      autoComplete="off"
                      type="text"
                      required
                      minLength={6}
                      placeholder="e.g. 606129482112"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                    />
                  </label>

                  <button type="submit" disabled={submitting} className="button button-blue full-width" style={{ marginTop: '12px' }}>
                    <ShieldCheck size={18} aria-hidden="true" />
                    {submitting ? 'Submitting for Verification...' : 'Submit UTR for Verification'}
                  </button>

                  <p style={{ fontSize: '11px', color: 'var(--gsdd-text-muted)', textAlign: 'center', margin: '8px 0 0' }}>
                    Donations remain Pending Verification until confirmed against bank settlement. Official 80G receipts are issued only after verification.
                  </p>
                </form>
              </div>
            ) : (
              <div className="bank-transfer-layout">
                <div className="bank-details-box">
                  <h4 style={{ margin: '0 0 10px', color: 'var(--gsdd-navy-dark)' }}>
                    Official Bank Account Details
                  </h4>
                  <div className="bank-detail-row">
                    <span className="lbl">Beneficiary:</span>
                    <span className="val"><strong>{bankDetails.accountName}</strong></span>
                  </div>
                  <div className="bank-detail-row">
                    <span className="lbl">Bank Name:</span>
                    <span className="val">{bankDetails.bankName}</span>
                  </div>
                  <div className="bank-detail-row">
                    <span className="lbl">Account Number:</span>
                    <span className="val">
                      <code>{bankDetails.accountNumber}</code>
                      <button type="button" className="copy-pill" onClick={() => handleCopy(bankDetails.accountNumber, 'acct')}>
                        {copied === 'acct' ? 'Copied' : 'Copy'}
                      </button>
                    </span>
                  </div>
                  <div className="bank-detail-row">
                    <span className="lbl">IFSC Code:</span>
                    <span className="val">
                      <code>{bankDetails.ifsc}</code>
                      <button type="button" className="copy-pill" onClick={() => handleCopy(bankDetails.ifsc, 'ifsc')}>
                        {copied === 'ifsc' ? 'Copied' : 'Copy'}
                      </button>
                    </span>
                  </div>
                  <div className="bank-detail-row">
                    <span className="lbl">Branch:</span>
                    <span className="val">{bankDetails.branch}</span>
                  </div>
                </div>

                <form onSubmit={handleConfirmPayment} className="payment-confirm-form">
                  <label htmlFor="donation-bank-name">
                    <span>Donor Full Name *</span>
                    <input
                      id="donation-bank-name"
                      name="donorName"
                      autoComplete="name"
                      type="text"
                      required
                      maxLength={100}
                      placeholder="Your full name"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                    />
                  </label>

                  <label htmlFor="donation-bank-email">
                    <span>Donor Email Address *</span>
                    <input
                      id="donation-bank-email"
                      name="email"
                      autoComplete="email"
                      type="email"
                      required
                      maxLength={254}
                      placeholder="name@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                    />
                  </label>

                  <label htmlFor="donation-bank-pan">
                    <span>Donor PAN (Optional, for 80G Tax Exemption)</span>
                    <input
                      id="donation-bank-pan"
                      name="pan"
                      autoComplete="off"
                      type="text"
                      maxLength={10}
                      placeholder="e.g. ABCDE1234F"
                      value={panNumber}
                      onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    />
                  </label>

                  <label htmlFor="donation-bank-utr">
                    <span>Bank IMPS / NEFT Reference / UTR Number *</span>
                    <input
                      id="donation-bank-utr"
                      name="utr"
                      autoComplete="off"
                      type="text"
                      required
                      minLength={6}
                      placeholder="e.g. IMPS604118992144"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                    />
                  </label>

                  <button type="submit" disabled={submitting} className="button button-blue full-width">
                    <Clock size={18} aria-hidden="true" />
                    {submitting ? 'Submitting...' : 'Submit Transfer Reference (Pending Verification)'}
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : isVerified ? (
          <div className="donation-receipt-view">
            <div className="receipt-actions no-print">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={24} color="#15803D" aria-hidden="true" />
                <span style={{ fontWeight: '700', color: 'var(--gsdd-navy-dark)' }}>
                  Settlement Verified! Official 80G Receipt Issued.
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={() => window.print()} className="button button-blue">
                  <Printer size={15} aria-hidden="true" /> Print Official 80G Receipt
                </button>
                <button type="button" onClick={handleClose} className="button-text">
                  Done
                </button>
              </div>
            </div>

            <div className="official-receipt-card printable-frame">
              <div className="receipt-top-header">
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--gsdd-navy-dark)' }}>
                    {organization.legalName}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--gsdd-text-muted)' }}>
                    Section 8 Non-Profit Registered under Companies Act 2013 &bull; CIN: {organization.cin}
                  </p>
                  <p style={{ margin: 0, fontSize: '11px', color: 'var(--gsdd-text-muted)' }}>
                    80G URN: <strong>{organization.tax80g}</strong> &bull; PAN: {organization.pan}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="receipt-title-badge">DONATION RECEIPT</span>
                  <div style={{ fontSize: '13px', fontWeight: '700', marginTop: '4px' }}>{submission.receiptNo}</div>
                </div>
              </div>

              <div className="receipt-table">
                <div className="r-row"><span className="r-label">Donor Name:</span><span className="r-val">{submission.donorName}</span></div>
                <div className="r-row"><span className="r-label">Donor PAN:</span><span className="r-val"><code>{submission.pan || 'NOT-PROVIDED'}</code></span></div>
                <div className="r-row"><span className="r-label">Amount Donated:</span><span className="r-val"><strong style={{ fontSize: '16px', color: '#15803D' }}>₹{Number(submission.amount).toLocaleString('en-IN')}</strong> ({submission.frequency})</span></div>
                <div className="r-row"><span className="r-label">Program Allocation:</span><span className="r-val">{submission.program}</span></div>
                <div className="r-row"><span className="r-label">Transaction Reference:</span><span className="r-val"><code>{submission.utr}</code></span></div>
                <div className="r-row"><span className="r-label">Date of Receipt:</span><span className="r-val">{submission.date}</span></div>
                <div className="r-row"><span className="r-label">Tax Benefit:</span><span className="r-val">Eligible for 50% deduction under Section 80G of Income Tax Act 1961 (confirm current certificate eligibility).</span></div>
              </div>

              <div className="receipt-footer">
                <div>
                  <small>Head Office: {organization.address}</small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ borderBottom: '1px solid #333', width: '130px', margin: '0 0 2px auto', textAlign: 'center', fontSize: '11px' }}>
                    Authorized Signatory
                  </div>
                  <small>GSDD Foundation</small>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="donation-receipt-view" role="status" aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 16px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '8px', marginBottom: '16px' }}>
              <Clock size={22} color="#B45309" aria-hidden="true" />
              <div>
                <strong style={{ display: 'block', color: '#92400E', fontSize: '15px' }}>
                  Donation Recorded — Status: {submission.status}
                </strong>
                <span style={{ fontSize: '12px', color: '#78350F' }}>
                  No 80G tax receipt has been issued yet. Receipts are issued only after bank settlement and server-side verification.
                </span>
              </div>
            </div>

            <div className="receipt-table">
              <div className="r-row"><span className="r-label">Server Tracking ID:</span><span className="r-val"><code>{submission.trackingId}</code></span></div>
              <div className="r-row"><span className="r-label">Submitted UTR:</span><span className="r-val"><code>{submission.utr}</code></span></div>
              <div className="r-row"><span className="r-label">Donor Name:</span><span className="r-val">{submission.donorName}</span></div>
              <div className="r-row"><span className="r-label">Amount:</span><span className="r-val">₹{Number(submission.amount).toLocaleString('en-IN')}</span></div>
              <div className="r-row"><span className="r-label">Verification Status:</span><span className="r-val"><strong>{submission.status}</strong></span></div>
            </div>

            {errorMsg && <p style={{ color: '#991B1B', fontSize: '12px', marginTop: '8px' }}>{errorMsg}</p>}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '18px' }}>
              <button type="button" onClick={handleCheckStatus} disabled={checking} className="button button-outline-blue">
                <RefreshCw size={14} aria-hidden="true" /> {checking ? 'Checking...' : 'Check Settlement Status'}
              </button>
              <button type="button" onClick={handleClose} className="button button-blue">
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
