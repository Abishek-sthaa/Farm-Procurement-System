import { useEffect, useRef, useState } from 'react';
import farmImage from '../assets/nepal-farm.jpg';
import {
  ALL_NEPAL_DISTRICTS,
  NEPAL_DISTRICTS_BY_PROVINCE,
  NEPAL_PROVINCES,
} from '../data/nepalLocations';
import './RegisterPage.css';

const ROLE_CONFIG = {
  farmer: {
    tabLabel: 'Farmer',
    pageTitle: 'Register as a farmer',
    submitLabel: 'Create farmer account',
    addressSectionTitle: 'Farm address',
    accountFields: [
      {
        name: 'fullName',
        label: 'Full name',
        placeholder: 'Sita Tamang',
        type: 'text',
        autoComplete: 'name',
      },
      {
        name: 'businessName',
        label: 'Farm name',
        placeholder: 'Tamang Fresh Farm',
        type: 'text',
        autoComplete: 'organization',
      },
      {
        name: 'email',
        label: 'Email',
        placeholder: 'sita.tamang@example.com',
        type: 'email',
        autoComplete: 'email',
      },
      {
        name: 'phone',
        label: 'Nepalese phone number',
        placeholder: '+977 9841234567',
        type: 'tel',
        autoComplete: 'tel',
      },
    ],
    addressPlaceholders: {
      province: 'Bagmati Province',
      district: 'Kavrepalanchok',
      municipality: 'Panchkhal Municipality',
      wardNumber: '7',
      localityLabel: 'Farm address / locality',
      localityPlaceholder: 'Dhaneswor Road',
    },
  },
  restaurant: {
    tabLabel: 'Restaurant',
    pageTitle: 'Register as a restaurant',
    submitLabel: 'Create restaurant account',
    addressSectionTitle: 'Restaurant address',
    accountFields: [
      {
        name: 'businessName',
        label: 'Restaurant name',
        placeholder: 'Himalayan Kitchen',
        type: 'text',
        autoComplete: 'organization',
      },
      {
        name: 'fullName',
        label: "Owner's name",
        placeholder: 'Prakash Shrestha',
        type: 'text',
        autoComplete: 'name',
      },
      {
        name: 'email',
        label: 'Email',
        placeholder: 'prakash.shrestha@example.com',
        type: 'email',
        autoComplete: 'email',
      },
      {
        name: 'phone',
        label: 'Nepalese phone number',
        placeholder: '+977 9841234567',
        type: 'tel',
        autoComplete: 'tel',
      },
    ],
    addressPlaceholders: {
      province: 'Bagmati Province',
      district: 'Lalitpur',
      municipality: 'Lalitpur Metropolitan City',
      wardNumber: '3',
      localityLabel: 'Restaurant address / locality',
      localityPlaceholder: 'Pulchowk',
    },
  },
};

const INITIAL_FORM_VALUES = {
  fullName: '',
  businessName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  province: '',
  district: '',
  municipality: '',
  wardNumber: '',
  locality: '',
};

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function validateRegistration(values, role) {
  const errors = {};
  const isFarmer = role === 'farmer';

  if (!values.fullName.trim()) {
    errors.fullName = isFarmer ? 'Full name is required.' : "Owner's name is required.";
  }

  if (!values.businessName.trim()) {
    errors.businessName = isFarmer ? 'Farm name is required.' : 'Restaurant name is required.';
  }

  const email = values.email.trim();
  if (!email) {
    errors.email = 'Email is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const cleanedPhone = values.phone.replace(/[\s-]/g, '');
  if (!cleanedPhone) {
    errors.phone = 'Nepalese phone number is required.';
  } else if (!/^(?:\+?977)?(?:9[6-8]\d{8}|0\d{7,8})$/.test(cleanedPhone)) {
    errors.phone = 'Use a valid Nepal number (e.g. +977 9841234567).';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Use at least 8 characters.';
  } else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = 'Include at least one letter and one number.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!values.province.trim()) {
    errors.province = 'Province is required.';
  }

  if (!values.district.trim()) {
    errors.district = 'District is required.';
  }

  if (!values.municipality.trim()) {
    errors.municipality = 'Municipality / rural municipality is required.';
  }

  const wardTrimmed = values.wardNumber.trim();
  if (!wardTrimmed) {
    errors.wardNumber = 'Ward number is required.';
  } else if (!/^\d+$/.test(wardTrimmed) || Number(wardTrimmed) < 1 || Number(wardTrimmed) > 35) {
    errors.wardNumber = 'Enter a valid ward number (1–35).';
  }

  if (!values.locality.trim()) {
    errors.locality = isFarmer
      ? 'Farm address / locality is required.'
      : 'Restaurant address / locality is required.';
  }

  return errors;
}

