import React, { useState } from 'react';
import {
  Droplets,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export const ADMIN_NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'dealers', label: 'Dealers', icon: Store },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'services', label: 'Services', icon: Wrench },
];

export default function Layout({ activePage, onNavigate, children }) {
  const { adminUser, adminProfile, logout } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectPage = (pageId) => {
    onNavigate(pageId);
    setDrawerOpen(false);
  };

  const displayName = adminProfile?.fullName || 'Califnco Admin';
  const displayEmail = adminUser?.email || adminProfile?.email || '';

  return (
    <div className="app-shell">
      {/* Mobile Backdrop */}
      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
      />

      {/* Desktop Fixed Sidebar / Mobile Slide-Over Drawer */}
      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <Droplets size={22} />
          </div>
          <div>
            <h1 className="sidebar-title">Califnco</h1>
            <p className="sidebar-subtitle">Admin Console</p>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Admin navigation">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                className={`nav-item ${active ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-profile-box">
            <p className="admin-name">{displayName}</p>
            <p className="admin-email" title={displayEmail}>
              {displayEmail}
            </p>
          </div>

          <button type="button" onClick={logout} className="logout-btn">
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        {/* Mobile Top Bar */}
        <header className="mobile-topbar">
          <div className="mobile-topbar-left">
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className="menu-toggle-btn"
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
            >
              {drawerOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Droplets size={20} color="#E0F2FE" />
            <strong style={{ fontSize: 16 }}>Califnco Admin</strong>
          </div>

          <button
            type="button"
            onClick={logout}
            className="menu-toggle-btn"
            aria-label="Sign out"
            style={{ gap: 6, padding: '7px 10px', fontSize: 12.5, fontWeight: 700 }}
          >
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </header>

        <main className="content-container">{children}</main>
      </div>
    </div>
  );
}
