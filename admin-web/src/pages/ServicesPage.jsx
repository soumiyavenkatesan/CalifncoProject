import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import {
  fetchAllServiceBookings,
  SERVICE_BOOKING_STATUSES,
  SERVICE_TYPE_OPTIONS,
  updateServiceBookingDetails,
} from '../services/adminApi';
import { formatDateTime } from '../utils/formatters';

export default function ServicesPage() {
  const [bookings, setBookings] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [draftStatus, setDraftStatus] = useState('Pending');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchAllServiceBookings();
      setBookings(list);
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to load service bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchesStatus =
        statusFilter === 'All' || (b.status || 'Pending') === statusFilter;
      const matchesType =
        typeFilter === 'All' || b.serviceType === typeFilter;
      const matchesQuery =
        !q ||
        String(b.bookingId || '').toLowerCase().includes(q) ||
        String(b.customerName || '').toLowerCase().includes(q) ||
        String(b.phoneNumber || '').toLowerCase().includes(q);
      return matchesStatus && matchesType && matchesQuery;
    });
  }, [bookings, searchQuery, statusFilter, typeFilter]);

  const openModal = (booking) => {
    setSelectedBooking(booking);
    setDraftStatus(booking.status || 'Pending');
    setDraftNote(booking.internalNote || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedBooking || saving) {
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await updateServiceBookingDetails(selectedBooking.bookingId, {
        status: draftStatus,
        internalNote: draftNote,
      });

      const cleanNote = draftNote.trim();
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === selectedBooking.bookingId
            ? {
                ...b,
                status: draftStatus,
                internalNote: cleanNote,
                updatedAt: new Date(),
              }
            : b
        )
      );
      setSelectedBooking((prev) =>
        prev
          ? {
              ...prev,
              status: draftStatus,
              internalNote: cleanNote,
              updatedAt: new Date(),
            }
          : null
      );
      setSuccessMessage(
        `Updated service booking ${selectedBooking.bookingId} to "${draftStatus}".`
      );
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to update service booking.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Service Booking Management</h2>
          <p className="page-subtitle">
            Review customer installation, maintenance, repair, and filter
            replacement requests and update technician notes.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBookings}
          className="btn btn-secondary"
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {errorMessage ? (
        <div className="alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div className="alert-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="panel-card">
        <div className="toolbar">
          <div className="search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search by Booking ID, customer name, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="select-input"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by service type"
          >
            <option value="All">All Service Types</option>
            {SERVICE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by booking status"
          >
            <option value="All">All Statuses</option>
            {SERVICE_BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading-box">
            <Loader2 size={28} className="spin" color="#0284C7" />
            <span>Loading service bookings...</span>
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="empty-state">
            No service bookings matched your filters.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Customer</th>
                  <th>Service Type</th>
                  <th>Preferred Schedule</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((booking) => (
                  <tr key={booking.bookingId || booking.id}>
                    <td>
                      <span className="mono-id">{booking.bookingId}</span>
                      <span className="sub-line">
                        {formatDateTime(booking.createdAt)}
                      </span>
                    </td>
                    <td>
                      <strong>{booking.customerName}</strong>
                      <span className="sub-line">{booking.phoneNumber}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{booking.serviceType}</td>
                    <td>
                      <strong>{booking.serviceDate}</strong>
                      <span className="sub-line">{booking.timeSlot}</span>
                    </td>
                    <td>
                      <StatusBadge status={booking.status || 'Pending'} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openModal(booking)}
                      >
                        <Eye size={14} />
                        <span>Manage</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Service Details & Status Modal */}
      {selectedBooking ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h3 className="modal-title">
                  Booking {selectedBooking.bookingId}
                </h3>
                <span className="sub-line">
                  Last updated: {formatDateTime(selectedBooking.updatedAt)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedBooking(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="detail-section">
              <h4>Customer & Service Details</h4>
              <div className="detail-kv">
                <span>Customer Name</span>
                <span>{selectedBooking.customerName}</span>
              </div>
              <div className="detail-kv">
                <span>Phone Number</span>
                <span>{selectedBooking.phoneNumber}</span>
              </div>
              <div className="detail-kv">
                <span>Service Type</span>
                <span>{selectedBooking.serviceType}</span>
              </div>
              <div className="detail-kv">
                <span>Preferred Date & Slot</span>
                <span>
                  {selectedBooking.serviceDate} • {selectedBooking.timeSlot}
                </span>
              </div>
              <div className="detail-kv">
                <span>Service Address</span>
                <span>{selectedBooking.serviceAddress}</span>
              </div>
              <div className="detail-kv">
                <span>Issue Description</span>
                <span>{selectedBooking.issueDescription}</span>
              </div>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Booking Status</label>
                <select
                  className="select-input"
                  style={{ width: '100%' }}
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                >
                  {SERVICE_BOOKING_STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Internal Admin / Technician Note
                </label>
                <textarea
                  rows={3}
                  className="form-input"
                  placeholder="Assigned technician name, inspection summary, spare parts..."
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                />
              </div>

              <div className="action-row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedBooking(null)}
                  disabled={saving}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Service Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
