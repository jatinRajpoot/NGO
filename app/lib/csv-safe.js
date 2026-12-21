const FORMULA_PREFIX = /^[=+\-@\t\r|]/;

/**
 * Serialize headers and rows into RFC 4180 CSV while neutralizing
 * spreadsheet formula injection (CSV injection) on user-supplied values.
 * Also neutralizes values whose trimmed value starts with =, +, -, @,
 * tab, CR, or | (leading-whitespace bypass).
 */
export function toCsv(headers, rows) {
  const esc = (v) => {
    let s = String(v ?? '');
    const trimmedStart = s.replace(/^[ \t\r\n]+/, '');
    if (FORMULA_PREFIX.test(s) || FORMULA_PREFIX.test(trimmedStart)) {
      s = `'${s}`;
    }
    return /[,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
}
