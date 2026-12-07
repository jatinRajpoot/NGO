const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Serialize headers and rows into RFC 4180 CSV while neutralizing
 * spreadsheet formula injection (CSV injection) on user-supplied values.
 */
export function toCsv(headers, rows) {
  const esc = (v) => {
    let s = String(v ?? '');
    if (FORMULA_PREFIX.test(s)) {
      s = `'${s}`;
    }
    return /[,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
}
