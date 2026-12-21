'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Download, FileSpreadsheet, FileText, FileType, X } from 'lucide-react';
import {
  REPORT_DATE_PRESETS,
  exportToCsv,
  exportToExcel,
  exportToPrintablePdf,
  filterRowsByDateRange,
} from '../lib/report-export';

const FORMATS = [
  {
    value: 'pdf',
    label: 'PDF Report',
    hint: 'Print / Save as PDF',
    Icon: FileText,
    accentBg: '#fef2f2',
    accentColor: '#b91c1c',
    accentBorder: '#fecaca',
  },
  {
    value: 'excel',
    label: 'Excel (.xls)',
    hint: 'Spreadsheet workbook',
    Icon: FileSpreadsheet,
    accentBg: '#ecfdf5',
    accentColor: '#047857',
    accentBorder: '#a7f3d0',
  },
  {
    value: 'csv',
    label: 'CSV Data',
    hint: 'Plain data (.csv)',
    Icon: FileType,
    accentBg: '#f0f9ff',
    accentColor: '#0369a1',
    accentBorder: '#bae6fd',
  },
];

/**
 * Reusable report export modal (Video 6 Export UI): Quick Date Range
 * pills, optional From/To custom inputs, Status filter pills, and
 * PDF / Excel / CSV format cards with a Download Report action.
 *
 * Round 2A: this project ships no Tailwind, so the previous utility
 * classes were no-ops and the dialog rendered inline below its table.
 * It now renders through a portal as a true fixed centered overlay
 * (z-index 1200) with explicit inline styles, a 36px header close
 * button, always-visible custom From/To row, and light / .adm-dark
 * palettes (dark is detected from the admin shell when opened).
 *
 * Props:
 *  open, onClose,
 *  title, subtitle,
 *  columns: [{ key, label }] passed through to the exporters,
 *  rows: full (unfiltered) record list,
 *  dateField: row field used for date-range filtering (default 'createdAt'),
 *  statusField: row field matched by status pills (default 'status'),
 *  statuses: optional ['Active', 'Pending', ...] pill values,
 *  summaryCards: optional [{ label, value }] KPI cards for the PDF,
 *  filenameBase: optional download filename stem,
 *  onExport: optional callback(format, filteredRows).
 */
