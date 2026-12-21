// Zero-dependency report export module (browser & server safe).
// CSV delegates to the project's formula-injection-safe serializer in
// app/lib/csv-safe.js. Excel export generates real Excel 2003+
// SpreadsheetML (.xls) XML — no npm packages — that opens directly in
// Excel / LibreOffice / Google Sheets. "PDF" export opens a clean,
// branded printable HTML document and triggers the browser print dialog
// (Save as PDF), also with zero dependencies.

import { toCsv } from './csv-safe.js';

export const REPORT_DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'this_week', label: 'This Week' },
  { value: 'last_2_weeks', label: 'Last 2 Weeks' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_3_months', label: 'Last 3 Months' },
  { value: 'this_year', label: 'This Year' },
  { value: 'all_time', label: 'All Time' },
  { value: 'custom', label: 'Custom Range' },
];

const FORMULA_PREFIX = /^[=+\-@\t\r|]/;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Inclusive [start, end] Date bounds for a preset; null = unbounded. */
export function getDateRangeForPreset(preset = 'all_time', { fromDate = '', toDate = '' } = {}) {
  const now = new Date();
  switch (String(preset || 'all_time')) {
    case 'today':
      return { start: startOfDay(now), end: endOfDay(now) };
    case 'yesterday': {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return { start: startOfDay(y), end: endOfDay(y) };
    }
    case 'this_week': {
      const start = startOfDay(now);
      const day = start.getDay(); // 0 Sun .. 6 Sat
      const diffToMonday = day === 0 ? -6 : 1 - day;
      start.setDate(start.getDate() + diffToMonday);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return { start, end: endOfDay(end) };
    }
    case 'last_2_weeks': {
      const start = startOfDay(now);
      start.setDate(start.getDate() - 13);
      return { start, end: endOfDay(now) };
    }
    case 'this_month':
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1),
        end: endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      };
    case 'last_3_months': {
      const start = startOfDay(now);
      start.setMonth(start.getMonth() - 3);
      return { start, end: endOfDay(now) };
    }
    case 'this_year':
      return {
        start: new Date(now.getFullYear(), 0, 1),
        end: endOfDay(new Date(now.getFullYear(), 11, 31)),
      };
    case 'custom': {
      const start = fromDate && !Number.isNaN(new Date(fromDate).getTime()) ? startOfDay(new Date(fromDate)) : null;
      const end = toDate && !Number.isNaN(new Date(toDate).getTime()) ? endOfDay(new Date(toDate)) : null;
      if (!start && !end) return null;
      return { start, end };
    }
    case 'all_time':
    default:
      return null;
  }
}

/**
 * Filter rows by preset date range. `dateField` defaults to `createdAt`.
 * Rows with missing/unparseable dates are excluded for bounded presets
 * and kept for `all_time`. Returns a new array.
 */
