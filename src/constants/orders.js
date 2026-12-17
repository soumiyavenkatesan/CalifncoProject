// Constants for Califnco order fulfilment and payment statuses (Stage 3B).

export const ORDER_TYPES = {
  CUSTOMER: 'customer',
  DEALER: 'dealer',
};

export const ORDER_STATUS_LIST = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
};

// Maximum distinct product SKUs per single order to stay within Firestore Spark
// Security Rule per-item authoritative price verification limits.
export const MAX_SKUS_PER_ORDER = {
  customer: 8,
  dealer: 4,
};

export function getOrderStatusColors(status) {
  switch (status) {
    case 'Confirmed':
      return { bg: '#E0F2FE', text: '#0369A1' };
    case 'Processing':
      return { bg: '#EDE9FE', text: '#6D28D9' };
    case 'Shipped':
      return { bg: '#CFFAFE', text: '#0E7490' };
    case 'Delivered':
      return { bg: '#ECFDF5', text: '#065F46' };
    case 'Cancelled':
      return { bg: '#FEF2F2', text: '#DC2626' };
    case 'Pending':
    default:
      return { bg: '#FEF3C7', text: '#B45309' };
  }
}

export function getPaymentStatusDisplay(status) {
  switch (status) {
    case PAYMENT_STATUS.PAID:
      return { label: 'Paid', bg: '#ECFDF5', text: '#065F46' };
    case PAYMENT_STATUS.FAILED:
      return { label: 'Failed', bg: '#FEF2F2', text: '#DC2626' };
    case PAYMENT_STATUS.CANCELLED:
      return { label: 'Cancelled', bg: '#F1F5F9', text: '#475569' };
    case PAYMENT_STATUS.PENDING:
    default:
      return { label: 'Pending (Unpaid)', bg: '#FEF3C7', text: '#B45309' };
  }
}
