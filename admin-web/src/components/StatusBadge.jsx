import React from 'react';

const STATUS_STYLE_MAP = {
  Pending: { bg: '#FEF3C7', color: '#B45309' },
  Confirmed: { bg: '#E0F2FE', color: '#0369A1' },
  Assigned: { bg: '#E0E7FF', color: '#4338CA' },
  Processing: { bg: '#EDE9FE', color: '#6D28D9' },
  'In Progress': { bg: '#EDE9FE', color: '#6D28D9' },
  Shipped: { bg: '#CFFAFE', color: '#0E7490' },
  Delivered: { bg: '#ECFDF5', color: '#065F46' },
  Completed: { bg: '#ECFDF5', color: '#065F46' },
  Cancelled: { bg: '#FEF2F2', color: '#DC2626' },
  paid: { bg: '#ECFDF5', color: '#065F46', label: 'Paid' },
  pending: { bg: '#FEF3C7', color: '#B45309', label: 'Pending' },
  failed: { bg: '#FEF2F2', color: '#DC2626', label: 'Failed' },
  cancelled: { bg: '#F1F5F9', color: '#475569', label: 'Cancelled' },
  approved: { bg: '#ECFDF5', color: '#065F46', label: 'Approved' },
  rejected: { bg: '#FEF2F2', color: '#DC2626', label: 'Rejected' },
};

export default function StatusBadge({ status }) {
  const key = status || 'Pending';
  const styleCfg = STATUS_STYLE_MAP[key] || {
    bg: '#F1F5F9',
    color: '#475569',
    label: key,
  };

  return (
    <span
      className="status-badge"
      style={{
        backgroundColor: styleCfg.bg,
        color: styleCfg.color,
      }}
    >
      {styleCfg.label || key}
    </span>
  );
}
