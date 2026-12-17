import React from 'react';

export default function StatCard({
  label,
  value,
  note,
  icon: Icon,
  iconBg = '#E0F2FE',
  iconColor = '#0284C7',
}) {
  return (
    <div className="stat-card">
      <div
        className="stat-icon"
        style={{ backgroundColor: iconBg, color: iconColor }}
      >
        <Icon size={22} />
      </div>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {note ? <p className="stat-note">{note}</p> : null}
      </div>
    </div>
  );
}
