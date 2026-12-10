// Shared helpers for the donor and member portal dashboards.
// These mirror the inline expressions they replaced exactly:
// formatINR keeps the original receiver semantics (a missing value
// throws just as the inline `.toLocaleString` call did), and
// formatINROr keeps the optional-chain-plus-fallback semantics.

export function formatINR(value) {
  return value.toLocaleString('en-IN');
}

export function formatINROr(value, fallback) {
  return value?.toLocaleString('en-IN') || fallback;
}

export function printPortalPage() {
  window.print();
}
