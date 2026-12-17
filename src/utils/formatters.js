// Formatting helpers for prices and dates across Customer, Dealer, and Admin screens.

export function formatCurrency(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return '₹0';
  }
  return `₹${numeric.toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatTimestamp(value) {
  if (!value) {
    return 'Just now';
  }
  if (typeof value.toDate === 'function') {
    return value.toDate().toLocaleDateString();
  }
  if (value instanceof Date) {
    return value.toLocaleDateString();
  }
  return String(value);
}

export function formatDateTime(value) {
  if (!value) {
    return 'Just now';
  }
  const dateObj =
    typeof value.toDate === 'function'
      ? value.toDate()
      : value instanceof Date
      ? value
      : null;
  if (!dateObj) {
    return String(value);
  }
  return `${dateObj.toLocaleDateString()} • ${dateObj.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
