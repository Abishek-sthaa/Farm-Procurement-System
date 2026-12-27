function formatTimestamp(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-NP', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const ACTION_LABELS = {
  USER_REGISTERED: 'Registration',
  USER_LOGGED_IN: 'Sign in',
  USER_LOGGED_OUT: 'Sign out',
  USER_STATUS_UPDATED: 'Status change',
  FARMER_PROFILE_UPDATED: 'Profile update',
};

export default function RecentActivityList({ activities = [], loading = false }) {
  if (loading) {
    return <div className="fp-empty-state">Loading recent database activity...</div>;
  }

  if (!activities.length) {
    return (
      <div className="fp-empty-state">
        No recorded activity yet. Registrations and sign-ins will appear here automatically.
      </div>
    );
  }

  return (
    <ul className="fp-activity-list">
      {activities.map((item) => (
        <li key={item.id} className="fp-activity-item">
          <div className="fp-activity-main">
            <div className="fp-activity-top">
              <span className="fp-activity-badge">
                {ACTION_LABELS[item.action] || item.action}
              </span>
              <span className="fp-role-pill">{item.actorRole}</span>
            </div>
            <p className="fp-activity-desc">{item.description}</p>
            <span className="fp-activity-meta">{item.actorEmail}</span>
          </div>
          <time className="fp-activity-time" dateTime={item.createdAt}>
            {formatTimestamp(item.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
