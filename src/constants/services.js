// Constants for Califnco Stage 5 Service Booking & Service Management.

export const SERVICE_TYPES = [
  'Water Purifier Installation',
  'General Maintenance',
  'Water Purifier Repair',
  'Filter Replacement',
  'Other Services',
];

export const SERVICE_TIME_SLOTS = [
  '09:00 AM - 11:00 AM',
  '11:00 AM - 01:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
];

export const SERVICE_STATUS_LIST = [
  'Pending',
  'Confirmed',
  'Assigned',
  'In Progress',
  'Completed',
  'Cancelled',
];

export function getServiceStatusColors(status) {
  switch (status) {
    case 'Confirmed':
      return { bg: '#E0F2FE', text: '#0369A1' };
    case 'Assigned':
      return { bg: '#E0E7FF', text: '#4338CA' };
    case 'In Progress':
      return { bg: '#EDE9FE', text: '#6D28D9' };
    case 'Completed':
      return { bg: '#ECFDF5', text: '#065F46' };
    case 'Cancelled':
      return { bg: '#FEF2F2', text: '#DC2626' };
    case 'Pending':
    default:
      return { bg: '#FEF3C7', text: '#B45309' };
  }
}

/**
 * Generates an array of upcoming selectable dates starting from today (no past dates).
 */
export function getUpcomingServiceDates(daysAhead = 14) {
  const results = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < daysAhead; i += 1) {
    const dateObj = new Date(today);
    dateObj.setDate(today.getDate() + i);

    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const isoDate = `${yyyy}-${mm}-${dd}`;

    const dayLabel =
      i === 0
        ? 'Today'
        : i === 1
        ? 'Tomorrow'
        : dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    const shortDate = dateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    results.push({
      isoDate,
      dayLabel,
      shortDate,
    });
  }

  return results;
}
