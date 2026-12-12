import { useState } from 'react';
import farmImage from '../assets/nepal-farm.jpg';
import './RegisterPage.css';
import './LoginPage.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function validateLogin(values) {
  const errors = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Email is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  return errors;
}

export default function LoginPage({
  onNavigate = () => {},
  onLoginSuccess = () => {},
  initialNotice = '',
}) {
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState(
    initialNotice ? { type: 'success', text: initialNotice } : null
  );

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));

    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (statusBanner) {
      setStatusBanner(null);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateLogin(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusBanner({
        type: 'error',
        text: 'Please correct the highlighted fields before signing in.',
      });
      return;
    }

    setIsSubmitting(true);
    setStatusBanner(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setErrors((prev) => ({ ...prev, ...data.errors }));
        }
        setStatusBanner({
          type: 'error',
          text: data.message || 'Unable to log in. Please verify your credentials.',
        });
        return;
      }

      onLoginSuccess({
        token: data.token,
        user: data.user,
      });
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Unable to reach the backend server. Please verify the API server is running on port 5000.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fp-auth-shell">
      <aside className="fp-sidebar" aria-label="FarmProcure overview">
        <div className="fp-sidebar-inner">
          <div className="fp-brand">FarmProcure</div>

          <h1 className="fp-hero-title">
            Connecting Farmers.
            <br />
            Supplying
            <br />
            Restaurants.
          </h1>

          <p className="fp-hero-subtitle">
            Fresh produce. Local relationships.
            <br />
            A simpler way to procure in Nepal.
          </p>

          <figure className="fp-sidebar-media">
            <img
              src={farmImage}
              alt="Nepali farmer harvesting fresh green vegetables on terraced hills"
            />
          </figure>

          <p className="fp-sidebar-caption">
            From local farms to restaurant kitchens.
            <br />
            Sign in to manage orders, supply, or platform operations.
          </p>

          <button
            type="button"
            className="fp-back-btn"
            onClick={() => onNavigate('/register')}
          >
            Create a new account
          </button>
        </div>
      </aside>

      <main className="fp-main fp-login-main">
        <div className="fp-form-container fp-login-container">
          <div className="fp-eyebrow">ACCOUNT ACCESS</div>
          <h2 className="fp-page-title">Log in to FarmProcure</h2>
          <p className="fp-page-subtitle">
            Enter your registered email and password to access your account.
          </p>

          {statusBanner && (
            <div
              className={`fp-banner ${
                statusBanner.type === 'error' ? 'is-error' : 'is-success'
              }`}
              role="status"
            >
              {statusBanner.text}
            </div>
          )}

          <form className="fp-form" onSubmit={handleSubmit} noValidate>
            <div className="fp-login-card">
              <div className="fp-field">
                <label className="fp-label" htmlFor="fp-login-email">
                  Email address
                </label>
                <input
                  id="fp-login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={values.email}
                  onChange={handleChange}
                  className={`fp-input ${errors.email ? 'has-error' : ''}`}
                  required
                />
                {errors.email && (
                  <span className="fp-field-error">{errors.email}</span>
                )}
              </div>

              <div className="fp-field">
                <label className="fp-label" htmlFor="fp-login-password">
                  Password
                </label>
                <div className="fp-input-wrap">
                  <input
                    id="fp-login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••••"
                    value={values.password}
                    onChange={handleChange}
                    className={`fp-input has-toggle ${errors.password ? 'has-error' : ''}`}
                    required
                  />
                  <button
                    type="button"
                    className="fp-toggle-pw"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                {errors.password && (
                  <span className="fp-field-error">{errors.password}</span>
                )}
              </div>
            </div>

            <div className="fp-actions fp-login-actions">
              <button
                type="submit"
                className="fp-submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Signing in...' : 'Log in'}
              </button>

              <button
                type="button"
                className="fp-secondary-btn"
                onClick={() => onNavigate('/register')}
              >
                New to FarmProcure? Register an account
              </button>
            </div>
          </form>

          <footer className="fp-footer">
            © 2026 FarmProcure · Nepal · Asia/Kathmandu
          </footer>
        </div>
      </main>
    </div>
  );
}
