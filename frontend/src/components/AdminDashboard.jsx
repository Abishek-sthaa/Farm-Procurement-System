import { useCallback, useEffect, useState } from 'react';
import RecentActivityList from './admin/RecentActivityList';
import StatCard from './admin/StatCard';
import UserManagementTable from './admin/UserManagementTable';
import './AdminDashboard.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'User Management' },
  { id: 'farmers', label: 'Farmer Profiles' },
  { id: 'activity', label: 'Recent Activity' },
];

export default function AdminDashboard({ user, token, onLogout }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState('');
  const [selectedFarmerProfile, setSelectedFarmerProfile] = useState(null);
  const [loadingProfileDetail, setLoadingProfileDetail] = useState(false);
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
      credentials: 'include',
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
        credentials: 'include',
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

  async function handleViewFarmerProfile(farmerUser) {
    const fallback = farmerUser?.farmerProfile || {
      userId: farmerUser.id,
      businessName: farmerUser.businessName,
      status: farmerUser.status,
      fullName: farmerUser.fullName,
      email: farmerUser.email,
      phone: farmerUser.phone,
      profilePicture: '',
      province: farmerUser.address?.province || '',
      district: farmerUser.address?.district || '',
      municipality: farmerUser.address?.municipality || '',
      wardNumber: farmerUser.address?.wardNumber || '',
      toleVillage: farmerUser.address?.locality || '',
      citizenshipNumber: '',
      biography: '',
    };
    setSelectedFarmerProfile(fallback);
    setLoadingProfileDetail(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/farmers/${farmerUser.id}`, {
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.status === 401 || response.status === 403) {
        onLogout();
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.farmer) {
        setSelectedFarmerProfile(data.farmer);
      }
    } catch {
      // Fallback already populated from dashboard users list
    } finally {
      setLoadingProfileDetail(false);
    }
  }

  function handleNavSelect(sectionId) {
    setActiveSection(sectionId);
    setSidebarOpen(false);
  }

  const { stats, recentActivity, users, database } = dashboardData;
  const farmerProfiles = users
    .filter((item) => item.role === 'farmer')
    .map((item) => item.farmerProfile || {
      userId: item.id,
      businessName: item.businessName,
      status: item.status,
      fullName: item.fullName,
      email: item.email,
      phone: item.phone,
      profilePicture: '',
      province: item.address?.province || '',
      district: item.address?.district || '',
      municipality: item.address?.municipality || '',
      wardNumber: item.address?.wardNumber || '',
      toleVillage: item.address?.locality || '',
      citizenshipNumber: '',
      biography: '',
    });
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
                  onViewFarmerProfile={handleViewFarmerProfile}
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
                onViewFarmerProfile={handleViewFarmerProfile}
              />
            </section>
          )}

          {activeSection === 'farmers' && (
            <section className="fp-panel">
              <div className="fp-panel-header">
                <div>
                  <h2 className="fp-panel-title">Registered Farmer Profiles ({farmerProfiles.length})</h2>
                  <p className="fp-panel-sub">
                    Verified farmer profile records, Nepal addresses, and contact details
                  </p>
                </div>
              </div>
              {farmerProfiles.length === 0 ? (
                <div className="fp-empty-state">No registered farmers found yet.</div>
              ) : (
                <div className="fp-admin-farmer-grid">
                  {farmerProfiles.map((fp) => {
                    const userRecord = users.find((u) => u.id === fp.userId);
                    const fullAddr = [
                      fp.toleVillage,
                      fp.wardNumber ? `Ward ${fp.wardNumber}` : '',
                      fp.municipality,
                      fp.district,
                      fp.province,
                    ]
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <article key={fp.userId} className="fp-admin-farmer-card">
                        <div className="fp-admin-farmer-top">
                          {fp.profilePicture ? (
                            <img
                              src={`${API_BASE_URL}${fp.profilePicture}`}
                              alt={fp.fullName}
                              className="fp-admin-farmer-avatar"
                            />
                          ) : (
                            <div className="fp-admin-farmer-avatar-fallback" aria-hidden="true">
                              {(fp.fullName || 'F').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="fp-admin-farmer-head">
                            <div className="fp-cell-title">{fp.fullName}</div>
                            <div className="fp-cell-sub">{fp.businessName}</div>
                          </div>
                          <span className={`fp-status-badge is-${fp.status || 'active'}`}>
                            {fp.status || 'active'}
                          </span>
                        </div>
                        <div className="fp-admin-farmer-meta">
                          <div>{fp.email} · {fp.phone}</div>
                          <div>{fullAddr || 'Address not specified'}</div>
                          {fp.citizenshipNumber && (
                            <div>Citizenship No: {fp.citizenshipNumber}</div>
                          )}
                        </div>
                        {fp.biography && (
                          <p className="fp-admin-farmer-bio">{fp.biography}</p>
                        )}
                        <div className="fp-admin-farmer-footer">
                          <button
                            type="button"
                            className="fp-table-btn is-neutral"
                            onClick={() =>
                              handleViewFarmerProfile(
                                userRecord || { id: fp.userId, farmerProfile: fp }
                              )
                            }
                          >
                            Inspect Full Profile
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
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

      {selectedFarmerProfile && (
        <div
          className="fp-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fp-farmer-modal-title"
          onClick={() => setSelectedFarmerProfile(null)}
        >
          <div className="fp-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="fp-panel-header">
              <div>
                <div className="fp-eyebrow" style={{ marginBottom: '4px' }}>
                  FARMER PROFILE DETAILS
                </div>
                <h2 id="fp-farmer-modal-title" className="fp-panel-title">
                  {selectedFarmerProfile.fullName}
                </h2>
                <p className="fp-panel-sub">{selectedFarmerProfile.businessName}</p>
              </div>
              <button
                type="button"
                className="fp-outline-btn"
                onClick={() => setSelectedFarmerProfile(null)}
              >
                Close
              </button>
            </div>

            {loadingProfileDetail && (
              <p className="fp-panel-sub" style={{ marginBottom: '12px' }}>
                Refreshing latest profile details...
              </p>
            )}

            <div className="fp-profile-header-card">
              <div className="fp-profile-avatar-wrap">
                {selectedFarmerProfile.profilePicture ? (
                  <img
                    src={`${API_BASE_URL}${selectedFarmerProfile.profilePicture}`}
                    alt={selectedFarmerProfile.fullName}
                    className="fp-profile-avatar-img"
                  />
                ) : (
                  <div className="fp-profile-avatar-fallback" aria-hidden="true">
                    {(selectedFarmerProfile.fullName || 'F').slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="fp-profile-identity">
                <div className="fp-profile-name-row">
                  <span className="fp-role-pill">Farmer</span>
                  <span className={`fp-status-badge is-${selectedFarmerProfile.status || 'active'}`}>
                    {selectedFarmerProfile.status || 'active'}
                  </span>
                </div>
                <p className="fp-profile-meta" style={{ marginTop: '6px' }}>
                  {selectedFarmerProfile.email} · {selectedFarmerProfile.phone}
                </p>
              </div>
            </div>

            <div className="fp-portal-grid">
              <div className="fp-portal-item">
                <span className="fp-portal-label">Province</span>
                <span className="fp-portal-value">{selectedFarmerProfile.province || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">District</span>
                <span className="fp-portal-value">{selectedFarmerProfile.district || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Municipality</span>
                <span className="fp-portal-value">{selectedFarmerProfile.municipality || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Ward &amp; Tole / Village</span>
                <span className="fp-portal-value">
                  {[
                    selectedFarmerProfile.wardNumber ? `Ward ${selectedFarmerProfile.wardNumber}` : '',
                    selectedFarmerProfile.toleVillage,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
              <div className="fp-portal-item is-full">
                <span className="fp-portal-label">Citizenship Number</span>
                <span className="fp-portal-value">
                  {selectedFarmerProfile.citizenshipNumber || 'Not provided'}
                </span>
              </div>
              <div className="fp-portal-item is-full">
                <span className="fp-portal-label">Short Biography / Description</span>
                <span className="fp-portal-value fp-bio-text">
                  {selectedFarmerProfile.biography || 'No biography added yet.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
