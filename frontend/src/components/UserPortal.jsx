import FarmerProfileSection from './FarmerProfileSection';
import './AdminDashboard.css';

export default function UserPortal({ user, token, onLogout, onUserUpdated }) {
  if (!user) return null;

  const isFarmer = user.role === 'farmer';
  const address = user.address || {};
  const locationParts = [
    address.locality,
    address.wardNumber ? `Ward ${address.wardNumber}` : '',
    address.municipality,
    address.district,
    address.province,
  ].filter(Boolean);

  return (
    <div className="fp-portal-shell">
      <header className="fp-topbar">
        <div className="fp-topbar-left">
          <span className="fp-portal-brand">FarmProcure</span>
          <span className="fp-role-pill">{user.role}</span>
        </div>
        <button type="button" className="fp-outline-btn" onClick={() => onLogout()}>
          Log out
        </button>
      </header>

      <main className="fp-portal-main">
        <section className="fp-panel">
          <div className="fp-eyebrow">
            {isFarmer ? 'FARMER DASHBOARD' : 'AUTHENTICATED ACCOUNT'}
          </div>
          <h1 className="fp-page-title">Welcome, {user.fullName}</h1>
          <p className="fp-page-subtitle">
            You are signed in as a verified <strong>{user.role}</strong> account ({user.businessName}).
          </p>

          <div className="fp-portal-grid">
            <div className="fp-portal-item">
              <span className="fp-portal-label">Business / Farm Name</span>
              <span className="fp-portal-value">{user.businessName}</span>
            </div>
            <div className="fp-portal-item">
              <span className="fp-portal-label">Email</span>
              <span className="fp-portal-value">{user.email}</span>
            </div>
            <div className="fp-portal-item">
              <span className="fp-portal-label">Phone</span>
              <span className="fp-portal-value">{user.phone}</span>
            </div>
            <div className="fp-portal-item">
              <span className="fp-portal-label">Account Status</span>
              <span className={`fp-status-badge is-${user.status || 'active'}`}>
                {user.status || 'active'}
              </span>
            </div>
            <div className="fp-portal-item is-full">
              <span className="fp-portal-label">Registered Address</span>
              <span className="fp-portal-value">
                {locationParts.length > 0 ? locationParts.join(', ') : 'Not specified'}
              </span>
            </div>
          </div>
        </section>

        {isFarmer && (
          <FarmerProfileSection
            user={user}
            token={token}
            onSessionExpired={(msg) => onLogout(msg)}
            onUserUpdated={onUserUpdated}
          />
        )}
      </main>
    </div>
  );
}
