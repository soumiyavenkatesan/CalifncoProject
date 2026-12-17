import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import Layout from './components/Layout';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import DealersPage from './pages/DealersPage';
import LoginPage from './pages/LoginPage';
import OrdersPage from './pages/OrdersPage';
import OverviewPage from './pages/OverviewPage';
import ProductsPage from './pages/ProductsPage';
import ServicesPage from './pages/ServicesPage';

function AdminPortalShell() {
  const { adminUser, initializing } = useAdminAuth();
  const [activePage, setActivePage] = useState('overview');

  if (initializing) {
    return (
      <div className="center-page">
        <div
          className="login-card"
          style={{ textAlign: 'center', padding: '40px 28px' }}
        >
          <Loader2
            size={36}
            className="spin"
            color="#0284C7"
            style={{ margin: '0 auto 12px' }}
          />
          <h2 style={{ margin: '0 0 6px', color: '#0A2540' }}>
            Califnco Admin Console
          </h2>
          <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>
            Verifying Firebase session & Firestore admin access...
          </p>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return <LoginPage />;
  }

  return (
    <Layout activePage={activePage} onNavigate={setActivePage}>
      {activePage === 'overview' ? (
        <OverviewPage onNavigate={setActivePage} />
      ) : activePage === 'products' ? (
        <ProductsPage />
      ) : activePage === 'dealers' ? (
        <DealersPage />
      ) : activePage === 'orders' ? (
        <OrdersPage />
      ) : (
        <ServicesPage />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminPortalShell />
    </AdminAuthProvider>
  );
}
