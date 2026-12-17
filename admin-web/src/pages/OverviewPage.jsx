import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  IndianRupee,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Store,
  Users,
  Wrench,
} from 'lucide-react';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { fetchOverviewMetricsAndRecent } from '../services/adminApi';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function OverviewPage({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      setErrorMessage('');
      const result = await fetchOverviewMetricsAndRecent();
      setData(result);
    } catch (error) {
      setErrorMessage(
        error?.message || 'Could not load overview metrics from Firestore.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="loading-box">
        <Loader2 size={32} className="spin" color="#0284C7" />
        <span>Loading live Firestore analytics...</span>
      </div>
    );
  }

  const kpis = data?.kpis || {
    totalOrders: 0,
    totalCustomers: 0,
    totalDealers: 0,
    pendingDealers: 0,
    verifiedPaidRevenue: 0,
    paidOrdersCount: 0,
    pendingOrders: 0,
    pendingServiceBookings: 0,
    totalServiceBookings: 0,
  };

  const recentOrders = data?.recentOrders || [];
  const recentServices = data?.recentServices || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Overview & Analytics</h2>
          <p className="page-subtitle">
            Live metrics across Califnco customers, dealers, verified payments,
            orders, and service bookings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadOverview(true)}
          disabled={refreshing}
          className="btn btn-secondary"
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
        </button>
      </div>

      {errorMessage ? (
        <div className="alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {/* Six Live Firestore KPIs */}
      <div className="kpi-grid">
        <StatCard
          label="Total Orders"
          value={kpis.totalOrders}
          note="Customer + Dealer orders"
          icon={ShoppingBag}
          iconBg="#E0F2FE"
          iconColor="#0284C7"
        />

        <StatCard
          label="Total Customers"
          value={kpis.totalCustomers}
          note="Registered customer accounts"
          icon={Users}
          iconBg="#DBEAFE"
          iconColor="#1D4ED8"
        />

        <StatCard
          label="Total Dealers"
          value={kpis.totalDealers}
          note={`${kpis.pendingDealers} pending approval`}
          icon={Store}
          iconBg="#EDE9FE"
          iconColor="#6D28D9"
        />

        <StatCard
          label="Verified Paid Revenue"
          value={formatCurrency(kpis.verifiedPaidRevenue)}
          note={`From ${kpis.paidOrdersCount} server-verified paid order(s)`}
          icon={IndianRupee}
          iconBg="#ECFDF5"
          iconColor="#065F46"
        />

        <StatCard
          label="Pending Orders"
          value={kpis.pendingOrders}
          note="Awaiting admin confirmation"
          icon={Clock}
          iconBg="#FEF3C7"
          iconColor="#B45309"
        />

        <StatCard
          label="Pending Service Bookings"
          value={kpis.pendingServiceBookings}
          note={`Out of ${kpis.totalServiceBookings} total bookings`}
          icon={Wrench}
          iconBg="#CFFAFE"
          iconColor="#0E7490"
        />
      </div>

      {/* Recent Orders & Recent Service Bookings */}
      <div className="panels-grid">
        <section className="panel-card">
          <div className="panel-header">
            <h3 className="panel-title">Recent Orders</h3>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => onNavigate('orders')}
            >
              View All
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="empty-state">No orders placed in Firestore yet.</div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th>Fulfilment</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.orderId || order.id}>
                      <td>
                        <span className="mono-id">{order.orderId}</span>
                        <span className="sub-line">
                          {order.buyerName} ({order.orderType || 'customer'})
                        </span>
                        <span className="sub-line">
                          {formatDateTime(order.createdAt)}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatCurrency(order.amountPaid ?? order.totalAmount)}
                      </td>
                      <td>
                        <StatusBadge status={order.paymentStatus || 'pending'} />
                      </td>
                      <td>
                        <StatusBadge status={order.orderStatus || 'Pending'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <h3 className="panel-title">Recent Service Bookings</h3>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => onNavigate('services')}
            >
              View All
            </button>
          </div>

          {recentServices.length === 0 ? (
            <div className="empty-state">
              No service bookings submitted in Firestore yet.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Booking</th>
                    <th>Schedule</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentServices.map((booking) => (
                    <tr key={booking.bookingId || booking.id}>
                      <td>
                        <span className="mono-id">{booking.bookingId}</span>
                        <span className="sub-line" style={{ color: '#0F172A', fontWeight: 600 }}>
                          {booking.serviceType}
                        </span>
                        <span className="sub-line">
                          {booking.customerName} • {booking.phoneNumber}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong>{booking.serviceDate}</strong>
                        <span className="sub-line">{booking.timeSlot}</span>
                      </td>
                      <td>
                        <StatusBadge status={booking.status || 'Pending'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
