import { useMemo, useState } from 'react';

function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-NP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function UserManagementTable({
  users = [],
  currentUserId = '',
  updatingUserId = '',
  onToggleStatus = () => {},
  onViewFarmerProfile = null,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false;
      if (statusFilter !== 'all' && user.status !== statusFilter) return false;
      if (!query) return true;
      return (
        user.fullName?.toLowerCase().includes(query) ||
        user.businessName?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query) ||
        user.address?.district?.toLowerCase().includes(query)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  return (
    <div className="fp-users-wrap">
      <div className="fp-table-controls">
        <input
          type="search"
          className="fp-input fp-search-input"
          placeholder="Search by name, business, email, or district..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search registered users"
        />

        <div className="fp-filter-group">
          <select
            className="fp-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            <option value="farmer">Farmers</option>
            <option value="restaurant">Restaurants</option>
            <option value="admin">Admins</option>
          </select>

          <select
            className="fp-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      {filteredUsers.length === 0 ? (
        <div className="fp-empty-state">
          {users.length === 0
            ? 'No registered accounts found in the database yet.'
            : 'No accounts match the selected search or filters.'}
        </div>
      ) : (
        <div className="fp-table-scroll">
          <table className="fp-table">
            <thead>
              <tr>
                <th>Account / Business</th>
                <th>Role</th>
                <th>Contact</th>
                <th>Location</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => {
                const isSelf = user.id === currentUserId;
                const isUpdating = updatingUserId === user.id;
                const nextStatus = user.status === 'active' ? 'suspended' : 'active';
                const location = [user.address?.district, user.address?.province]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <tr key={user.id}>
                    <td>
                      <div className="fp-cell-title">{user.businessName}</div>
                      <div className="fp-cell-sub">{user.fullName}</div>
                    </td>
                    <td>
                      <span className={`fp-role-pill is-${user.role}`}>{user.role}</span>
                    </td>
                    <td>
                      <div className="fp-cell-title">{user.email}</div>
                      <div className="fp-cell-sub">{user.phone}</div>
                    </td>
                    <td>{location || '—'}</td>
                    <td>
                      <span className={`fp-status-badge is-${user.status}`}>
                        {user.status}
                      </span>
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>
                      <div className="fp-table-actions">
                        {user.role === 'farmer' && onViewFarmerProfile && (
                          <button
                            type="button"
                            className="fp-table-btn is-neutral"
                            onClick={() => onViewFarmerProfile(user)}
                          >
                            View Profile
                          </button>
                        )}
                        {isSelf ? (
                          <span className="fp-cell-sub">Current admin</span>
                        ) : (
                          <button
                            type="button"
                            className={`fp-table-btn ${
                              user.status === 'active' ? 'is-warn' : 'is-restore'
                            }`}
                            disabled={isUpdating}
                            onClick={() => onToggleStatus(user.id, nextStatus)}
                          >
                            {isUpdating
                              ? 'Updating...'
                              : user.status === 'active'
                              ? 'Suspend'
                              : 'Activate'}
                          </button>
                        )}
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
  );
}
