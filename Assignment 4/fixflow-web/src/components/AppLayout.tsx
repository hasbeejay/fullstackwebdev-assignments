import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatRoleLabel, getInitials } from '../utils/format';

const PAGE_TITLES: Array<{ match: (path: string) => boolean; title: string }> = [
  { match: (p) => p === '/dashboard', title: 'Operations Dashboard' },
  { match: (p) => p === '/requests/new', title: 'New Maintenance Request' },
  { match: (p) => /^\/requests\/\d+/.test(p), title: 'Request Details' },
  { match: (p) => p.startsWith('/requests'), title: 'Service Requests' },
  { match: (p) => p.startsWith('/categories'), title: 'Maintenance Categories' },
  { match: (p) => p.startsWith('/reports'), title: 'Technician Performance' },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const pageTitle =
    PAGE_TITLES.find((item) => item.match(location.pathname))?.title ??
    'FixFlow';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Wrench size={18} />
          </div>
          <div className="brand-text">
            <span className="brand-title">FixFlow</span>
            <span className="brand-sub">Campus Dispatch</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-btn"
            style={{ marginLeft: 'auto', color: '#94a3b8' }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="nav-list" onClick={() => setSidebarOpen(false)}>
          <NavLink
            to="/dashboard"
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <LayoutDashboard size={17} />
            Dashboard
          </NavLink>

          <NavLink
            to="/requests"
            end
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <ClipboardList size={17} />
            Service Requests
          </NavLink>

          {user?.role === 'REQUESTER' && (
            <NavLink
              to="/requests/new"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Plus size={17} />
              Submit Request
            </NavLink>
          )}

          {user?.role === 'DISPATCHER' && (
            <>
              <div className="nav-section-label" style={{ marginTop: 18 }}>
                Dispatch Admin
              </div>
              <NavLink
                to="/categories"
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''}`
                }
              >
                <FolderKanban size={17} />
                Categories
              </NavLink>
              <NavLink
                to="/reports"
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''}`
                }
              >
                <BarChart3 size={17} />
                Technician Reports
              </NavLink>
            </>
          )}
        </nav>

        {user && (
          <div className="sidebar-footer">
            <div className="user-pill">
              <div className="user-avatar">{getInitials(user.fullName)}</div>
              <div className="user-meta">
                <div className="user-name">{user.fullName}</div>
                <div className="user-role">{formatRoleLabel(user.role)}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn-ghost"
              style={{
                width: '100%',
                justifyContent: 'flex-start',
                color: '#cbd5e1',
              }}
            >
              <LogOut size={16} />
              Sign Out
            </button>
          </div>
        )}
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={17} />
            </button>
            <h1 className="topbar-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            {user?.role === 'REQUESTER' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate('/requests/new')}
              >
                <Plus size={15} />
                New Request
              </button>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
