import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import {
  fetchAllOrders,
  ORDER_FULFILMENT_STATUSES,
  updateOrderFulfilmentStatus,
} from '../services/adminApi';
import { formatCurrency, formatDateTime } from '../utils/formatters';

const PAYMENT_FILTER_OPTIONS = [
  { id: 'All', label: 'All Payments' },
  { id: 'paid', label: 'Paid' },
  { id: 'pending', label: 'Pending' },
  { id: 'failed', label: 'Failed' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [draftStatus, setDraftStatus] = useState('Pending');
  const [savingStatus, setSavingStatus] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchAllOrders();
      setOrders(list);
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesOrderStatus =
        orderStatusFilter === 'All' || order.orderStatus === orderStatusFilter;
      const matchesPaymentStatus =
        paymentStatusFilter === 'All' ||
        (order.paymentStatus || 'pending') === paymentStatusFilter;
      const matchesQuery =
        !q ||
        String(order.orderId || '').toLowerCase().includes(q) ||
        String(order.buyerName || '').toLowerCase().includes(q) ||
        String(order.buyerEmail || '').toLowerCase().includes(q) ||
        String(order.razorpayPaymentId || '').toLowerCase().includes(q);
      return matchesOrderStatus && matchesPaymentStatus && matchesQuery;
    });
  }, [orders, searchQuery, orderStatusFilter, paymentStatusFilter]);

  const openOrderModal = (order) => {
    setSelectedOrder(order);
    setDraftStatus(order.orderStatus || 'Pending');
  };

  const handleSaveStatus = async () => {
    if (!selectedOrder || savingStatus) {
      return;
    }

    setSavingStatus(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await updateOrderFulfilmentStatus(selectedOrder.orderId, draftStatus);
      setOrders((prev) =>
        prev.map((o) =>
          o.orderId === selectedOrder.orderId
            ? { ...o, orderStatus: draftStatus, updatedAt: new Date() }
            : o
        )
      );
      setSelectedOrder((prev) =>
        prev ? { ...prev, orderStatus: draftStatus, updatedAt: new Date() } : null
      );
      setSuccessMessage(
        `Updated fulfilment status for ${selectedOrder.orderId} to "${draftStatus}".`
      );
    } catch (error) {
      setErrorMessage(error?.message || 'Failed to update order status.');
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Order Management</h2>
          <p className="page-subtitle">
            View customer and dealer orders, inspect server-verified payment
            details (read-only), and update fulfilment status.
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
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
              placeholder="Search by Order ID, buyer name, email, or Razorpay Payment ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="select-input"
            value={orderStatusFilter}
            onChange={(e) => setOrderStatusFilter(e.target.value)}
            aria-label="Filter by order status"
          >
            <option value="All">All Order Statuses</option>
            {ORDER_FULFILMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={paymentStatusFilter}
            onChange={(e) => setPaymentStatusFilter(e.target.value)}
            aria-label="Filter by payment status"
          >
            {PAYMENT_FILTER_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="loading-box">
            <Loader2 size={28} className="spin" color="#0284C7" />
            <span>Loading orders...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="empty-state">No orders matched your filters.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Buyer</th>
                  <th>Type</th>
                  <th>Total</th>
                  <th>Payment (Read-Only)</th>
                  <th>Fulfilment</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.orderId || order.id}>
                    <td>
                      <span className="mono-id">{order.orderId}</span>
                      <span className="sub-line">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </td>
                    <td>
                      <strong>{order.buyerName}</strong>
                      <span className="sub-line">{order.buyerPhone}</span>
                    </td>
                    <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                      {order.orderType || 'customer'}
                    </td>
                    <td style={{ fontWeight: 800 }}>
                      {formatCurrency(order.amountPaid ?? order.totalAmount)}
                    </td>
                    <td>
                      <StatusBadge status={order.paymentStatus || 'pending'} />
                      {order.razorpayPaymentId ? (
                        <span className="sub-line">{order.razorpayPaymentId}</span>
                      ) : null}
                    </td>
                    <td>
                      <StatusBadge status={order.orderStatus || 'Pending'} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openOrderModal(order)}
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

      {/* Order Details & Fulfilment Update Modal */}
      {selectedOrder ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Order {selectedOrder.orderId}</h3>
                <span className="sub-line">
                  Placed {formatDateTime(selectedOrder.createdAt)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedOrder(null)}
              >
                <X size={16} />
              </button>
            </div>

            {/* Fulfilment Status Editor */}
            <div className="detail-section">
              <h4>Update Fulfilment Status</h4>
              <div className="action-row">
                <select
                  className="select-input"
                  style={{ flex: 1 }}
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value)}
                >
                  {ORDER_FULFILMENT_STATUSES.map((statusOption) => (
                    <option key={statusOption} value={statusOption}>
                      {statusOption}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={
                    savingStatus || draftStatus === selectedOrder.orderStatus
                  }
                  onClick={handleSaveStatus}
                >
                  {savingStatus ? 'Updating...' : 'Update Status'}
                </button>
              </div>
            </div>

            {/* Strictly Read-Only Payment Details */}
            <div className="detail-section">
              <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color="#0284C7" />
                <span>Payment Details (Read-Only • Server Verified)</span>
              </h4>
              <div className="detail-kv">
                <span>Payment Status</span>
                <span>
                  <StatusBadge
                    status={selectedOrder.paymentStatus || 'pending'}
                  />
                </span>
              </div>
              <div className="detail-kv">
                <span>Order Total</span>
                <span>{formatCurrency(selectedOrder.totalAmount)}</span>
              </div>
              {selectedOrder.amountPaid !== undefined ? (
                <div className="detail-kv">
                  <span>Amount Paid</span>
                  <span>
                    {formatCurrency(selectedOrder.amountPaid)} (
                    {selectedOrder.currency || 'INR'})
                  </span>
                </div>
              ) : null}
              {selectedOrder.paymentMethod ? (
                <div className="detail-kv">
                  <span>Method</span>
                  <span>{String(selectedOrder.paymentMethod).toUpperCase()}</span>
                </div>
              ) : null}
              {selectedOrder.razorpayOrderId ? (
                <div className="detail-kv">
                  <span>Razorpay Order ID</span>
                  <span className="mono-id">{selectedOrder.razorpayOrderId}</span>
                </div>
              ) : null}
              {selectedOrder.razorpayPaymentId ? (
                <div className="detail-kv">
                  <span>Razorpay Payment ID</span>
                  <span className="mono-id">
                    {selectedOrder.razorpayPaymentId}
                  </span>
                </div>
              ) : null}
              {selectedOrder.paymentVerifiedAt ? (
                <div className="detail-kv">
                  <span>Verified At</span>
                  <span>{formatDateTime(selectedOrder.paymentVerifiedAt)}</span>
                </div>
              ) : null}
              {selectedOrder.paymentFailureReason ? (
                <div className="detail-kv">
                  <span>Last Payment Note</span>
                  <span style={{ color: '#DC2626' }}>
                    {selectedOrder.paymentFailureReason}
                  </span>
                </div>
              ) : null}
            </div>

            {/* Buyer & Delivery Address */}
            <div className="detail-section">
              <h4>Buyer & Delivery Address</h4>
              <div className="detail-kv">
                <span>Buyer ({selectedOrder.orderType || 'customer'})</span>
                <span>
                  {selectedOrder.deliveryAddress?.recipientName ||
                    selectedOrder.buyerName}
                </span>
              </div>
              <div className="detail-kv">
                <span>Phone / Email</span>
                <span>
                  {selectedOrder.deliveryAddress?.phone ||
                    selectedOrder.buyerPhone}{' '}
                  • {selectedOrder.buyerEmail}
                </span>
              </div>
              <div className="detail-kv">
                <span>Address</span>
                <span>
                  {selectedOrder.deliveryAddress?.street},{' '}
                  {selectedOrder.deliveryAddress?.city},{' '}
                  {selectedOrder.deliveryAddress?.state} -{' '}
                  {selectedOrder.deliveryAddress?.postalCode}
                </span>
              </div>
              {selectedOrder.deliveryAddress?.notes ? (
                <div className="detail-kv">
                  <span>Notes</span>
                  <span>{selectedOrder.deliveryAddress.notes}</span>
                </div>
              ) : null}
            </div>

            {/* Ordered Items */}
            <div className="detail-section" style={{ marginBottom: 0 }}>
              <h4>Items ({selectedOrder.itemCount || 0} units)</h4>
              {(selectedOrder.items || []).map((item) => (
                <div key={item.productId} className="detail-kv">
                  <span>
                    {item.productName} ({item.quantity} ×{' '}
                    {formatCurrency(item.unitPrice)}
                    {item.isWholesale ? ' Wholesale' : ''})
                  </span>
                  <span>{formatCurrency(item.lineTotal)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
