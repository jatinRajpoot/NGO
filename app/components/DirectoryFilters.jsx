'use client';

import { Search } from 'lucide-react';

/**
 * Shared flagship filter system for every public directory
 * (healthcare partners, partners, jobs, audit reports).
 *
 * Props:
 * - chips: { key, label, count?, icon? }[] category/tab chips.
 * - activeKey / onSelect: selected chip key + selection handler.
 * - search: { label, placeholder, value, onChange, type? } search field.
 * - selects: select configs rendered in array order:
 *   { id?, label, value, onChange, options: ({value,label}|string)[],
 *     disabled?, waiting?, waitingLabel?, placeholderOption?, hint?, hintId? }
 * - controls / children: optional extra nodes rendered in the filter grid.
 * - resultText: result-count text shown in the meta footer.
 * - hasActiveFilters / onClear: shows the inline "Clear filters" text link.
 */
export default function DirectoryFilters({
  chips = [],
  activeKey,
  onSelect,
  chipsLabel = 'Filter by category',
  search = null,
  selects = [],
  controls = null,
  children = null,
  resultText = '',
  hasActiveFilters = false,
  onClear,
  clearLabel = 'Clear filters',
}) {
  const showCard = Boolean(search || selects.length || controls || children || resultText || hasActiveFilters);

  return (
    <>
      {chips.length > 0 && (
        <div className="dir-chips-shell" style={{ marginBottom: 16 }}>
          <div className="dir-chips-track" role="tablist" aria-label={chipsLabel}>
            {chips.map((chip) => {
              const Icon = chip.icon;
              const active = activeKey === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`dir-chip${active ? ' is-active' : ''}`}
                  onClick={() => onSelect?.(chip.key)}
                >
                  {Icon ? <Icon size={15} aria-hidden="true" /> : null}
                  <span className="dir-chip-label">{chip.label}</span>
                  {chip.count !== undefined && chip.count !== null && (
                    <span className="dir-chip-count">{chip.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showCard && (
        <div className="dir-filter-card">
          <div className="dir-filter-grid">
            {search && (
              <label className="dir-field">
                {search.label}
                <span className="dir-search-wrap">
                  <Search size={16} aria-hidden="true" className="dir-search-icon" />
                  <input
                    type={search.type || 'search'}
                    className="dir-field-input dir-search-input"
                    value={search.value}
                    onChange={search.onChange}
                    placeholder={search.placeholder}
                    aria-label={search.ariaLabel}
                  />
                </span>
              </label>
            )}

            {selects.map((sel, index) => {
              const waiting = Boolean(sel.waiting || sel.disabled);
              const options = Array.isArray(sel.options) ? sel.options : [];
              const firstOption = waiting
                ? { value: '', label: sel.waitingLabel || 'Select a state to filter districts' }
                : sel.placeholderOption || null;
              return (
                <label key={sel.id || sel.label || index} className="dir-field" htmlFor={sel.id || undefined}>
                  {sel.label}
                  <select
                    id={sel.id}
                    className={`dir-field-input${waiting ? ' is-waiting' : ''}`}
                    value={sel.value}
                    onChange={sel.onChange}
                    disabled={sel.disabled}
                    aria-describedby={sel.hintId || sel.ariaDescribedBy}
                  >
                    {firstOption && <option value={firstOption.value}>{firstOption.label}</option>}
                    {options.map((opt) => {
                      const value = typeof opt === 'string' ? opt : opt.value;
                      const label = typeof opt === 'string' ? opt : opt.label;
                      return (
                        <option key={String(value)} value={value}>{label}</option>
                      );
                    })}
                  </select>
                  {sel.hint && (
                    <span id={sel.hintId} className="dir-field-hint">{sel.hint}</span>
                  )}
                </label>
              );
            })}

            {controls}
            {children}
          </div>

          {(resultText || hasActiveFilters) && (
            <div className="dir-filter-meta">
              <span className="dir-result-text" aria-live="polite">{resultText}</span>
              {hasActiveFilters && typeof onClear === 'function' && (
                <button type="button" className="dir-clear-link" onClick={onClear}>
                  {clearLabel}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