export function filterRowsByDateRange(rows, { dateField = 'createdAt', preset = 'all_time', fromDate = '', toDate = '' } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const range = getDateRangeForPreset(preset, { fromDate, toDate });
  if (!range) return [...list];
  return list.filter((row) => {
    const raw = row && typeof row === 'object' ? row[dateField] : undefined;
    const time = raw ? new Date(raw).getTime() : NaN;
    if (Number.isNaN(time)) return false;
    if (range.start && time < range.start.getTime()) return false;
    if (range.end && time > range.end.getTime()) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Shared formatting helpers
// ---------------------------------------------------------------------------

function normalizeColumns(columns = []) {
  return (Array.isArray(columns) ? columns : []).map((col) => {
    if (typeof col === 'string') return { key: col, label: col };
    return {
      key: col?.key ?? col?.field ?? col?.label ?? '',
      label: String(col?.label ?? col?.header ?? col?.key ?? ''),
    };
  });
}

function cellValue(row, column, index) {
  if (Array.isArray(row)) return row[index] ?? '';
  if (row && typeof row === 'object') return row[column.key] ?? '';
  return '';
}

function neutralizeFormula(value) {
  const s = String(value ?? '');
  const trimmedStart = s.replace(/^[ \t\r\n]+/, '');
  return FORMULA_PREFIX.test(s) || FORMULA_PREFIX.test(trimmedStart) ? `'${s}` : s;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeFilename(name, fallback = 'report') {
  const cleaned = String(name || fallback)
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || fallback).slice(0, 120);
}

function triggerDownload(filename, blob) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return false;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return true;
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

/**
 * Serialize + download CSV (formula-injection safe via csv-safe.js).
 * On the server (no document) it simply returns the CSV string.
 */
export function exportToCsv(filename, columns, rows) {
  const cols = normalizeColumns(columns);
  const headers = cols.map((c) => c.label);
  const body = (Array.isArray(rows) ? rows : []).map((row) => cols.map((c, i) => cellValue(row, c, i)));
  const csv = toCsv(headers, body);
  const base = safeFilename(filename, 'report');
  const name = base.toLowerCase().endsWith('.csv') ? base : `${base}.csv`;
  if (typeof document !== 'undefined') {
    triggerDownload(name, new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }));
  }
  return csv;
}

// ---------------------------------------------------------------------------
// Excel (.xls via SpreadsheetML XML — zero dependencies)
// ---------------------------------------------------------------------------

function excelCell(value, style) {
  const styleAttr = style ? ` ss:StyleID="${style}"` : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<Cell${styleAttr}><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  const text = neutralizeFormula(value);
  return `<Cell${styleAttr}><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
}

/**
 * Generate a real Excel 2003+ SpreadsheetML workbook and download it as
 * `.xls`. Opens directly in Excel, LibreOffice, and Google Sheets.
 * On the server it returns the XML string.
 */
export function exportToExcel(filename, sheetName, columns, rows) {
  const cols = normalizeColumns(columns);
  const sheet = safeFilename(sheetName || 'Report', 'Report').slice(0, 31) || 'Report';
  const headerRow = `<Row>${cols.map((c) => excelCell(c.label, 'sHeader')).join('')}</Row>`;
  const bodyRows = (Array.isArray(rows) ? rows : [])
    .map((row) => `<Row>${cols.map((c, i) => excelCell(cellValue(row, c, i))).join('')}</Row>`)
    .join('');
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:html="http://www.w3.org/TR/REC-html40">',
    '<Styles><Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/><Font ss:FontName="Calibri" ss:Size="11"/></Style>',
    '<Style ss:ID="sHeader"><Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="FFFFFF"/><Fill ss:Pattern="Solid" ss:Foreground="065F46"/><Alignment ss:Vertical="Center" ss:WrapText="1"/></Style></Styles>',
    `<Worksheet ss:Name="${escapeXml(sheet)}"><Table>${headerRow}${bodyRows}</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><PrintOptions><HorizontalCentered/></PrintOptions></WorksheetOptions></Worksheet>`,
    '</Workbook>',
  ].join('');
  const file = safeFilename(filename, sheet).endsWith('.xls') ? safeFilename(filename, sheet) : `${safeFilename(filename, sheet)}.xls`;
  if (typeof document !== 'undefined') {
    triggerDownload(file, new Blob([`\uFEFF${xml}`], { type: 'application/vnd.ms-excel;charset=utf-8;' }));
  }
  return xml;
}

// ---------------------------------------------------------------------------
// Printable PDF (branded HTML -> print dialog -> Save as PDF)
// ---------------------------------------------------------------------------

function buildPrintableHtml(title, subtitle, columns, rows, summaryCards = []) {
  const cols = normalizeColumns(columns);
  const cards = (Array.isArray(summaryCards) ? summaryCards : [])
    .map((card) => ({
      label: String(card?.label ?? card?.title ?? ''),
      value: String(card?.value ?? ''),
    }))
    .filter((c) => c.label);
  const cardsHtml = cards.length
    ? `<section class="cards">${cards.map((c) => `<div class="card"><span class="card-label">${escapeHtml(c.label)}</span><span class="card-value">${escapeHtml(c.value)}</span></div>`).join('')}</section>`
    : '';
  const headRow = cols.map((c) => `<th>${escapeHtml(c.label)}</th>`).join('');
  const bodyRows = (Array.isArray(rows) ? rows : [])
    .map((row, r) => `<tr class="${r % 2 ? 'alt' : ''}">${cols.map((c, i) => `<td>${escapeHtml(neutralizeFormula(cellValue(row, c, i)))}</td>`).join('')}</tr>`)
    .join('');
  const generated = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  return [
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">',
    `<title>${escapeHtml(title || 'Report')}</title>`,
    '<style>',
    '*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;background:#fff}',
    '.brand{border-bottom:3px solid #065f46;padding-bottom:10px;margin-bottom:14px}',
    '.org{font-size:15px;font-weight:700;letter-spacing:.04em;color:#065f46;text-transform:uppercase}',
    'h1{font-size:22px;margin:6px 0 2px}.subtitle{color:#475569;font-size:13px;margin:0}',
    '.generated{color:#64748b;font-size:11px;margin-top:4px}',
    '.cards{display:flex;gap:10px;flex-wrap:wrap;margin:16px 0}',
    '.card{border:1px solid #cbd5e1;border-radius:10px;padding:10px 14px;min-width:140px;background:#f8fafc}',
    '.card-label{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748b}',
    '.card-value{display:block;font-size:18px;font-weight:700;margin-top:2px}',
    'table{border-collapse:collapse;width:100%;font-size:12px}',
    'th{background:#065f46;color:#fff;text-align:left;padding:8px;border:1px solid #065f46}',
    'td{padding:7px 8px;border:1px solid #e2e8f0;vertical-align:top}',
    'tr.alt td{background:#f1f5f9}',
    '.empty{color:#64748b;font-style:italic;padding:14px 0}',
    '.footer{margin-top:18px;font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:8px}',
    '@media print{body{margin:10mm}@page{margin:12mm}}',
    '</style></head><body>',
    '<header class="brand"><div class="org">Global Skills &amp; Digital Development Foundation</div>',
    `<h1>${escapeHtml(title || 'Report')}</h1>`,
    subtitle ? `<p class="subtitle">${escapeHtml(subtitle)}</p>` : '',
    `<p class="generated">Generated on ${escapeHtml(generated)}</p></header>`,
    cardsHtml,
    cols.length
      ? `<table><thead><tr>${headRow}</tr></thead><tbody>${bodyRows || '<tr><td colspan="' + cols.length + '" class="empty">No records match the selected filters.</td></tr>'}</tbody></table>`
      : '<p class="empty">No records match the selected filters.</p>',
    '<footer class="footer">GSDD Foundation &middot; Transparency report. Figures are generated from live portal records at export time.</footer>',
    '</body></html>',
  ].join('');
}

/**
 * Open a clean branded printable report and trigger the print dialog
 * (user saves as PDF). Falls back to downloading the HTML file when
 * popups are blocked. On the server it returns the HTML string.
 */
export function exportToPrintablePdf(title, subtitle, columns, rows, summaryCards = []) {
  const html = buildPrintableHtml(title, subtitle, columns, rows, summaryCards);
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => { try { win.print(); } catch { /* print unavailable; user can print manually */ } }, 350);
      return html;
    }
    triggerDownload(`${safeFilename(title, 'report')}.html`, new Blob([html], { type: 'text/html;charset=utf-8;' }));
  }
  return html;
}
