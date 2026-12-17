import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import {
  fetchDealers,
  updateDealerApplicationStatus,
} from '../services/adminApi';
import { formatDateTime } from '../utils/formatters';

export default function DealersPage() {
  const [dealers, setDealers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedDealer, setSelectedDealer] = useState(null);

  const loadDealers = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchDealers();
      setDealers(list);
    } catch (error) {
      setErrorMessage(error?.message || 'Could not load dealer applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDealers();
  }, [loadDealers]);

  const counts = useMemo(() => {
    const pending = dealers.filter(
      (d) => (d.dealerStatus || 'pending') === 'pending'
    ).length;
    const approved = dealers.filter(
      (d) => d.dealerStatus === 'approved'
    ).length;
    const rejected = dealers.filter(
      (d) => d.dealerStatus === 'rejected'
    ).length;
    return { all: dealers.length, pending, approved, rejected };
  }, [dealers]);

  const filteredDealers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dealers.filter((dealer) => {
      const status = dealer.dealerStatus || 'pending';
      const matchesStatus = statusFilter === 'all' || status === statusFilter;
      const matchesQuery =
        !q ||
        String(dealer.fullName || '').toLowerCase().includes(q) ||
        String(dealer.email || '').toLowerCase().includes(q) ||
        String(dealer.phone || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [dealers, statusFilter, searchQuery]);

  const handleDecision = async (dealer, nextStatus) => {
    const uid = dealer.uid || dealer.id;
    setUpdatingId(uid);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await updateDealerApplicationStatus(uid, nextStatus);
      setDealers((prev) =>
        prev.map((d) =>
          (d.uid || d.id) === uid ? { ...d, dealerStatus: nextStatus } : d
        )
      );
      if (selectedDealer && (selectedDealer.uid || selectedDealer.id) === uid) {
        setSelectedDealer((prev) => ({ ...prev, dealerStatus: nextStatus }));
      }
      setSuccessMessage(
        `Dealer "${dealer.fullName}" marked as ${nextStatus.toUpperCase()}.`
      );
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to update dealer status.');
    } finally {
      setUpdatingId('');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Dealer Management</h2>
          <p className="page-subtitle">
            Review registered dealer accounts. Only approved dealers can read
            wholesale pricing in Firestore.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDealers}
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
              placeholder="Search dealer by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-pills">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'approved', label: `Approved (${counts.approved})` },
            { id: 'rejected', label: `Rejected (${counts.rejected})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`filter-pill ${statusFilter === opt.id ? 'active' : ''}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="loading-box">
            <Loader2 size={28} className="spin" color="#0284C7" />
            <span>Loading dealers...</span>
          </div>
        ) : filteredDealers.length === 0 ? (
          <div className="empty-state">
            No dealer accounts found for this filter.
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dealer</th>
                  <th>Phone</th>
                  <th>Joined</th>
                  <th>Approval Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDealers.map((dealer) => {
                  const uid = dealer.uid || dealer.id;
                  const status = dealer.dealerStatus || 'pending';
                  const busy = updatingId === uid;
                  return (
                    <tr key={uid}>
                      <td>
                        <strong>{dealer.fullName}</strong>
                        <span className="sub-line">{dealer.email}</span>
                      </td>
                      <td>{dealer.phone}</td>
                      <td>{formatDateTime(dealer.createdAt)}</td>
                      <td>
                        <StatusBadge status={status} />
                      </td>
                      <td>
                        <div className="action-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setSelectedDealer(dealer)}
                          >
                            <Eye size={14} />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={busy || status === 'approved'}
                            onClick={() => handleDecision(dealer, 'approved')}
                          >
                            <CheckCircle2 size={14} />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busy || status === 'rejected'}
                            onClick={() => handleDecision(dealer, 'rejected')}
                          >
                            <XCircle size={14} />
                            <span>Reject</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedDealer ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">Dealer Application Details</h3>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedDealer(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="detail-section">
              <div className="detail-kv">
                <span>Full Name</span>
                <span>{selectedDealer.fullName}</span>
              </div>
              <div className="detail-kv">
                <span>Email</span>
                <span>{selectedDealer.email}</span>
              </div>
              <div className="detail-kv">
                <span>Phone</span>
                <span>{selectedDealer.phone}</span>
              </div>
              <div className="detail-kv">
                <span>Role</span>
                <span>{String(selectedDealer.role || 'dealer').toUpperCase()}</span>
              </div>
              <div className="detail-kv">
                <span>Approval Status</span>
                <span>
                  <StatusBadge status={selectedDealer.dealerStatus || 'pending'} />
                </span>
              </div>
              <div className="detail-kv">
                <span>Firebase UID</span>
                <span className="mono-id">{selectedDealer.uid || selectedDealer.id}</span>
              </div>
              <div className="detail-kv">
                <span>Registered On</span>
                <span>{formatDateTime(selectedDealer.createdAt)}</span>
              </div>
            </div>

            <div className="action-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-success"
                disabled={
                  updatingId === (selectedDealer.uid || selectedDealer.id) ||
                  selectedDealer.dealerStatus === 'approved'
                }
                onClick={() => handleDecision(selectedDealer, 'approved')}
              >
                Approve Dealer
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={
                  updatingId === (selectedDealer.uid || selectedDealer.id) ||
                  selectedDealer.dealerStatus === 'rejected'
                }
                onClick={() => handleDecision(selectedDealer, 'rejected')}
              >
                Reject Dealer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
