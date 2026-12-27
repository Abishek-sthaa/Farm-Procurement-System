import { useEffect, useRef, useState } from 'react';
import {
  ALL_NEPAL_DISTRICTS,
  NEPAL_DISTRICTS_BY_PROVINCE,
  NEPAL_PROVINCES,
} from '../data/nepalLocations';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 3 * 1024 * 1024;

function getInitials(name) {
  const parts = String(name || 'F')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildFormFromProfile(profile, fallbackUser) {
  const address = fallbackUser?.address || {};
  return {
    fullName: profile?.fullName || fallbackUser?.fullName || '',
    email: profile?.email || fallbackUser?.email || '',
    phone: profile?.phone || fallbackUser?.phone || '',
    province: profile?.province || address.province || '',
    district: profile?.district || address.district || '',
    municipality: profile?.municipality || address.municipality || '',
    wardNumber:
      profile?.wardNumber !== undefined && profile?.wardNumber !== null
        ? String(profile.wardNumber)
        : address.wardNumber
        ? String(address.wardNumber)
        : '',
    toleVillage: profile?.toleVillage || address.locality || '',
    citizenshipNumber: profile?.citizenshipNumber || '',
    biography: profile?.biography || '',
  };
}

function validateProfileForm(values) {
  const errors = {};
  if (!values.fullName.trim()) errors.fullName = 'Full name is required.';
  else if (values.fullName.trim().length > 100) {
    errors.fullName = 'Full name must not exceed 100 characters.';
  }

  const email = values.email.trim();
  if (!email) errors.email = 'Email address is required.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  const cleanedPhone = values.phone.replace(/[\s-]/g, '');
  if (!cleanedPhone) errors.phone = 'Phone number is required.';
  else if (!/^(?:\+?977)?(?:9[6-8]\d{8}|0\d{7,8})$/.test(cleanedPhone)) {
    errors.phone = 'Use a valid Nepal number (e.g. +977 9841234567).';
  }

  if (!values.province.trim()) errors.province = 'Province is required.';
  if (!values.district.trim()) errors.district = 'District is required.';
  if (!values.municipality.trim()) errors.municipality = 'Municipality is required.';

  const wardTrimmed = values.wardNumber.trim();
  if (!wardTrimmed) errors.wardNumber = 'Ward number is required.';
  else if (!/^\d+$/.test(wardTrimmed) || Number(wardTrimmed) < 1 || Number(wardTrimmed) > 35) {
    errors.wardNumber = 'Ward number must be between 1 and 35.';
  }

  if (!values.toleVillage.trim()) errors.toleVillage = 'Tole / Village is required.';

  const citizenship = values.citizenshipNumber.trim();
  if (citizenship && (citizenship.length > 30 || !/^[A-Za-z0-9/-]{3,30}$/.test(citizenship))) {
    errors.citizenshipNumber =
      'Citizenship number must be 3–30 characters (letters, numbers, hyphens, or slashes).';
  }

  if (values.biography.trim().length > 1000) {
    errors.biography = 'Biography must not exceed 1000 characters.';
  }

  return errors;
}

export default function FarmerProfileSection({
  user,
  token,
  onSessionExpired = () => {},
  onUserUpdated = () => {},
}) {
  const [profile, setProfile] = useState(null);
  const [formValues, setFormValues] = useState(() => buildFormFromProfile(null, user));
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);
  const [banner, setBanner] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE_URL}/api/farmer/profile`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (response) => {
        if (cancelled) return;
        const data = await response.json().catch(() => ({}));

        if (response.status === 401 || response.status === 403) {
          onSessionExpired(data.message || 'Your session has expired. Please log in again.');
          return;
        }

        if (!response.ok) {
          setBanner({ type: 'error', text: data.message || 'Unable to load farmer profile.' });
          return;
        }

        if (data.profile) {
          setProfile(data.profile);
          setFormValues(buildFormFromProfile(data.profile, data.user || user));
        }
        if (data.user) {
          onUserUpdated(data.user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBanner({
            type: 'error',
            text: 'Unable to connect to the backend server to load your profile.',
          });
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
  }, [token, user, onSessionExpired, onUserUpdated]);

  const districtOptions =
    NEPAL_DISTRICTS_BY_PROVINCE[formValues.province.trim()] || ALL_NEPAL_DISTRICTS;

  function handleFieldChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (banner) setBanner(null);
  }

  function handleStartEdit() {
    setFormValues(buildFormFromProfile(profile, user));
    setErrors({});
    setBanner(null);
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setFormValues(buildFormFromProfile(profile, user));
    setErrors({});
    setBanner(null);
    setIsEditing(false);
  }

  async function handleProfilePictureChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setBanner({
        type: 'error',
        text: 'Please choose a JPG, PNG, WEBP, or GIF image file.',
      });
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setBanner({
        type: 'error',
        text: 'Profile picture must be 3 MB or smaller.',
      });
      return;
    }

    setIsUploadingPicture(true);
    setBanner(null);

    try {
      const formData = new FormData();
      formData.append('profilePicture', file);

      const response = await fetch(`${API_BASE_URL}/api/farmer/profile/picture`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        onSessionExpired(data.message || 'Your session has expired. Please log in again.');
        return;
      }

      if (!response.ok) {
        setBanner({
          type: 'error',
          text: data.message || 'Failed to upload profile picture.',
        });
        return;
      }

      if (data.profile) {
        setProfile(data.profile);
      }
      setBanner({
        type: 'success',
        text: data.message || 'Profile picture updated successfully.',
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Unable to upload profile picture. Check your connection and try again.',
      });
    } finally {
      setIsUploadingPicture(false);
    }
  }

  async function handleSaveProfile(event) {
    event.preventDefault();

    const validationErrors = validateProfileForm(formValues);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setBanner({
        type: 'error',
        text: 'Please correct the highlighted fields before saving.',
      });
      return;
    }

    setIsSaving(true);
    setBanner(null);

    const payload = {
      fullName: formValues.fullName.trim(),
      email: formValues.email.trim().toLowerCase(),
      phone: formValues.phone.trim(),
      province: formValues.province.trim(),
      district: formValues.district.trim(),
      municipality: formValues.municipality.trim(),
      wardNumber: Number(formValues.wardNumber.trim()),
      toleVillage: formValues.toleVillage.trim(),
      citizenshipNumber: formValues.citizenshipNumber.trim(),
      biography: formValues.biography.trim(),
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/farmer/profile`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401 || response.status === 403) {
        onSessionExpired(data.message || 'Your session has expired. Please log in again.');
        return;
      }

      if (!response.ok) {
        if (data.errors && typeof data.errors === 'object') {
          setErrors(data.errors);
        }
        setBanner({
          type: 'error',
          text: data.message || 'Unable to update farmer profile.',
        });
        return;
      }

      if (data.profile) {
        setProfile(data.profile);
        setFormValues(buildFormFromProfile(data.profile, data.user || user));
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setIsEditing(false);
      setErrors({});
      setBanner({
        type: 'success',
        text: data.message || 'Farmer profile saved successfully.',
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Unable to reach the backend server while saving your profile.',
      });
    } finally {
      setIsSaving(false);
    }
  }

  const displayedProfile = profile || buildFormFromProfile(null, user);
  const pictureSrc = profile?.profilePicture
    ? `${API_BASE_URL}${profile.profilePicture}`
    : '';

  const addressSummary = [
    displayedProfile.toleVillage,
    displayedProfile.wardNumber ? `Ward ${displayedProfile.wardNumber}` : '',
    displayedProfile.municipality,
    displayedProfile.district,
    displayedProfile.province,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <section className="fp-panel fp-profile-panel" aria-label="Farmer Profile Management">
      <div className="fp-panel-header">
        <div>
          <div className="fp-eyebrow" style={{ marginBottom: '6px' }}>
            FARMER PROFILE
          </div>
          <h2 className="fp-panel-title">Personal &amp; Farm Profile</h2>
          <p className="fp-panel-sub">
            Manage your contact information, Nepal farm address, and farmer bio.
          </p>
        </div>

        {!loading && !isEditing && (
          <button type="button" className="fp-outline-btn" onClick={handleStartEdit}>
            Edit Profile
          </button>
        )}
      </div>

      {banner && (
        <div
          className={`fp-banner ${banner.type === 'error' ? 'is-error' : 'is-success'}`}
          role="status"
        >
          {banner.text}
        </div>
      )}

      {loading ? (
        <div className="fp-empty-state">Loading your farmer profile...</div>
      ) : (
        <>
          <div className="fp-profile-header-card">
            <div className="fp-profile-avatar-wrap">
              {pictureSrc ? (
                <img
                  src={pictureSrc}
                  alt={`${displayedProfile.fullName} profile`}
                  className="fp-profile-avatar-img"
                />
              ) : (
                <div className="fp-profile-avatar-fallback" aria-hidden="true">
                  {getInitials(displayedProfile.fullName)}
                </div>
              )}
            </div>

            <div className="fp-profile-identity">
              <div className="fp-profile-name-row">
                <h3 className="fp-profile-name">{displayedProfile.fullName}</h3>
                <span className="fp-role-pill">Farmer</span>
                <span className={`fp-status-badge is-${user?.status || 'active'}`}>
                  {user?.status || 'active'}
                </span>
              </div>
              <p className="fp-profile-farm">{user?.businessName}</p>
              <p className="fp-profile-meta">
                {displayedProfile.email} · {displayedProfile.phone}
              </p>
            </div>

            <div className="fp-profile-photo-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleProfilePictureChange}
                className="fp-sr-only"
                aria-label="Upload profile picture"
              />
              <button
                type="button"
                className="fp-outline-btn"
                disabled={isUploadingPicture}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploadingPicture
                  ? 'Uploading...'
                  : pictureSrc
                  ? 'Change Photo'
                  : 'Upload Photo'}
              </button>
              <span className="fp-photo-hint">JPG, PNG, WEBP, GIF (max 3 MB)</span>
            </div>
          </div>

          {!isEditing ? (
            <div className="fp-portal-grid">
              <div className="fp-portal-item">
                <span className="fp-portal-label">Full Name</span>
                <span className="fp-portal-value">{displayedProfile.fullName || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Email Address</span>
                <span className="fp-portal-value">{displayedProfile.email || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Phone Number</span>
                <span className="fp-portal-value">{displayedProfile.phone || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Citizenship Number</span>
                <span className="fp-portal-value">
                  {displayedProfile.citizenshipNumber || 'Not provided'}
                </span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Province</span>
                <span className="fp-portal-value">{displayedProfile.province || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">District</span>
                <span className="fp-portal-value">{displayedProfile.district || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Municipality</span>
                <span className="fp-portal-value">{displayedProfile.municipality || '—'}</span>
              </div>
              <div className="fp-portal-item">
                <span className="fp-portal-label">Ward &amp; Tole / Village</span>
                <span className="fp-portal-value">
                  {[
                    displayedProfile.wardNumber ? `Ward ${displayedProfile.wardNumber}` : '',
                    displayedProfile.toleVillage,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
              <div className="fp-portal-item is-full">
                <span className="fp-portal-label">Full Nepal Address</span>
                <span className="fp-portal-value">{addressSummary || 'Not specified'}</span>
              </div>
              <div className="fp-portal-item is-full">
                <span className="fp-portal-label">Short Biography / Description</span>
                <span className="fp-portal-value fp-bio-text">
                  {displayedProfile.biography || 'No biography added yet.'}
                </span>
              </div>
            </div>
          ) : (
            <form className="fp-form fp-profile-form" onSubmit={handleSaveProfile} noValidate>
              <div className="fp-grid-2">
                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-fullName">
                    Full Name
                  </label>
                  <input
                    id="fp-prof-fullName"
                    name="fullName"
                    type="text"
                    value={formValues.fullName}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.fullName ? 'has-error' : ''}`}
                    required
                  />
                  {errors.fullName && (
                    <span className="fp-field-error">{errors.fullName}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-email">
                    Email Address
                  </label>
                  <input
                    id="fp-prof-email"
                    name="email"
                    type="email"
                    value={formValues.email}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.email ? 'has-error' : ''}`}
                    required
                  />
                  {errors.email && <span className="fp-field-error">{errors.email}</span>}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-phone">
                    Phone Number
                  </label>
                  <input
                    id="fp-prof-phone"
                    name="phone"
                    type="tel"
                    placeholder="+977 9841234567"
                    value={formValues.phone}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.phone ? 'has-error' : ''}`}
                    required
                  />
                  {errors.phone && <span className="fp-field-error">{errors.phone}</span>}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-citizenship">
                    Citizenship Number (optional)
                  </label>
                  <input
                    id="fp-prof-citizenship"
                    name="citizenshipNumber"
                    type="text"
                    placeholder="e.g. 27-01-75-01234"
                    value={formValues.citizenshipNumber}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.citizenshipNumber ? 'has-error' : ''}`}
                  />
                  {errors.citizenshipNumber && (
                    <span className="fp-field-error">{errors.citizenshipNumber}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-province">
                    Province
                  </label>
                  <input
                    id="fp-prof-province"
                    name="province"
                    type="text"
                    list="fp-prof-nepal-provinces"
                    value={formValues.province}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.province ? 'has-error' : ''}`}
                    required
                  />
                  <datalist id="fp-prof-nepal-provinces">
                    {NEPAL_PROVINCES.map((prov) => (
                      <option key={prov} value={prov} />
                    ))}
                  </datalist>
                  {errors.province && (
                    <span className="fp-field-error">{errors.province}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-district">
                    District
                  </label>
                  <input
                    id="fp-prof-district"
                    name="district"
                    type="text"
                    list="fp-prof-nepal-districts"
                    value={formValues.district}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.district ? 'has-error' : ''}`}
                    required
                  />
                  <datalist id="fp-prof-nepal-districts">
                    {districtOptions.map((dist) => (
                      <option key={dist} value={dist} />
                    ))}
                  </datalist>
                  {errors.district && (
                    <span className="fp-field-error">{errors.district}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-municipality">
                    Municipality
                  </label>
                  <input
                    id="fp-prof-municipality"
                    name="municipality"
                    type="text"
                    value={formValues.municipality}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.municipality ? 'has-error' : ''}`}
                    required
                  />
                  {errors.municipality && (
                    <span className="fp-field-error">{errors.municipality}</span>
                  )}
                </div>

                <div className="fp-field">
                  <label className="fp-label" htmlFor="fp-prof-ward">
                    Ward Number
                  </label>
                  <input
                    id="fp-prof-ward"
                    name="wardNumber"
                    type="text"
                    inputMode="numeric"
                    value={formValues.wardNumber}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.wardNumber ? 'has-error' : ''}`}
                    required
                  />
                  {errors.wardNumber && (
                    <span className="fp-field-error">{errors.wardNumber}</span>
                  )}
                </div>

                <div className="fp-field is-full">
                  <label className="fp-label" htmlFor="fp-prof-tole">
                    Tole / Village
                  </label>
                  <input
                    id="fp-prof-tole"
                    name="toleVillage"
                    type="text"
                    placeholder="e.g. Dhaneswor Tole"
                    value={formValues.toleVillage}
                    onChange={handleFieldChange}
                    className={`fp-input ${errors.toleVillage ? 'has-error' : ''}`}
                    required
                  />
                  {errors.toleVillage && (
                    <span className="fp-field-error">{errors.toleVillage}</span>
                  )}
                </div>

                <div className="fp-field is-full">
                  <label className="fp-label" htmlFor="fp-prof-bio">
                    Short Biography / Description
                  </label>
                  <textarea
                    id="fp-prof-bio"
                    name="biography"
                    rows={4}
                    maxLength={1000}
                    placeholder="Tell restaurants about your farm, growing practices, and seasonal produce..."
                    value={formValues.biography}
                    onChange={handleFieldChange}
                    className={`fp-textarea ${errors.biography ? 'has-error' : ''}`}
                  />
                  <div className="fp-field-meta-row">
                    {errors.biography ? (
                      <span className="fp-field-error">{errors.biography}</span>
                    ) : (
                      <span className="fp-field-hint">
                        Optional description visible to procurement administrators.
                      </span>
                    )}
                    <span className="fp-field-hint">
                      {formValues.biography.length}/1000
                    </span>
                  </div>
                </div>
              </div>

              <div className="fp-profile-form-actions">
                <button
                  type="submit"
                  className="fp-submit-btn fp-inline-submit"
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving profile...' : 'Save Profile'}
                </button>
                <button
                  type="button"
                  className="fp-outline-btn"
                  disabled={isSaving}
                  onClick={handleCancelEdit}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