export default function RegisterPage({ onNavigate = () => {} }) {
  const [role, setRole] = useState('farmer');
  const [values, setValues] = useState(INITIAL_FORM_VALUES);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const config = ROLE_CONFIG[role];
  const districtOptions =
    NEPAL_DISTRICTS_BY_PROVINCE[values.province.trim()] || ALL_NEPAL_DISTRICTS;

  function handleRoleChange(nextRole) {
    if (nextRole === role) return;
    setRole(nextRole);
    setErrors({});
    setStatusBanner(null);
  }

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

    const validationErrors = validateRegistration(values, role);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusBanner({
        type: 'error',
        text: 'Please review the highlighted fields before continuing.',
      });
      return;
    }

    setIsSubmitting(true);
    setStatusBanner(null);

    const payload = {
      role,
      fullName: values.fullName.trim(),
      businessName: values.businessName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
      password: values.password,
      confirmPassword: values.confirmPassword,
      address: {
        province: values.province.trim(),
        district: values.district.trim(),
        municipality: values.municipality.trim(),
        wardNumber: Number(values.wardNumber.trim()),
        locality: values.locality.trim(),
      },
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setErrors((prev) => ({ ...prev, ...data.errors }));
        }
        setStatusBanner({
          type: 'error',
          text: data.message || 'Unable to register account. Please try again.',
        });
        return;
      }

      const successMessage =
        data.message ||
        `${config.tabLabel} account created for ${payload.businessName} (${payload.email}).`;

      setStatusBanner({
        type: 'success',
        text: `${successMessage} Redirecting to login...`,
      });
      setValues(INITIAL_FORM_VALUES);
      setErrors({});
      redirectTimerRef.current = setTimeout(() => {
        onNavigate('/login', {
          notice: `${successMessage} You can now log in.`,
        });
      }, 1200);
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Unable to reach the backend server. Please verify the API server is running on port 5000.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleBackToWebsite() {
    onNavigate('/login');
  }

  function handleLoginRedirect() {
    onNavigate('/login');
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
            Farmers prepare and deliver every order.
          </p>

          <button
            type="button"
            className="fp-back-btn"
            onClick={handleBackToWebsite}
          >
            Back to website
          </button>
        </div>
      </aside>

      <main className="fp-main">
        <div className="fp-form-container">
          <div className="fp-eyebrow">CREATE YOUR ACCOUNT</div>
          <h2 className="fp-page-title">{config.pageTitle}</h2>
          <p className="fp-page-subtitle">
            Enter your details to join Nepal&apos;s local procurement network.
          </p>

          <div className="fp-role-tabs" role="tablist" aria-label="Account role">
            {Object.entries(ROLE_CONFIG).map(([key, roleItem]) => {
              const isActive = role === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`fp-role-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleRoleChange(key)}
                >
                  {roleItem.tabLabel}
                </button>
              );
            })}
          </div>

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
            <section className="fp-section">
              <h3 className="fp-section-title">Account information</h3>

              <div className="fp-grid-2">
                {config.accountFields.map((field) => (
                  <div key={`${role}-${field.name}`} className="fp-field">
                    <label className="fp-label" htmlFor={`fp-${field.name}`}>
                      {field.label}
                    </label>
                    <input
                      id={`fp-${field.name}`}
                      name={field.name}
                      type={field.type}
                      autoComplete={field.autoComplete}
                      placeholder={field.placeholder}
                      value={values[field.name]}
                      onChange={handleChange}
                      className={`fp-input ${errors[field.name] ? 'has-error' : ''}`}
                      required
                    />
                    {errors[field.name] && (
                      <span className="fp-field-error">{errors[field.name]}</span>
                    )}
                  </div>
                ))}

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-password">
                    Password
                  </label>
                  <div className="fp-input-wrap">
                    <input
                      id="fp-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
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
                  {errors.password ? (
                    <span className="fp-field-error">{errors.password}</span>
                  ) : (
                    <span className="fp-field-hint">
                      Use at least 8 characters with letters and numbers.
                    </span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-confirmPassword">
                    Confirm password
                  </label>
                  <div className="fp-input-wrap">
                    <input
                      id="fp-confirmPassword"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="••••••••••"
                      value={values.confirmPassword}
                      onChange={handleChange}
                      className={`fp-input has-toggle ${
                        errors.confirmPassword ? 'has-error' : ''
                      }`}
                      required
                    />
                    <button
                      type="button"
                      className="fp-toggle-pw"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                    >
                      {showConfirmPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <span className="fp-field-error">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>
            </section>

            <section className="fp-section">
              <h3 className="fp-section-title">{config.addressSectionTitle}</h3>

              <div className="fp-grid-2">
                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-province">
                    Province
                  </label>
                  <input
                    id="fp-province"
                    name="province"
                    type="text"
                    list="fp-nepal-provinces"
                    placeholder={config.addressPlaceholders.province}
                    value={values.province}
                    onChange={handleChange}
                    className={`fp-input ${errors.province ? 'has-error' : ''}`}
                    required
                  />
                  <datalist id="fp-nepal-provinces">
                    {NEPAL_PROVINCES.map((province) => (
                      <option key={province} value={province} />
                    ))}
                  </datalist>
                  {errors.province && (
                    <span className="fp-field-error">{errors.province}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-district">
                    District
                  </label>
                  <input
                    id="fp-district"
                    name="district"
                    type="text"
                    list="fp-nepal-districts"
                    placeholder={config.addressPlaceholders.district}
                    value={values.district}
                    onChange={handleChange}
                    className={`fp-input ${errors.district ? 'has-error' : ''}`}
                    required
                  />
                  <datalist id="fp-nepal-districts">
                    {districtOptions.map((district) => (
                      <option key={district} value={district} />
                    ))}
                  </datalist>
                  {errors.district && (
                    <span className="fp-field-error">{errors.district}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-municipality">
                    Municipality / rural municipality
                  </label>
                  <input
                    id="fp-municipality"
                    name="municipality"
                    type="text"
                    placeholder={config.addressPlaceholders.municipality}
                    value={values.municipality}
                    onChange={handleChange}
                    className={`fp-input ${errors.municipality ? 'has-error' : ''}`}
                    required
                  />
                  {errors.municipality && (
                    <span className="fp-field-error">{errors.municipality}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-wardNumber">
                    Ward number
                  </label>
                  <input
                    id="fp-wardNumber"
                    name="wardNumber"
                    type="text"
                    inputMode="numeric"
                    placeholder={config.addressPlaceholders.wardNumber}
                    value={values.wardNumber}
                    onChange={handleChange}
                    className={`fp-input ${errors.wardNumber ? 'has-error' : ''}`}
                    required
                  />
                  {errors.wardNumber && (
                    <span className="fp-field-error">{errors.wardNumber}</span>
                  )}
                </div>

                <div className="fp-field is-full">
                  <label className="fp-label" htmlFor="fp-locality">
                    {config.addressPlaceholders.localityLabel}
                  </label>
                  <input
                    id="fp-locality"
                    name="locality"
                    type="text"
                    placeholder={config.addressPlaceholders.localityPlaceholder}
                    value={values.locality}
                    onChange={handleChange}
                    className={`fp-input ${errors.locality ? 'has-error' : ''}`}
                    required
                  />
                  {errors.locality && (
                    <span className="fp-field-error">{errors.locality}</span>
                  )}
                </div>
              </div>
            </section>

            <p className="fp-required-note">
              All fields are required. Check that your delivery address is complete.
            </p>

            <div className="fp-actions">
              <button
                type="submit"
                className="fp-submit-btn"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Creating account...' : config.submitLabel}
              </button>

              <button
                type="button"
                className="fp-secondary-btn"
                onClick={handleLoginRedirect}
              >
                Already registered? Log in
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
