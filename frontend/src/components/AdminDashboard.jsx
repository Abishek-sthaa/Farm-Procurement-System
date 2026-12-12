import { useCallback, useEffect, useState } from 'react';
import RecentActivityList from './admin/RecentActivityList';
import StatCard from './admin/StatCard';
import UserManagementTable from './admin/UserManagementTable';
import './AdminDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'User Management' },
  { id: 'activity', label: 'Recent Activity' },
];

export default function AdminDashboard({ user, token, onLogout }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState('');
  const [dashboardData, setDashboardData] = useState({
    database: { connected: false, state: 'unknown', database: null },
    stats: {
      totalUsers: 0,
      totalFarmers: 0,
      totalRestaurants: 0,
      totalAdmins: 0,
      activeUsers: 0,
      suspendedUsers: 0,
    },
    recentActivity: [],
    users: [],
  });

  const loadDashboardData = useCallback(async () => {
    const response = await fetch(`${API_BASE_URL}/api/admin/dashboard`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  }, [token]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { response, data } = await loadDashboardData();

      if (response.status === 401 || response.status === 403) {
        onLogout();
        return;
      }

      if (!response.ok) {
        setError(data.message || 'Unable to load dashboard data from the backend.');
        return;
      }

      setDashboardData(data);
    } catch {
      setError('Cannot reach the backend API. Make sure the backend server is running on port 5000.');
    } finally {
      setLoading(false);
    }
  }, [loadDashboardData, onLogout]);

  useEffect(() => {
    let cancelled = false;
    loadDashboardData()
      .then(({ response, data }) => {
        if (cancelled) return;
        if (response.status === 401 || response.status === 403) {
          onLogout();
          return;
        }
        if (!response.ok) {
          setError(data.message || 'Unable to load dashboard data from the backend.');
          return;
        }
        setDashboardData(data);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Cannot reach the backend API. Make sure the backend server is running on port 5000.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadDashboardData, onLogout]);

  async function handleToggleUserStatus(userId, nextStatus) {
    setUpdatingUserId(userId);
    setActionMessage('');
    setError('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.message || 'Failed to update account status.');
        return;
      }

      setActionMessage(data.message || 'User status updated.');
      await fetchDashboard();
    } catch {
      setError('Unable to reach the backend server while updating user status.');
    } finally {
      setUpdatingUserId('');
    }
  }

  function handleNavSelect(sectionId) {
    setActiveSection(sectionId);
    setSidebarOpen(false);
  }

  const { stats, recentActivity, users, database } = dashboardData;
  const activeNavLabel = NAV_ITEMS.find((item) => item.id === activeSection)?.label || 'Overview';

  return (
    <div className="fp-admin-shell">
      {sidebarOpen && (
        <div
          className="fp-admin-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`fp-admin-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="fp-admin-brand-row">
          <div>
            <div className="fp-admin-brand">FarmProcure</div>
            <div className="fp-admin-brand-sub">Admin Console</div>
          </div>
          <button
            type="button"
            className="fp-mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        <nav className="fp-admin-nav" aria-label="Admin sections">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`fp-admin-nav-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => handleNavSelect(item.id)}
              >
                <span>{item.label}</span>
                {item.id === 'users' && (
                  <span className="fp-nav-count">{stats.totalUsers}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="fp-admin-sidebar-footer">
          <div className="fp-admin-user-box">
            <div className="fp-admin-user-name">{user?.fullName || 'Administrator'}</div>
            <div className="fp-admin-user-email">{user?.email || ''}</div>
          </div>
          <button type="button" className="fp-admin-logout-btn" onClick={onLogout}>
            Log out
          </button>
        </div>
      </aside>

      <div className="fp-admin-workspace">
        <header className="fp-topbar">
          <div className="fp-topbar-left">
            <button
              type="button"
              className="fp-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              ☰
            </button>
            <div>
              <h1 className="fp-topbar-title">{activeNavLabel}</h1>
              <p className="fp-topbar-sub">Farm Procurement &amp; Multi-Farmer Order Matching</p>
            </div>
          </div>

          <div className="fp-topbar-right">
            <span className={`fp-db-pill ${database?.connected ? 'is-ok' : 'is-down'}`}>
              {database?.connected
                ? `MongoDB: ${database.database || 'Connected'}`
                : 'MongoDB: Disconnected'}
            </span>
            <button
              type="button"
              className="fp-outline-btn"
              onClick={fetchDashboard}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        <main className="fp-admin-content">
          {error && (
            <div className="fp-banner is-error fp-admin-alert" role="alert">
              <span>{error}</span>
              <button type="button" className="fp-alert-retry" onClick={fetchDashboard}>
                Retry
              </button>
            </div>
          )}

          {actionMessage && (
            <div className="fp-banner is-success fp-admin-alert" role="status">
              <span>{actionMessage}</span>
            </div>
          )}

          {activeSection === 'overview' && (
            <>
              <section className="fp-stats-grid" aria-label="Platform statistics">
                <StatCard
                  label="Total Registered Accounts"
                  value={loading ? '—' : stats.totalUsers}
                  hint="Stored in MongoDB Atlas"
                  tone="primary"
                />
                <StatCard
                  label="Registered Farmers"
                  value={loading ? '—' : stats.totalFarmers}
                  hint="Supply partners"
                />
                <StatCard
                  label="Registered Restaurants"
                  value={loading ? '—' : stats.totalRestaurants}
                  hint="Procurement buyers"
                />
                <StatCard
                  label="Active Accounts"
                  value={loading ? '—' : stats.activeUsers}
                  hint={`${stats.suspendedUsers} suspended`}
                />
              </section>

              <div className="fp-overview-grid">
                <section className="fp-panel">
                  <div className="fp-panel-header">
                    <div>
                      <h2 className="fp-panel-title">Recent Activity</h2>
                      <p className="fp-panel-sub">Latest persisted authentication and account events</p>
                    </div>
                    <button
                      type="button"
                      className="fp-link-btn"
                      onClick={() => handleNavSelect('activity')}
                    >
                      View all
                    </button>
                  </div>
                  <RecentActivityList activities={recentActivity.slice(0, 6)} loading={loading} />
                </section>

                <section className="fp-panel">
                  <div className="fp-panel-header">
                    <div>
                      <h2 className="fp-panel-title">Account Distribution</h2>
                      <p className="fp-panel-sub">Live breakdown from registered user records</p>
                    </div>
                  </div>
                  <div className="fp-breakdown-list">
                    <div className="fp-breakdown-row">
                      <span>Farmers</span>
                      <strong>{stats.totalFarmers}</strong>
                    </div>
                    <div className="fp-breakdown-row">
                      <span>Restaurants</span>
                      <strong>{stats.totalRestaurants}</strong>
                    </div>
                    <div className="fp-breakdown-row">
                      <span>Administrators</span>
                      <strong>{stats.totalAdmins}</strong>
                    </div>
                    <div className="fp-breakdown-row">
                      <span>Active vs Suspended</span>
                      <strong>
                        {stats.activeUsers} / {stats.suspendedUsers}
                      </strong>
                    </div>
                  </div>
                </section>
              </div>

              <section className="fp-panel">
                <div className="fp-panel-header">
                  <div>
                    <h2 className="fp-panel-title">Registered Accounts</h2>
                    <p className="fp-panel-sub">Search, filter, and manage user status</p>
                  </div>
                  <button
                    type="button"
                    className="fp-link-btn"
                    onClick={() => handleNavSelect('users')}
                  >
                    Open full view
                  </button>
                </div>
                <UserManagementTable
                  users={users}
                  currentUserId={user?.id}
                  updatingUserId={updatingUserId}
                  onToggleStatus={handleToggleUserStatus}
                />
              </section>
            </>
          )}

          {activeSection === 'users' && (
            <section className="fp-panel">
              <div className="fp-panel-header">
                <div>
                  <h2 className="fp-panel-title">All Registered Accounts ({users.length})</h2>
                  <p className="fp-panel-sub">
                    Real user records fetched from MongoDB Atlas
                  </p>
                </div>
              </div>
              <UserManagementTable
                users={users}
                currentUserId={user?.id}
                updatingUserId={updatingUserId}
                onToggleStatus={handleToggleUserStatus}
              />
            </section>
          )}

          {activeSection === 'activity' && (
            <section className="fp-panel">
              <div className="fp-panel-header">
                <div>
                  <h2 className="fp-panel-title">Activity Log ({recentActivity.length})</h2>
                  <p className="fp-panel-sub">
                    Recorded registrations, logins, and administrative status changes
                  </p>
                </div>
              </div>
              <RecentActivityList activities={recentActivity} loading={loading} />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
