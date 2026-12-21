'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  FileText,
  Landmark,
  Loader2,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import DirectoryFilters from '../components/DirectoryFilters';
import QRCodeSvg from '../components/QRCodeSvg';
import { organization } from '../data/site-data';

const AUDIT_TABS = [
  'All',
  'Annual Report',
  'Financial Report',
  'Approvals Notice',
  'Government Letter',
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

export default function AuditReportClient({ initialCategory = 'All', initialItems = null }) {
  const hasInitial = Array.isArray(initialItems);
  const [documents, setDocuments] = useState(hasInitial ? initialItems : []);
  const [loading, setLoading] = useState(!hasInitial);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(
    AUDIT_TABS.includes(initialCategory) ? initialCategory : 'All'
  );
  const [year, setYear] = useState('all');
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
        const res = await fetch('/api/documents/?type=audit', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || !data.ok) {
          setError(data?.error || 'Could not load audit reports. Please try again shortly.');
          setDocuments([]);
          return;
        }
        setDocuments(Array.isArray(data.documents) ? data.documents : []);
      } catch (err) {
        if (!cancelled && !controller.signal.aborted) {
          setError('Network error while loading audit reports. Please try again shortly.');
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

  const years = useMemo(() => {
    const set = new Set();
    documents.forEach((doc) => {
      const y = String(doc?.fiscalYear || '').trim();
      if (y) set.add(y);
    });
    return [...set].sort().reverse();
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab !== 'All' && doc.category !== tab) return false;
      if (year !== 'all' && String(doc.fiscalYear || '') !== year) return false;
      if (q) {
        const hay = `${doc.title} ${doc.category} ${doc.referenceNumber} ${doc.issuedBy} ${doc.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, tab, year, query]);

  return (
    <div style={{ paddingBottom: 64 }}>
      <DirectoryFilters
        chips={AUDIT_TABS.map((item) => ({
          key: item,
          label: item,
          count: item === 'All' ? documents.length : documents.filter((d) => d.category === item).length,
        }))}
        activeKey={tab}
        onSelect={setTab}
        chipsLabel="Audit report categories"
        search={{
          label: 'Search audit reports',
          placeholder: 'Search reports, year, or ref no...',
          value: query,
          onChange: (event) => setQuery(event.target.value),
        }}
        selects={[
          {
            id: 'audit-fiscal-year',
            label: 'Fiscal Year',
            value: year,
            onChange: (event) => setYear(event.target.value),
            options: [
              { value: 'all', label: 'All years' },
              ...years.map((y) => ({ value: y, label: y })),
            ],
          },
        ]}
        resultText={`${filtered.length} document${filtered.length === 1 ? '' : 's'} shown`}
        hasActiveFilters={tab !== 'All' || year !== 'all' || Boolean(query.trim())}
        onClear={() => { setTab('All'); setYear('all'); setQuery(''); }}
      />

      {loading ? (
        <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gsdd-text-muted)', fontSize: 13 }}>
          <Loader2 size={16} className="spin-animation" aria-hidden="true" /> Loading audit reports…
        </p>
      ) : error ? (
        <div className="empty-state" role="alert">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Audit reports</p>
          <h2>Reports could not be loaded.</h2>
          <p className="empty-state-description">{error}</p>
          <button type="button" className="button button-blue" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-rule" aria-hidden="true" />
          <p className="eyebrow"><span /> Audit reports</p>
          <h2>No documents match these filters.</h2>
          <p className="empty-state-description">
            Try a different category, fiscal year, or search term — or contact the foundation office for official copies.
          </p>
        </div>
      ) : (
        <div className="audit-report-grid" style={{ display: 'grid', gap: 18 }}>
          {filtered.map((doc) => (
            <article key={doc.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderTop: '3px solid #0f2957', borderRadius: 12, overflow: 'hidden', height: '100%', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="team-badge" style={{ alignSelf: 'flex-start' }}>
                <FileText size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 4 }} />
                {doc.category}
              </span>
              <h3 style={{ margin: 0, fontSize: 19, color: 'var(--gsdd-navy-dark)', lineHeight: 1.35 }}>{doc.title}</h3>
              <dl style={{ margin: 0, fontSize: 12.5, color: '#334155', display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Reference No.</dt><dd style={{ margin: 0, fontWeight: 700, color: 'var(--gsdd-navy-dark)', textAlign: 'right' }}>{doc.referenceNumber || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Issued by</dt><dd style={{ margin: 0, fontWeight: 600, color: 'var(--gsdd-navy-dark)', textAlign: 'right' }}>{doc.issuedBy || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <dt>Fiscal year</dt><dd style={{ margin: 0 }}>{doc.fiscalYear || '—'}</dd>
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
                  <Printer size={15} aria-hidden="true" /> View / Print Official Summary
                </button>
                {doc.documentUrl && (
                  <a
                    className="button button-outline"
                    style={{ minHeight: 40, paddingInline: 14 }}
                    href={doc.documentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={15} aria-hidden="true" /> Open Document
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
          aria-label={`Official summary for ${selected.title}`}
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
            <div className="printable-frame" style={{ background: '#fff', border: '2px solid var(--gsdd-navy-dark)', padding: 'clamp(22px, 4vw, 40px)' }}>
              <header style={{ textAlign: 'center', borderBottom: '2px solid var(--gsdd-gold-accent)', paddingBottom: 16, marginBottom: 20 }}>
                <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 800, letterSpacing: '0.14em', color: '#84641D' }}>{organization.shortName}</p>
                <h2 style={{ margin: '0 0 4px', fontSize: 'clamp(19px, 3vw, 26px)', color: 'var(--gsdd-navy-dark)' }}>{organization.legalName}</h2>
                <p style={{ margin: 0, fontSize: 11.5, color: 'var(--gsdd-text-muted)' }}>{organization.address}</p>
                <p style={{ margin: '4px 0 0', fontSize: 11.5, color: 'var(--gsdd-text-muted)' }}>
                  CIN: {organization.cin} · PAN: {organization.pan} · Darpan ID: {organization.darpan}
                </p>
              </header>
              <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#84641D' }}>
                {selected.category} — Official Summary
              </p>
              <h3 style={{ margin: '0 0 14px', fontSize: 22, color: 'var(--gsdd-navy-dark)' }}>{selected.title}</h3>
              <dl style={{ display: 'grid', gap: 8, fontSize: 13, margin: '0 0 18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, borderBottom: '1px dashed #E2E8F0', paddingBottom: 6 }}>
                  <dt style={{ color: 'var(--gsdd-text-muted)', fontWeight: 600 }}>Reference number</dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>{selected.referenceNumber || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, borderBottom: '1px dashed #E2E8F0', paddingBottom: 6 }}>
                  <dt style={{ color: 'var(--gsdd-text-muted)', fontWeight: 600 }}>Issued by</dt>
                  <dd style={{ margin: 0, fontWeight: 600, textAlign: 'right' }}>{selected.issuedBy || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, borderBottom: '1px dashed #E2E8F0', paddingBottom: 6 }}>
                  <dt style={{ color: 'var(--gsdd-text-muted)', fontWeight: 600 }}>Fiscal year</dt>
                  <dd style={{ margin: 0 }}>{selected.fiscalYear || '—'}</dd>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, borderBottom: '1px dashed #E2E8F0', paddingBottom: 6 }}>
                  <dt style={{ color: 'var(--gsdd-text-muted)', fontWeight: 600 }}>Date of issue</dt>
                  <dd style={{ margin: 0 }}>{formatDate(selected.issueDate)}</dd>
                </div>
              </dl>
              {selected.summary && (
                <p style={{ fontSize: 13.5, lineHeight: 1.75, color: 'var(--gsdd-text-body)' }}>{selected.summary}</p>
              )}
              {Array.isArray(selected.highlights) && selected.highlights.length > 0 && (
                <>
                  <h4 style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gsdd-navy-dark)', margin: '18px 0 8px' }}>Highlights</h4>
                  <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13, lineHeight: 1.7 }}>
                    {selected.highlights.map((point) => <li key={point}>{point}</li>)}
                  </ul>
                </>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start', justifyContent: 'space-between', marginTop: 26, borderTop: '1px solid #E2E8F0', paddingTop: 18 }}>
                <div style={{ fontSize: 12, color: 'var(--gsdd-text-muted)', maxWidth: 380 }}>
                  <p style={{ display: 'flex', gap: 8, margin: '0 0 8px' }}>
                    <ShieldCheck size={16} aria-hidden="true" style={{ flexShrink: 0, color: '#15803D' }} />
                    <span>Verify this document against the foundation registry by scanning the QR code or visiting the verification portal with reference <strong>{selected.referenceNumber || selected.id}</strong>.</span>
                  </p>
                  <p style={{ display: 'flex', gap: 8, margin: 0 }}>
                    <Landmark size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                    <span>{organization.tagline}</span>
                  </p>
                  {selected.documentUrl && (
                    <p style={{ margin: '10px 0 0' }}>
                      <a href={selected.documentUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gsdd-blue-primary)', fontWeight: 700 }}>
                        Open the full document
                      </a>
                    </p>
                  )}
                </div>
                <QRCodeSvg value={verifyUrl(selected)} size={128} label="Scan to verify" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
