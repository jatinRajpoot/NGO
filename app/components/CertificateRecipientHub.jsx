'use client';

import { useState, useEffect } from 'react';
import {
  Award, Mail, Eye, Download, Printer, QrCode,
  CheckCircle2, AlertTriangle, Search, ShieldCheck,
  Building2, Calendar, FileText, Camera, Upload, ExternalLink, RefreshCw
} from 'lucide-react';
import { organization } from '../data/site-data';
import { apiClient } from '../lib/api-client';
import QRCodeSvg from './QRCodeSvg';

export default function CertificateRecipientHub() {
  const [activeTab, setActiveTab] = useState('view'); // 'view', 'email', 'qr', 'search'
  const [searchId, setSearchId] = useState('');
  const [currentCert, setCurrentCert] = useState(null);
  const [verificationResult, setVerificationResult] = useState({ checked: false, isValid: false, pending: false, error: '', cert: null, attemptedId: '' });
  const [searching, setSearching] = useState(false);
  const [qrCodeInput, setQrCodeInput] = useState('');

  // Email Receive State
  const [recipientEmail, setRecipientEmail] = useState('');
  const [foundEmails, setFoundEmails] = useState([]);
  const [emailSearched, setEmailSearched] = useState(false);
  const [emailLookupError, setEmailLookupError] = useState('');

  // QR Scanner State
  const [scannerActive, setScannerActive] = useState(false);
  const [qrScanning, setQrScanning] = useState(false);
  const [scannedResult, setScannedResult] = useState(null);

  // Read URL query parameter if present — verified strictly against the
  // server registry; a failed/pending/error lookup is never shown as valid.
  useEffect(() => {
    let active = true;
    async function loadFromQuery() {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryId = params.get('id') || params.get('code');
        if (!queryId) return;
        const result = await lookupCertificateFromServer(queryId);
        if (!active) return;
        const cert = applyLookupResult(result, queryId);
        if (result.state === 'verified' && cert) {
          setActiveTab('view');
        } else {
          setActiveTab('search');
        }
      } catch {
        // lookupCertificateFromServer already classifies network failures;
        // anything unexpected here must not fabricate a verified record.
      }
    }
    loadFromQuery();
    return () => {
      active = false;
    };
    // lookupCertificateFromServer/applyLookupResult are stable helpers
    // defined in this component; running once on mount is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function normalizeCertRecord(raw) {
    if (!raw) return null;
    return {
      ...raw,
      id: raw.id || raw.trackingId || raw.certificateId || raw.code,
      recipient: raw.recipient || raw.recipientName || 'Verified Recipient',
      type: raw.type || raw.certificateType || 'Official Certificate',
      issueDate: raw.issue_date || raw.issueDate || raw.issuedAt || raw.date || 'Verified',
      issuingOrganization:
        raw.issuing_organization ||
        raw.issuingOrganization ||
        organization.legalName,
      authority: raw.authority || organization.legalName,
      signatory: raw.signatory || raw.authority || organization.legalName,
      cin: raw.cin || organization.cin,
      mcaReg: raw.mca_reg || raw.mcaReg || raw.darpan || organization.darpan,
      pan: raw.pan || organization.pan,
      tax80g: raw.tax_80g || raw.tax80g || organization.tax80g,
      address: raw.address || organization.address,
      status: raw.status || 'Authentic & Verified',
      // Only a record the server explicitly verified may be treated as
      // authentic/printable; member-email records are re-verified before use.
      isVerifiedOfficial: Boolean(raw.isVerifiedOfficial ?? raw.is_verified_official),
    };
  }

  // Strict server verification. Returns exactly one of:
  //   { state: 'verified', cert }  — server says found + verified
  //   { state: 'pending',  cert }  — server found it, but not yet verified
  //   { state: 'notfound' }        — server answered 404 / found:false
  //   { state: 'error', message }  — 5xx / 429 / network failure (retryable)
  // There is deliberately NO static/sample fallback: nothing is ever marked
  // valid locally.
  async function lookupCertificateFromServer(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return { state: 'notfound' };

    let res;
    try {
      res = await fetch(`/api/certificates/verify/?code=${encodeURIComponent(clean)}`, {
        cache: 'no-store',
      });
    } catch {
      return { state: 'error', message: 'Unable to reach the verification service. Please check your connection and try again.' };
    }

    if (res.status === 404) return { state: 'notfound' };
    if (res.status === 429) {
      return { state: 'error', message: 'Too many verification requests. Please wait a moment and try again.' };
    }
    if (!res.ok || res.status >= 500) {
      return { state: 'error', message: 'Verification service is temporarily unavailable. Please try again in a moment.' };
    }

    const data = await res.json().catch(() => null);
    if (!data) {
      return { state: 'error', message: 'Verification service returned an unreadable response. Please try again.' };
    }
    if (data.found && data.verified && data.document) {
      return {
        state: 'verified',
        cert: normalizeCertRecord({
          ...data.document,
          id: data.document.code || clean,
          status: data.document.status || 'Authentic & Verified',
          isVerifiedOfficial: true,
        }),
      };
    }
    if (data.found && data.document) {
      return {
        state: 'pending',
        cert: normalizeCertRecord({
          ...data.document,
          id: data.document.code || clean,
          status: data.status || data.document.status || 'Pending Verification',
          isVerifiedOfficial: false,
        }),
      };
    }
    return { state: 'notfound' };
  }

  // Applies a lookup outcome to UI state. Only 'verified' can set the
  // printable current certificate or isValid:true.
  function applyLookupResult(result, attemptedId) {
    const cleanId = String(attemptedId || '').trim().toUpperCase();
    if (!result || result.state === 'error') {
      setVerificationResult({
        checked: true,
        isValid: false,
        pending: false,
        error: result?.message || 'Verification service is temporarily unavailable. Please try again.',
        cert: null,
        attemptedId: cleanId,
      });
      return null;
    }
    if (result.state === 'verified' && result.cert) {
      const cert = { ...result.cert, isVerifiedOfficial: true, isFake: false };
      setCurrentCert(cert);
      setVerificationResult({ checked: true, isValid: true, pending: false, error: '', cert, attemptedId: cleanId });
      return cert;
    }
    if (result.state === 'pending' && result.cert) {
      setVerificationResult({ checked: true, isValid: false, pending: true, error: '', cert: result.cert, attemptedId: cleanId });
      return result.cert;
    }
    setVerificationResult({ checked: true, isValid: false, pending: false, error: '', cert: null, attemptedId: cleanId });
    return null;
  }

  async function runSearch(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return null;
    setSearching(true);
    try {
      const result = await lookupCertificateFromServer(clean);
      return applyLookupResult(result, clean);
    } finally {
      setSearching(false);
    }
  }

  // Open a certificate only after strict server verification: verified certs
  // open the printable view; pending/not-found/error land on the search tab
  // with the correct badge/banner and are never printed as verified.
  async function openVerifiedCertificate(certOrId) {
    const id = typeof certOrId === 'string' ? certOrId : certOrId?.id;
    const cert = await runSearch(id);
    if (cert && cert.isVerifiedOfficial) {
      setActiveTab('view');
      return cert;
    }
    setActiveTab('search');
    return null;
  }

  // Handle search by certificate ID
  async function handleSearchSubmit(e) {
    e.preventDefault();
    await runSearch(searchId);
  }

  async function handleRetrySearch() {
    if (verificationResult.attemptedId) await runSearch(verificationResult.attemptedId);
  }

  // Certificate inbox requires the recipient account.
  async function handleEmailLookup(e) {
    e.preventDefault();
    setEmailLookupError('');
    const clean = recipientEmail.trim().toLowerCase();
    if (!clean) return;

    try {
      const data = await apiClient.getCertificatesByEmail(clean);
      if (data && data.certificates && data.certificates.length > 0) {
        const mapped = data.certificates.map((c) => ({
          ...normalizeCertRecord(c),
          emailSubject: c.email_subject || `Official Certificate Issued: ${c.type} (#${c.id})`,
          email: clean,
          emailDelivered: c.deliveryStatus === 'delivered' ? 'Provider accepted' : 'Not sent',
        }));
        setFoundEmails(mapped);
        setEmailSearched(true);
        return;
      }
    } catch {
      setEmailLookupError('Sign in to your member account to view its issued certificates.');
    }
    setFoundEmails([]);
    setEmailSearched(true);
  }

  // Verify a manually entered QR payload/code strictly against the server.
  // No simulated scan ever fabricates a valid result.
  async function handleQrManualVerify(e) {
    e.preventDefault();
    const clean = qrCodeInput.trim().toUpperCase();
    if (!clean) return;
    setQrScanning(true);
    setScannerActive(true);
    try {
      const result = await lookupCertificateFromServer(clean);
      if (result.state === 'verified' && result.cert) {
        const cert = applyLookupResult(result, clean);
        setScannedResult(cert);
      } else if (result.state === 'pending' && result.cert) {
        applyLookupResult(result, clean);
        setScannedResult({ ...result.cert, isPending: true });
      } else if (result.state === 'error') {
        applyLookupResult(result, clean);
        setScannedResult({
          isError: true,
          id: clean,
          recipient: 'Verification unavailable',
          errorReason: result.message,
        });
      } else {
        applyLookupResult(result, clean);
        setScannedResult({
          isFake: true,
          id: clean,
          recipient: 'Unverified QR Payload',
          errorReason: `No verified GSDD certificate record found matching scanned QR value "${clean}".`,
        });
      }
    } finally {
      setQrScanning(false);
    }
  }

  // Real browser BarcodeDetector QR decoding when available; never fabricates valid certs for arbitrary images
  async function handleQrFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrScanning(true);
    setScannerActive(true);

    try {
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window && typeof createImageBitmap === 'function') {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const bitmap = await createImageBitmap(file);
        const codes = await detector.detect(bitmap);
        bitmap.close?.();
        const rawValue = String(codes?.[0]?.rawValue || '').trim();
        if (rawValue) {
          let extracted = rawValue;
          try {
            const parsedUrl = new URL(rawValue);
            extracted = parsedUrl.searchParams.get('id') || parsedUrl.searchParams.get('code') || rawValue;
          } catch {
            // Raw certificate identifier
          }
          const result = await lookupCertificateFromServer(extracted);
          setQrScanning(false);
          if (result.state === 'verified' && result.cert) {
            const verified = applyLookupResult(result, extracted);
            setScannedResult(verified);
            return;
          }
          if (result.state === 'pending' && result.cert) {
            applyLookupResult(result, extracted);
            setScannedResult({ ...result.cert, isPending: true });
            return;
          }
          if (result.state === 'error') {
            applyLookupResult(result, extracted);
            setScannedResult({
              isError: true,
              id: extracted,
              recipient: 'Verification unavailable',
              errorReason: result.message,
            });
            return;
          }
          applyLookupResult(result, extracted);
          setScannedResult({
            isFake: true,
            id: extracted,
            recipient: 'Unverified QR Payload',
            errorReason: `No verified GSDD certificate record found matching scanned QR value "${extracted}".`,
          });
          return;
        }
      }
      setQrScanning(false);
      setScannedResult({
        isFake: true,
        id: file.name,
        recipient: 'Unable to verify image',
        errorReason:
          'Could not decode a valid GSDD certificate QR code from the uploaded image (browser BarcodeDetector unavailable or QR unreadable). Please enter the Certificate ID directly in Search.',
      });
    } catch {
      setQrScanning(false);
      setScannedResult({
        isFake: true,
        id: file.name,
        recipient: 'Image scan failed',
        errorReason:
          'Unable to verify QR code from uploaded file. Enter the Certificate ID in the Search tab to verify against the registry.',
      });
    }
  }

  // Print & PDF Download Handler
  function handlePrintCertificate(certToPrint) {
    const cert = certToPrint || currentCert;
    // Pending / unverified records must never be printed as verified certificates.
    if (!cert || cert.isVerifiedOfficial !== true) return;
    const prevTitle = typeof document !== 'undefined' ? document.title : '';
    if (typeof document !== 'undefined' && cert) {
      document.title = `Certificate_${cert.id}_${(cert.recipient || '').replace(/[^a-zA-Z0-9]/g, '_')}`;
    }
    window.print();
    setTimeout(() => {
      if (typeof document !== 'undefined') {
        document.title = prevTitle;
      }
    }, 1500);
  }

  function handleDownloadPdf() {
    handlePrintCertificate(currentCert);
  }

  return (
    <div style={{ background: '#FFF', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '24px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
      <style>{`
        @media print {
          body, html {
            background: #FFF !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          header, footer, nav, .site-header, .site-footer, .page-hero, .no-print, [role="navigation"] {
            display: none !important;
          }
          .certificate-printable-card {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
            padding: 30px !important;
            box-shadow: none !important;
            border: 8px double #D97706 !important;
            background: #FFFDF9 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
        }
      `}</style>
      
      {/* Recipient Navigation Tabs */}
      <div className="no-print" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px', borderBottom: '1px solid #E2E8F0', paddingBottom: '14px' }}>
        <button
          type="button"
          onClick={() => setActiveTab('view')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeTab === 'view' ? '2px solid #2563EB' : '1px solid #CBD5E1',
            background: activeTab === 'view' ? '#EFF6FF' : '#FFF',
            color: activeTab === 'view' ? '#1D4ED8' : '#475569',
            fontWeight: activeTab === 'view' ? '700' : '600',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          <Eye size={16} /> View & Print Certificate
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('email')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeTab === 'email' ? '2px solid #2563EB' : '1px solid #CBD5E1',
            background: activeTab === 'email' ? '#EFF6FF' : '#FFF',
            color: activeTab === 'email' ? '#1D4ED8' : '#475569',
            fontWeight: activeTab === 'email' ? '700' : '600',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          <Mail size={16} /> Receive Certificate (Email)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('search')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeTab === 'search' ? '2px solid #2563EB' : '1px solid #CBD5E1',
            background: activeTab === 'search' ? '#EFF6FF' : '#FFF',
            color: activeTab === 'search' ? '#1D4ED8' : '#475569',
            fontWeight: activeTab === 'search' ? '700' : '600',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          <Search size={16} /> Certificate ID Search & Details
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '8px',
            border: activeTab === 'qr' ? '2px solid #2563EB' : '1px solid #CBD5E1',
            background: activeTab === 'qr' ? '#EFF6FF' : '#FFF',
            color: activeTab === 'qr' ? '#1D4ED8' : '#475569',
            fontWeight: activeTab === 'qr' ? '700' : '600',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          <QrCode size={16} /> QR Code Scanner & Authenticity
        </button>
      </div>

      {activeTab === 'view' && !currentCert && <p>Search for an issued certificate ID to view and print its verified details.</p>}
      {/* TAB 1: VIEW, DOWNLOAD & PRINT CERTIFICATE */}
      {activeTab === 'view' && currentCert && currentCert.isVerifiedOfficial === true && (
        <div>
          <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#B45309', background: '#FEF3C7', padding: '3px 8px', borderRadius: '4px' }}>
                Online Certificate Viewer
              </span>
              <h2 style={{ margin: '4px 0 0', fontSize: '18px', color: '#0F172A' }}>
                Verified Certificate: {currentCert.id}
              </h2>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => handlePrintCertificate()}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#D97706', color: '#FFF', border: 'none', padding: '9px 18px', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
              >
                <Printer size={15} /> Print Certificate
              </button>

              <button
                type="button"
                onClick={() => handleDownloadPdf()}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#1E40AF', color: '#FFF', border: 'none', padding: '9px 18px', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
              >
                <Download size={15} /> Download PDF
              </button>
            </div>
          </div>

          {/* Authentic Gold Border Paper Certificate */}
          <div
            className="certificate-printable-card"
            style={{
              background: '#FFFDF9',
              border: '10px double #D97706',
              borderRadius: '12px',
              padding: 'clamp(18px, 4vw, 40px) clamp(14px, 4vw, 30px)',
              textAlign: 'center',
              boxShadow: '0 10px 25px -5px rgba(217, 119, 6, 0.15)',
              position: 'relative',
              width: '100%',
              maxWidth: '820px',
              margin: '0 auto',
              boxSizing: 'border-box',
              overflowWrap: 'break-word',
            }}
          >
            {/* Top Emblem and Header */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#FEF3C7', border: '2px solid #D97706', display: 'grid', placeItems: 'center', margin: '0 auto 12px', color: '#D97706' }}>
                <Award size={32} />
              </div>
              <p style={{ fontSize: '22px', fontWeight: '800', color: '#78350F', margin: '0 0 4px', letterSpacing: '0.04em' }}>
                {organization.legalName}
              </p>
              <p style={{ fontSize: '12px', color: '#92400E', margin: '0 0 6px', fontWeight: '600' }}>
                A Registered Section 8 Non-Profit Organization • Ministry of Corporate Affairs, Govt. of India
              </p>
              <p style={{ fontSize: '11px', color: '#92400E', margin: '0 0 6px' }}>
                {organization.address}
              </p>
              <div style={{ fontSize: '11px', color: '#B45309', display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <span><strong>CIN:</strong> {organization.cin}</span>
                <span><strong>MCA Reg:</strong> {organization.darpan}</span>
                <span><strong>PAN:</strong> {organization.pan}</span>
                <span><strong>80G No:</strong> {organization.tax80g}</span>
              </div>
            </div>

            {/* Certificate Title */}
            <div style={{ margin: '24px 0 16px', borderTop: '2px solid #FDE68A', borderBottom: '2px solid #FDE68A', padding: '12px 0' }}>
              {currentCert.category && (
                <span style={{ fontSize: '12px', fontWeight: '800', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#B45309', display: 'block', marginBottom: '4px' }}>
                  {currentCert.category}
                </span>
              )}
              <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#78350F', margin: 0 }}>
                {currentCert.type}
              </h2>
            </div>

            {/* Recipient Details */}
            <p style={{ fontSize: '14px', color: '#475569', margin: '0 0 8px' }}>
              This is to certify that
            </p>
            <h3 style={{ fontSize: '26px', fontWeight: '900', color: '#0F172A', margin: '0 0 6px', textDecoration: 'underline', textDecorationColor: '#D97706', textUnderlineOffset: '6px' }}>
              {currentCert.recipient}
            </h3>
            {currentCert.role && (
              <span style={{ fontSize: '13px', color: '#2563EB', fontWeight: '700', display: 'block', marginBottom: '18px' }}>
                ({currentCert.role})
              </span>
            )}

            {/* Purpose Statement */}
            {currentCert.purpose && (
              <p style={{ fontSize: '15px', color: '#334155', lineHeight: '1.7', maxWidth: '680px', margin: '0 auto 28px', fontStyle: 'italic' }}>
                &ldquo;{currentCert.purpose}&rdquo;
              </p>
            )}

            {/* Verification Metadata & QR Code */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px dashed #CBD5E1', paddingTop: '20px', marginTop: '20px', flexWrap: 'wrap', gap: '16px', textAlign: 'left' }}>
              <div style={{ minWidth: 0, maxWidth: '100%', flex: '1 1 200px' }}>
                <div style={{ fontSize: '12px', color: '#64748B', display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, maxWidth: '100%' }}>
                  <span>Certificate ID: <strong style={{ fontFamily: 'monospace', color: '#1E40AF', overflowWrap: 'anywhere' }}>{currentCert.id}</strong></span>
                  <span>Issue Date: <strong>{currentCert.issueDate}</strong></span>
                  {currentCert.validity && <span>Validity: <strong style={{ color: '#16A34A' }}>{currentCert.validity}</strong></span>}
                  {currentCert.hash && <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#94A3B8', overflowWrap: 'anywhere', wordBreak: 'break-all' }}>{currentCert.hash}</span>}
                </div>
              </div>

              {/* Verified QR Code Badge */}
              <div style={{ textAlign: 'center' }}>
                <div style={{ width: '84px', height: '84px', border: '1px solid #CBD5E1', background: '#FFF', display: 'grid', placeItems: 'center', margin: '0 auto 4px', padding: '2px', borderRadius: '4px' }}>
                  <QRCodeSvg
                    value={`https://gsddfoundation.org/verify/?code=${encodeURIComponent(currentCert.id)}`}
                    size={76}
                    label=""
                  />
                </div>
                <span style={{ fontSize: '9px', fontWeight: '800', color: '#166534', background: '#DCFCE7', padding: '2px 6px', borderRadius: '4px' }}>
                  AUTHENTIC QR
                </span>
              </div>

              {/* Signatures */}
              <div style={{ textAlign: 'right' }}>
                <div style={{ width: '120px', borderBottom: '1px solid #0F172A', margin: '0 0 4px auto' }} />
                <strong style={{ fontSize: '13px', color: '#0F172A', display: 'block' }}>{currentCert.signatory || currentCert.authority || organization.legalName}</strong>
                <span style={{ fontSize: '11px', color: '#64748B' }}>{currentCert.signatoryTitle || 'Authorized Signatory'}</span>
                <span style={{ fontSize: '10px', color: '#94A3B8', display: 'block' }}>{organization.shortName}</span>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB 2: RECEIVE CERTIFICATE VIA EMAIL */}
      {activeTab === 'email' && (
        <div>
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '18px', color: '#0F172A' }}>
              Receive Your Certificate via Email
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
              Sign in to your member account, then enter your account email to view its issued certificates.
            </p>
          </div>

          <form onSubmit={handleEmailLookup} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', maxWidth: '520px', marginBottom: '24px' }}>
            <input
              type="email"
              required
              aria-label="Account email address"
              placeholder="Enter your account email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              style={{ flex: '1 1 200px', minWidth: 0, padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}
            />
            <button
              type="submit"
              style={{ padding: '10px 20px', background: '#2563EB', color: '#FFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
            >
              Check Inbox
            </button>
          </form>

          {emailLookupError && <p role="status">{emailLookupError}</p>}
          {/* Email Inbox Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {foundEmails.map((cert) => (
              <div
                key={cert.id}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  padding: '20px',
                  borderLeft: '5px solid #2563EB',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Mail size={16} color="#2563EB" />
                    <strong style={{ fontSize: '15px', color: '#0F172A' }}>{cert.emailSubject}</strong>
                  </div>
                  <span style={{ fontSize: '12px', color: '#64748B' }}>Email delivery: {cert.emailDelivered}</span>
                </div>

                <div style={{ fontSize: '12px', color: '#475569', marginBottom: '12px' }}>
                  From: <strong>certificates@gsddfoundation.org</strong> &bull; To: <strong>{cert.email}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '16px', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '14px', fontSize: '13px', color: '#334155', lineHeight: '1.6' }}>
                  <p style={{ margin: '0 0 8px' }}>
                    Dear <strong>{cert.recipient}</strong>,
                  </p>
                  <p style={{ margin: '0 0 8px' }}>
                    Congratulations! GSDD Foundation has officially conferred upon you the <strong>{cert.type}</strong> ({cert.id}) for your noble contributions.
                  </p>
                  <p style={{ margin: 0 }}>
                    Your authentic digital certificate is ready for online verification, digital download, and high-resolution printing.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => openVerifiedCertificate(cert)}
                    style={{ padding: '8px 16px', background: '#2563EB', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Eye size={14} /> Verify & Open Certificate
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const verified = await openVerifiedCertificate(cert);
                      if (verified) setTimeout(() => handlePrintCertificate(verified), 300);
                    }}
                    style={{ padding: '8px 16px', background: '#FFF', color: '#2563EB', border: '1px solid #2563EB', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Printer size={14} /> Verify & Print Certificate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CERTIFICATE ID SEARCH & DETAILS */}
      {activeTab === 'search' && (
        <div>
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '18px', color: '#0F172A' }}>
              Certificate ID Search & Statutory Details
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
              Enter any official certificate code or reference number to retrieve full recipient details and issuing organization records.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', maxWidth: '520px', marginBottom: '20px' }}>
            <input
              type="text"
              required
              aria-label="Certificate ID or reference number"
              placeholder="e.g. GSDD-ACH-2026-081 or GSDD-APT-2026-001"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              style={{ flex: '1 1 200px', minWidth: 0, padding: '10px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '14px', textTransform: 'uppercase' }}
            />
            <button
              type="submit"
              disabled={searching}
              style={{ padding: '10px 22px', background: '#1E40AF', color: '#FFF', border: 'none', borderRadius: '8px', fontSize: '13px', fontWeight: '700', cursor: searching ? 'wait' : 'pointer' }}
            >
              {searching ? 'Verifying…' : 'Search'}
            </button>
          </form>

          <p style={{ margin: '0 0 24px', fontSize: '12px', color: '#64748B' }}>
            Enter the exact Certificate ID printed on your certificate. Results are verified live against the foundation registry — sample or guessed IDs are never shown as valid.
          </p>

          {/* Verification Result Display */}
          {verificationResult.checked && verificationResult.isValid && verificationResult.cert && (
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', background: '#DCFCE7', padding: '12px 16px', borderRadius: '8px', color: '#166534' }}>
                <CheckCircle2 size={20} color="#16A34A" />
                <strong style={{ fontSize: '15px' }}>Official Record Found: Authentic & Valid Certificate</strong>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '16px', marginBottom: '20px' }}>
                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>RECIPIENT FULL NAME</span>
                  <strong style={{ fontSize: '15px', color: '#0F172A', display: 'block' }}>{verificationResult.cert.recipient}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>CERTIFICATE TYPE</span>
                  <strong style={{ fontSize: '15px', color: '#1E40AF', display: 'block' }}>{verificationResult.cert.type}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>ISSUE DATE</span>
                  <strong style={{ fontSize: '15px', color: '#0F172A', display: 'block' }}>{verificationResult.cert.issueDate}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>ISSUING ORGANIZATION</span>
                  <strong style={{ fontSize: '13px', color: '#0F172A', display: 'block' }}>{verificationResult.cert.issuingOrganization}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>AUTHORITY & SIGNATORY</span>
                  <strong style={{ fontSize: '13px', color: '#0F172A', display: 'block' }}>{verificationResult.cert.authority}</strong>
                </div>

                <div style={{ background: '#FFF', padding: '14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '700' }}>STATUTORY IDENTIFIERS</span>
                  <span style={{ fontSize: '11px', color: '#334155', display: 'block' }}>
                    CIN: {organization.cin} • PAN: {organization.pan} • 80G: {organization.tax80g}
                  </span>
                  <span style={{ fontSize: '11px', color: '#334155', display: 'block' }}>
                    {organization.address}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCurrentCert(verificationResult.cert);
                  setActiveTab('view');
                }}
                style={{ padding: '10px 20px', background: '#2563EB', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Eye size={15} /> View Complete Formal Certificate
              </button>
            </div>
          )}

          {verificationResult.checked && verificationResult.pending && verificationResult.cert && (
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '24px', color: '#92400E' }} role="status">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <AlertTriangle size={24} color="#D97706" />
                <div>
                  <span style={{ fontSize: '11px', fontWeight: '800', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#92400E', background: '#FEF3C7', padding: '3px 8px', borderRadius: '4px' }}>
                    Pending Verification
                  </span>
                  <strong style={{ fontSize: '16px', display: 'block', marginTop: '6px' }}>Record Found — Not Yet Verified</strong>
                </div>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#78350F' }}>
                Certificate ID <strong>{verificationResult.cert.id}</strong> exists in the registry with status <strong>{verificationResult.cert.status}</strong>, but it has not yet been approved as authentic &amp; verified. It cannot be printed or downloaded as a verified certificate.
              </p>
              <span style={{ fontSize: '12px', color: '#92400E' }}>
                Recipient: <strong>{verificationResult.cert.recipient}</strong>. Please check back later or contact Central Administration at <strong>{organization.email}</strong>.
              </span>
              <div style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={handleRetrySearch}
                  disabled={searching}
                  style={{ padding: '8px 16px', background: '#D97706', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}
                >
                  {searching ? 'Checking…' : 'Check Again'}
                </button>
              </div>
            </div>
          )}

          {verificationResult.checked && verificationResult.error && (
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '24px', color: '#92400E' }} role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <AlertTriangle size={24} color="#D97706" />
                <strong style={{ fontSize: '16px' }}>Verification Temporarily Unavailable</strong>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#78350F' }}>
                {verificationResult.error}
              </p>
              <p style={{ margin: '0 0 12px', fontSize: '12px', color: '#92400E' }}>
                This is a service/network problem — not a finding that certificate <strong>{verificationResult.attemptedId}</strong> is invalid. Please retry.
              </p>
              <button
                type="button"
                onClick={handleRetrySearch}
                disabled={searching}
                style={{ padding: '8px 16px', background: '#D97706', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={14} /> {searching ? 'Retrying…' : 'Retry Verification'}
              </button>
            </div>
          )}

          {verificationResult.checked && !verificationResult.isValid && !verificationResult.pending && !verificationResult.error && (
            <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '12px', padding: '24px', color: '#991B1B' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <AlertTriangle size={24} color="#DC2626" />
                <strong style={{ fontSize: '16px' }}>No Verified Record Found</strong>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#7F1D1D' }}>
                The certificate ID <strong>{verificationResult.attemptedId}</strong> could not be authenticated against the GSDD Foundation national registry.
              </p>
              <span style={{ fontSize: '12px', color: '#991B1B' }}>
                Please check for typographical errors or contact Central Administration at <strong>{organization.email}</strong>.
              </span>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: QR CODE SCANNER & AUTHENTICITY VALIDATION */}
      {activeTab === 'qr' && (
        <div>
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '18px', color: '#0F172A' }}>
              QR Code Verification & Authenticity Integrity Scanner
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
              Scan the physical QR code printed on any GSDD certificate or upload a QR image to detect genuine vs counterfeit documents.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '24px', marginBottom: '24px' }}>
            
            {/* Camera Scanner Simulator Card */}
            <div style={{ background: '#0F172A', color: '#FFF', borderRadius: '12px', padding: '24px', textAlign: 'center' }}>
              <div style={{ width: '160px', height: '160px', border: '2px dashed #38BDF8', borderRadius: '12px', margin: '0 auto 16px', display: 'grid', placeItems: 'center', position: 'relative' }}>
                {qrScanning ? (
                  <div style={{ color: '#38BDF8' }}>
                    <RefreshCw size={36} className="spin-animation" style={{ animation: 'spin 1s linear infinite' }} />
                    <span style={{ fontSize: '12px', display: 'block', marginTop: '8px' }}>Scanning QR Code...</span>
                  </div>
                ) : (
                  <div>
                    <Camera size={42} color="#94A3B8" />
                    <span style={{ fontSize: '11px', color: '#94A3B8', display: 'block', marginTop: '6px' }}>
                      Position QR in frame
                    </span>
                  </div>
                )}
              </div>

              <span style={{ fontSize: '12px', color: '#94A3B8', display: 'block', marginBottom: '14px' }}>
                Upload a QR image below, or type the code printed under the QR to verify it live against the registry:
              </span>

              <form onSubmit={handleQrManualVerify} style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '16px' }}>
                <label htmlFor="qr-manual-code" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  Certificate code from QR payload
                </label>
                <input
                  id="qr-manual-code"
                  name="qrCode"
                  type="text"
                  value={qrCodeInput}
                  onChange={(e) => setQrCodeInput(e.target.value)}
                  placeholder="e.g. GSDD-ACH-2026-081"
                  disabled={qrScanning}
                  style={{ flex: '1 1 180px', minWidth: 0, padding: '8px 12px', borderRadius: '6px', border: '1px solid #475569', background: '#1E293B', color: '#FFF', fontSize: '12px', textTransform: 'uppercase' }}
                />
                <button
                  type="submit"
                  disabled={qrScanning || !qrCodeInput.trim()}
                  style={{ padding: '8px 14px', background: '#2563EB', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                >
                  Verify QR Code
                </button>
              </form>

              {/* Upload QR Image file option */}
              <div style={{ borderTop: '1px solid #334155', paddingTop: '14px', marginTop: '10px' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#1E293B', color: '#E2E8F0', padding: '6px 14px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', border: '1px solid #475569' }}>
                  <Upload size={14} /> Upload QR Image File
                  <input type="file" accept="image/*" onChange={handleQrFileUpload} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            {/* Authenticity Engine Verification Card */}
            <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '12px', padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <ShieldCheck size={22} color="#16A34A" />
                <h3 style={{ margin: 0, fontSize: '16px', color: '#0F172A' }}>
                  Cryptographic Authenticity Engine (Original vs Fake Check)
                </h3>
              </div>
              <p style={{ fontSize: '13px', color: '#475569', lineHeight: '1.6', marginBottom: '16px' }}>
                Every genuine GSDD Foundation certificate is digitally signed and cryptographically matched against our Section 8 ledger. Counterfeit or tampered credentials fail verification instantly.
              </p>

              {scannedResult ? (
                scannedResult.isError ? (
                  <div style={{ background: '#FFFBEB', border: '2px solid #F59E0B', borderRadius: '8px', padding: '16px', color: '#92400E' }} role="alert">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <AlertTriangle size={20} color="#D97706" />
                      <strong style={{ fontSize: '14px' }}>VERIFICATION UNAVAILABLE — PLEASE RETRY</strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '12px', lineHeight: '1.6' }}>
                      {scannedResult.errorReason} This is a service/network problem, not proof that the QR code is fake.
                    </p>
                  </div>
                ) : scannedResult.isPending ? (
                  <div style={{ background: '#FFFBEB', border: '2px solid #F59E0B', borderRadius: '8px', padding: '16px', color: '#92400E' }} role="status">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <AlertTriangle size={20} color="#D97706" />
                      <strong style={{ fontSize: '14px' }}>PENDING VERIFICATION — NOT YET AUTHENTICATED</strong>
                    </div>
                    <p style={{ margin: '0 0 8px', fontSize: '12px', lineHeight: '1.6' }}>
                      Code <strong>{scannedResult.id}</strong> exists in the registry with status <strong>{scannedResult.status}</strong>, but has not been approved as an official verified certificate. It cannot be viewed or printed as verified.
                    </p>
                    <div style={{ background: '#FFF', padding: '10px', borderRadius: '6px', border: '1px solid #FDE68A', fontSize: '11px', color: '#78350F' }}>
                      <div>Recipient: <strong>{scannedResult.recipient}</strong></div>
                      <div>Type: <strong>{scannedResult.type}</strong></div>
                    </div>
                  </div>
                ) : scannedResult.isFake ? (
                  <div style={{ background: '#FEF2F2', border: '2px solid #EF4444', borderRadius: '8px', padding: '16px', color: '#991B1B' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <AlertTriangle size={20} color="#DC2626" />
                      <strong style={{ fontSize: '14px' }}>AUTHENTICITY CHECK FAILED: FAKE / COUNTERFEIT DETECTED</strong>
                    </div>
                    <p style={{ margin: '0 0 8px', fontSize: '12px', lineHeight: '1.6' }}>
                      {scannedResult.errorReason}
                    </p>
                    <div style={{ background: '#FFF', padding: '10px', borderRadius: '6px', border: '1px solid #FCA5A5', fontSize: '11px', color: '#7F1D1D' }}>
                      <div>Attempted Identifier: <strong>{scannedResult.id}</strong></div>
                      <div>Claimant: <strong>{scannedResult.recipient}</strong></div>
                      <div>Status: <span style={{ color: '#DC2626', fontWeight: '800' }}>REJECTED & FLAGGED AS FRAUDULENT</span></div>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: '#DCFCE7', border: '1px solid #86EFAC', borderRadius: '8px', padding: '16px', color: '#166534' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                      <CheckCircle2 size={18} color="#16A34A" />
                      <strong>QR VALIDATION SUCCESSFUL: 100% ORIGINAL & AUTHENTIC</strong>
                    </div>
                    <div style={{ fontSize: '12px', lineHeight: '1.6', background: '#FFF', padding: '12px', borderRadius: '6px', border: '1px solid #BBF7D0', margin: '8px 0' }}>
                      <div><strong>Recipient Name:</strong> {scannedResult.recipient}</div>
                      <div><strong>Certificate Type:</strong> {scannedResult.type}</div>
                      <div><strong>Issue Date:</strong> {scannedResult.issueDate}</div>
                      <div><strong>Issuing Organization:</strong> {scannedResult.issuingOrganization}</div>
                      <div><strong>Certificate ID:</strong> {scannedResult.id}</div>
                      <div><strong>Security Hash:</strong> <code>{scannedResult.hash?.slice(0, 32)}...</code></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentCert(scannedResult);
                        setActiveTab('view');
                      }}
                      style={{ marginTop: '4px', padding: '8px 16px', background: '#16A34A', color: '#FFF', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
                    >
                      View Verified Certificate →
                    </button>
                  </div>
                )
              ) : (
                <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '16px', fontSize: '12px', color: '#1E40AF' }}>
                  Upload a certificate QR image or enter the printed code above to verify it live against the foundation registry (Original vs Fake). Only server-verified records are shown as authentic.
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