export default function ReportExportModal({
  open,
  onClose,
  title = 'Report',
  subtitle = '',
  columns = [],
  rows = [],
  dateField = 'createdAt',
  statusField = 'status',
  statuses = [],
  summaryCards = [],
  filenameBase = '',
  onExport,
}) {
  const [preset, setPreset] = useState('all_time');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('all');
  const [format, setFormat] = useState('pdf');
  const [isDark, setIsDark] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setIsDark(
      Boolean(
        document.querySelector(
          '.admin-root.adm-dark, .admin-root[data-admin-theme="dark"], .admin-root[data-theme="dark"], .adm-dark'
        )
      )
    );
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = dialogRef.current?.querySelector('button:not([disabled]), input:not([disabled])');
    first?.focus?.();
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const filteredRows = useMemo(() => {
    let next = filterRowsByDateRange(rows, { dateField, preset, fromDate, toDate });
    if (status !== 'all') {
      const wanted = String(status).toLowerCase();
      next = next.filter((row) => String(row?.[statusField] ?? '').toLowerCase() === wanted);
    }
    return next;
  }, [rows, dateField, preset, fromDate, toDate, status, statusField]);

  if (!open) return null;

  const cardsWithCount = Array.isArray(summaryCards) && summaryCards.some((c) => /record/i.test(String(c?.label || '')))
    ? summaryCards
    : [...(Array.isArray(summaryCards) ? summaryCards : []), { label: 'Records Exported', value: String(filteredRows.length) }];

  function handleDownload() {
    const stem = (filenameBase || title || 'report').trim().replace(/\s+/g, '-');
    const filename = `${stem}-${preset}`;
    if (format === 'pdf') {
      exportToPrintablePdf(title, subtitle, columns, filteredRows, cardsWithCount);
    } else if (format === 'excel') {
      exportToExcel(filename, title, columns, filteredRows);
    } else {
      exportToCsv(filename, columns, filteredRows);
    }
    onExport?.(format, filteredRows);
    onClose?.();
  }

  // Editing a custom date flips the range to Custom Range automatically.
  function handleFromDate(value) {
    setFromDate(value);
    setPreset('custom');
  }

  function handleToDate(value) {
    setToDate(value);
    setPreset('custom');
  }

  const surface = isDark ? '#111b2e' : '#ffffff';
  const surfaceAlt = isDark ? '#162238' : '#f8fafc';
  const inputBg = isDark ? '#17233b' : '#ffffff';
  const border = isDark ? '#24324d' : '#e2e8f0';
  const chipBorder = isDark ? '#2d3e5e' : '#cbd5e1';
  const text = isDark ? '#f1f5f9' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#475569';
  const chipText = isDark ? '#cbd5e1' : '#334155';

  const pillStyle = (active) => ({
    height: 32,
    padding: '0 12px',
    borderRadius: 999,
    border: `1px solid ${active ? '#047857' : chipBorder}`,
    background: active ? '#047857' : inputBg,
    color: active ? '#ffffff' : chipText,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const sectionTitleStyle = {
    margin: '0 0 10px',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: muted,
  };

  const isCustomRange = preset === 'custom';
  const dateInputStyle = {
    marginTop: 6,
    width: '100%',
    boxSizing: 'border-box',
    height: 38,
    padding: '0 10px',
    fontSize: 13,
    color: text,
    background: isCustomRange ? inputBg : (isDark ? '#17233b' : '#f8fafc'),
    border: `1px solid ${chipBorder}`,
    borderRadius: 8,
    colorScheme: isDark ? 'dark' : 'light',
    opacity: isCustomRange ? 1 : 0.65,
  };

  const overlay = (
    <div
      className="report-export-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(2px)',
        WebkitBackdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Export ${title}`}
        className={`report-export-dialog${isDark ? ' adm-dark' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          maxWidth: 560,
          maxHeight: 'calc(100vh - 40px)',
          overflowY: 'auto',
          background: surface,
          color: text,
          border: `1px solid ${border}`,
          borderRadius: 16,
          boxShadow: '0 24px 64px rgba(15,23,42,0.28)',
          fontFamily: 'var(--font-display), Inter, system-ui, sans-serif',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            padding: '18px 20px',
            borderBottom: `1px solid ${border}`,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, lineHeight: 1.3, color: text }}>
              Export {title}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.5, color: muted }}>
              {subtitle || 'Choose a date range, status, and format to download this report.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 36,
              height: 36,
              flex: '0 0 36px',
              padding: 0,
              borderRadius: 10,
              border: `1px solid ${border}`,
              background: surfaceAlt,
              color: muted,
              cursor: 'pointer',
            }}
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            padding: 20,
          }}
        >
          <section>
            <h3 style={sectionTitleStyle}>
              <CalendarDays size={14} aria-hidden="true" /> Quick Date Range
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {REPORT_DATE_PRESETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPreset(item.value)}
                  aria-pressed={preset === item.value}
                  style={pillStyle(preset === item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div
              style={{
                marginTop: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 12,
              }}
            >
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: muted }}>
                From Date
                <input
                  type="date"
                  value={fromDate}
                  disabled={!isCustomRange}
                  onChange={(event) => handleFromDate(event.target.value)}
                  style={dateInputStyle}
                />
              </label>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: muted }}>
                To Date
                <input
                  type="date"
                  value={toDate}
                  disabled={!isCustomRange}
                  onChange={(event) => handleToDate(event.target.value)}
                  style={dateInputStyle}
                />
              </label>
              {!isCustomRange && (
                <p style={{ margin: 0, gridColumn: '1 / -1', fontSize: 12, lineHeight: 1.5, color: muted }}>
                  Auto-set by preset (click Custom Range to edit)
                </p>
              )}
            </div>
          </section>

          {Array.isArray(statuses) && statuses.length > 0 && (
            <section>
              <h3 style={sectionTitleStyle}>Status</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" onClick={() => setStatus('all')} aria-pressed={status === 'all'} style={pillStyle(status === 'all')}>
                  All Statuses
                </button>
                {statuses.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setStatus(item)}
                    aria-pressed={status === item}
                    style={pillStyle(status === item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h3 style={sectionTitleStyle}>Format</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
              {FORMATS.map(({ value, label, hint, Icon, accentBg, accentColor, accentBorder }) => {
                const selected = format === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFormat(value)}
                    aria-pressed={selected}
                    style={{
                      padding: 14,
                      textAlign: 'left',
                      borderRadius: 12,
                      border: `1px solid ${selected ? '#047857' : chipBorder}`,
                      background: selected ? (isDark ? '#0c2b21' : '#f0fdf4') : surface,
                      boxShadow: selected ? '0 0 0 3px rgba(4,120,87,0.18)' : 'none',
                      cursor: 'pointer',
                      boxSizing: 'border-box',
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        padding: 7,
                        borderRadius: 9,
                        border: `1px solid ${accentBorder}`,
                        background: accentBg,
                        color: accentColor,
                      }}
                    >
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span style={{ marginTop: 8, display: 'block', fontSize: 13.5, fontWeight: 700, lineHeight: 1.3, color: text }}>
                      {label}
                    </span>
                    <span style={{ display: 'block', marginTop: 2, fontSize: 11, lineHeight: 1.4, color: muted }}>
                      {hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div
          style={{
            position: 'sticky',
            bottom: 0,
            zIndex: 1,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 20px',
            background: surfaceAlt,
            borderTop: `1px solid ${border}`,
          }}
        >
          <p style={{ margin: 0, fontSize: 12, color: muted }}>
            <strong style={{ color: text }}>{filteredRows.length}</strong> of{' '}
            {(Array.isArray(rows) ? rows.length : 0)} records match the selected filters.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                height: 38,
                padding: '0 16px',
                borderRadius: 8,
                border: `1px solid ${chipBorder}`,
                background: surface,
                color: text,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDownload}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                height: 38,
                padding: '0 16px',
                borderRadius: 8,
                border: '1px solid #047857',
                background: '#047857',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={15} aria-hidden="true" /> Download Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay;
}
