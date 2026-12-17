export function formatCurrency(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return '₹0';
  }
  return `₹${numeric.toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`;
}

export function getTimestampMillis(value) {
  if (!value) {
    return 0;
  }
  if (typeof value.toMillis === 'function') {
    return value.toMillis();
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  return 0;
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
