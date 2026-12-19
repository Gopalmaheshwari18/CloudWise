const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const NUMBER_FORMATTER = new Intl.NumberFormat('en-IN');

/**
 * Formats an already-computed backend INR value for display (2 decimal places).
 */
export function formatInr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '₹0.00';
  }
  return INR_FORMATTER.format(value);
}

/**
 * Formats an already-computed backend integer/count for display with locale separators.
 */
export function formatNumber(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return '0';
  }
  return NUMBER_FORMATTER.format(value);
}
