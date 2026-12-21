'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  BadgeCheck,
  ExternalLink,
  Loader2,
  Printer,
  ScrollText,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import QRCodeSvg from '../components/QRCodeSvg';
import { organization } from '../data/site-data';

const CERTIFICATE_TABS = [
  'All',
  'Legal Certificate',
  'Tax Status',
  '12A / 80G',
  'Achievement Certificate',
];

function formatDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return raw;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function verifyUrl(doc) {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://gsddfoundation.org';
  const code = encodeURIComponent(doc?.referenceNumber || doc?.id || '');
  return `${base}/verify/?code=${code}`;
}

export default function CertificatesVaultClient({ initialCategory = 'All', initialItems = null }) {
  const hasInitial = Array.isArray(initialItems);
  const [documents, setDocuments] = useState(hasInitial ? initialItems : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(
    CERTIFICATE_TABS.includes(initialCategory) ? initialCategory : 'All'
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (hasInitial) return undefined;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/documents/?type=certificate', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !data.ok) {
          setError(data?.error || 'Could not load certificates. Please try again shortly.');
          setDocuments([]);
          return;
        }
        setDocuments(Array.isArray(data.documents) ? data.documents : []);
      } catch (err) {
        if (!cancelled && !controller.signal.aborted) {
          setError('Network error while loading certificates. Please try again shortly.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hasInitial]);

  useEffect(() => {
    if (!selected) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setSelected(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab !== 'All' && doc.category !== tab) return false;
      if (q) {
        const hay = `${doc.title} ${doc.category} ${doc.referenceNumber} ${doc.issuedBy} ${doc.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, tab, query]);

  return (
    <div>
      <div className="team-filter-tabs" role="tablist" aria-label="Certificate categories">
        {CERTIFICATE_TABS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={`team-tab-btn ${tab === item ? 'active' : ''}`}
            onClick={() => setTab(item)}
          >
            {item}
            {item !== 'All' && (
              <> ({documents.filter((d) => d.category === item).length})</>
            )}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 22 }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--gsdd-navy-dark)' }}>
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search certificates</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search certificate, reference number, issuing authority…"
            style={{ minWidth: 'min(340px, 78vw)', padding: '9px 12px', borderRadius: 6, border: '1px solid #CCD3DD', fontSize: 13 }}
          />
        </label>
        <span style={{ fontSize: 12, color: 'var(--gsdd-text-muted)' }}>
          {filtered.length} certificate{filtered.length === 1 ? '' : 's'} shown
        </span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
        <Link className="button button-outline" style={{ minHeight: 40, paddingInline: 14 }} href="/visitor-certificate">
          <Award size={15} aria-hidden="true" /> Request a Visitor Certificate
        </Link>
        <Link className="button button-outline" style={{ minHeight: 40, paddingInline: 14 }} href="/verify">
          <ShieldCheck size={15} aria-hidden="true" /> Verify a Certificate or Code
        </Link>
        <Link className="button button-outline" style={{ minHeight: 40, paddingInline: 14 }} href="/transparency">
          <ScrollText size={15} aria-hidden="true" /> Statutory Directory
        </Link>
      </div>

      {loading ? (
        <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gsdd-text-muted)', fontSize: 13 }}>
          <Loader2 size={16} className="spin-animation" aria-hidden="true" /> Loading certificates…
        </p>
      ) : error ? (
        <div className="empty-state" role="alert">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Certificates vault</p>
          <h2>Certificates could not be loaded.</h2>
          <p className="empty-state-description">{error}</p>
          <button type="button" className="button button-blue" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Certificates vault</p>
          <h2>No certificates match these filters.</h2>
          <p className="empty-state-description">
            Try a different category or search term — or verify a specific code directly on the verification portal.
          </p>
          <Link className="text-link" href="/verify">
            Open verification portal <ShieldCheck size={15} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))', gap: 18 }}>
          {filtered.map((doc) => (
            <article key={doc.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderTop: '3px solid var(--gsdd-blue-primary)', borderRadius: 12, overflow: 'hidden', height: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="team-badge" style={{ alignSelf: 'flex-start' }}>
                <BadgeCheck size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 4 }} />
                {doc.category}
              </span>
              <h3 style={{ margin: 0, fontSize: 19, color: 'var(--gsdd-navy-dark)', lineHeight: 1.35 }}>{doc.title}</h3>
              <dl style={{ margin: 0, fontSize: 12, color: 'var(--gsdd-text-muted)', display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Reference No.</dt><dd style={{ margin: 0, fontWeight: 700, color: 'var(--gsdd-navy-dark)', textAlign: 'right', wordBreak: 'break-all' }}>{doc.referenceNumber || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Issued by</dt><dd style={{ margin: 0, fontWeight: 600, color: 'var(--gsdd-navy-dark)', textAlign: 'right' }}>{doc.issuedBy || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Issue date</dt><dd style={{ margin: 0 }}>{formatDate(doc.issueDate)}</dd>
                </div>
              </dl>
              {doc.summary && (
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.65, color: 'var(--gsdd-text-muted)' }}>{doc.summary}</p>
              )}
              {Array.isArray(doc.highlights) && doc.highlights.length > 0 && (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6, color: 'var(--gsdd-text-body)' }}>
                  {doc.highlights.slice(0, 3).map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                <button type="button" className="button button-blue" style={{ minHeight: 40, paddingInline: 14 }} onClick={() => setSelected(doc)}>
                  <Printer size={15} aria-hidden="true" /> View / Print Certificate Summary
                </button>
                {doc.documentUrl && (
                  <a
                    className="button button-outline"
                    style={{ minHeight: 40, paddingInline: 14 }}
                    href={doc.documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={15} aria-hidden="true" /> Open Certificate
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Certificate summary for ${selected.title}`}
          style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(9,21,47,0.62)', display: 'grid', placeItems: 'center', padding: 16, overflowY: 'auto' }}
          onClick={(event) => { if (event.target === event.currentTarget) setSelected(null); }}
        >
          <div style={{ width: '100%', maxWidth: 780, margin: 'auto' }}>
            <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 10 }}>
              <button type="button" className="button button-blue" style={{ minHeight: 40 }} onClick={() => window.print()}>
                <Printer size={15} aria-hidden="true" /> Print / Save PDF
              </button>
              <button type="button" className="button button-outline" style={{ minHeight: 40, background: '#fff' }} onClick={() => setSelected(null)}>
                <X size={15} aria-hidden="true" /> Close
              </button>
            </div>
            <div className="printable-certificate-frame printable-frame">
              <div className="cert-border-outer">
                <div className="cert-border-inner">
                  <div className="cert-header">
                    <span className="cert-logo-mark">{organization.shortName}</span>
                    <h2 className="cert-org-title">{organization.legalName}</h2>
                    <p className="cert-org-sub">Official Certificate Summary Sheet</p>
                    <p className="cert-reg-details">
                      CIN: {organization.cin} · Darpan ID: {organization.darpan} · {organization.address}
                    </p>
                  </div>
                  <span className="cert-ribbon-badge">{String(selected.category || 'Certificate').toUpperCase()}</span>
                  <p className="cert-certifies">This summary sheet certifies the following credential on record</p>
                  <h3 className="cert-recipient-name" style={{ fontSize: 'clamp(20px, 3.4vw, 30px)' }}>{selected.title}</h3>
                  <p className="cert-recipient-org">
                    Reference No. <strong>{selected.referenceNumber || '—'}</strong>
                    {selected.issuedBy ? <> · Issued by {selected.issuedBy}</> : null}
                    {selected.fiscalYear ? <> · FY {selected.fiscalYear}</> : null}
                  </p>
                  {selected.summary && <p className="cert-body-text">{selected.summary}</p>}
                  {Array.isArray(selected.highlights) && selected.highlights.length > 0 && (
                    <ul style={{ maxWidth: 640, margin: '0 auto 8px', paddingLeft: 20, textAlign: 'left', fontSize: 13, lineHeight: 1.7, color: '#334155' }}>
                      {selected.highlights.map((point) => <li key={point}>{point}</li>)}
                    </ul>
                  )}
                  <div className="cert-footer">
                    <div className="cert-sig-block">
                      <span className="sig-line">{organization.shortName}</span>
                      <span className="sig-title">Issuing Authority</span>
                      <span className="sig-org">{selected.issuedBy || organization.legalName}</span>
                      <span className="sig-org">Date of issue: {formatDate(selected.issueDate)}</span>
                    </div>
                    <div className="cert-qr-block">
                      <div className="cert-qr-box">
                        <QRCodeSvg value={verifyUrl(selected)} size={112} label="Scan to verify" />
                      </div>
                      <span className="qr-code-text">{selected.referenceNumber || selected.id}</span>
                    </div>
                  </div>
                  <div className="cert-bottom-id">
                    <span>Verify at gsddfoundation.org/verify</span>
                    <span>{organization.tagline}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
