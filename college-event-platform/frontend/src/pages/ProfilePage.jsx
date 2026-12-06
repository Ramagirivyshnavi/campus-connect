import { useEffect, useState } from 'react'
import { authApi } from '../api/client'
import { formatDateTime, getRoleDisplayName } from '../utils/format'

function ProfilePage({ currentUser, onNavigate, onProfileUpdated, onLogout }) {
  const userId = currentUser?.id
  const [profile, setProfile] = useState(currentUser)
  const [name, setName] = useState(currentUser?.name || '')
  const [loading, setLoading] = useState(Boolean(userId))

  const [savingProfile, setSavingProfile] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState(null)

  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    authApi
      .getMe()
      .then((data) => {
        if (!active) return
        setProfile(data)
        setName(data.name || '')
      })
      .catch((err) => {
        if (active) {
          setProfileFeedback({ type: 'error', text: err.message })
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId])

  const handleProfileSave = async (e) => {
    e.preventDefault()
    if (!name.trim()) {
      setProfileFeedback({ type: 'error', text: 'Full name is required.' })
      return
    }
    setSavingProfile(true)
    setProfileFeedback(null)

    try {
      const updated = await authApi.updateMe({ name: name.trim() })
      setProfile(updated)
      setName(updated.name || '')
      setProfileFeedback({
        type: 'success',
        text: 'Profile information updated successfully.',
      })
      if (onProfileUpdated) {
        onProfileUpdated(updated)
      }
    } catch (err) {
      setProfileFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingProfile(false)
    }
  }

  const openPasswordForm = () => {
    setPasswordFeedback(null)
    setShowPasswordForm(true)
  }

  const cancelPasswordForm = () => {
    setShowPasswordForm(false)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordFeedback(null)
  }

  const handlePasswordSave = async (e) => {
    e.preventDefault()
    setPasswordFeedback(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'All password fields are required.',
      })
      return
    }

    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password must be at least 8 characters.',
      })
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      })
      return
    }

    setSavingPassword(true)
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setShowPasswordForm(false)
      setPasswordFeedback({
        type: 'success',
        text: 'Your password has been updated.',
      })
    } catch (err) {
      setPasswordFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingPassword(false)
    }
  }

  if (!currentUser) {
    return (
      <section className="page-section narrow-section">
        <div className="state-box">
          <h2>Sign in to view your profile</h2>
          <p>Log in to view and manage your CampusConnect account details.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('/login')}
          >
            Go to Login
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="page-section narrow-section">
      <div className="page-header-simple">
        <span className="section-label">Account Settings</span>
        <h1>Profile</h1>
        <p>View your institution details, update your name, or manage your password.</p>
      </div>

      {loading ? (
        <div className="state-box">Loading profile information...</div>
      ) : (
        <div className="profile-stack">
          <div className="panel-card">
            <div className="panel-section-head">
              <h2>Profile Information</h2>
              <p className="muted-note">
                Email, college, and role are managed by your institution administrator.
              </p>
            </div>

            <dl className="profile-summary-grid">
              <div className="profile-summary-item">
                <dt>Email Address</dt>
                <dd>{profile?.email || '—'}</dd>
              </div>
              <div className="profile-summary-item">
                <dt>Account Role</dt>
                <dd>{getRoleDisplayName(profile?.role)}</dd>
              </div>
              {profile?.department && (
                <div className="profile-summary-item">
                  <dt>Department</dt>
                  <dd>{profile.department}</dd>
                </div>
              )}
              <div className="profile-summary-item">
                <dt>College</dt>
                <dd>{profile?.collegeName || 'Platform Administration'}</dd>
              </div>
              {profile?.createdAt && (
                <div className="profile-summary-item">
                  <dt>Member Since</dt>
                  <dd>{formatDateTime(profile.createdAt)}</dd>
                </div>
              )}
            </dl>

            <form className="stack-form" onSubmit={handleProfileSave}>
              <div className="field-group">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>

              {profileFeedback && (
                <div
                  className={`alert ${
                    profileFeedback.type === 'error' ? 'alert-error' : 'alert-success'
                  }`}
                  role="status"
                  aria-live="polite"
                >
                  {profileFeedback.text}
                </div>
              )}

              <div className="form-actions-row">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={savingProfile}
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <div>
                <h2>Password &amp; Security</h2>
                <p className="muted-note">
                  Update your password regularly to keep your account secure.
                </p>
              </div>

              {!showPasswordForm && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={openPasswordForm}
                >
                  Change Password
                </button>
              )}
            </div>

            {passwordFeedback && (
              <div
                className={`alert ${
                  passwordFeedback.type === 'error' ? 'alert-error' : 'alert-success'
                }`}
                role="status"
                aria-live="polite"
              >
                {passwordFeedback.text}
              </div>
            )}

            {showPasswordForm && (
              <form className="stack-form" onSubmit={handlePasswordSave}>
                <div className="field-group">
                  <label htmlFor="profile-cur-pass">Current Password</label>
                  <input
                    id="profile-cur-pass"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>

                <div className="form-grid-2">
                  <div className="field-group">
                    <label htmlFor="profile-new-pass">New Password</label>
                    <input
                      id="profile-new-pass"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      required
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="profile-confirm-pass">Confirm New Password</label>
                    <input
                      id="profile-confirm-pass"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Re-enter new password"
                      required
                    />
                  </div>
                </div>

                <div className="form-actions-row">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={savingPassword}
                  >
                    {savingPassword ? 'Updating Password...' : 'Save Password'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={savingPassword}
                    onClick={cancelPasswordForm}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="panel-card session-footer-card">
            <div>
              <h2>Session</h2>
              <p className="muted-note">
                Sign out of CampusConnect on this browser and revoke your active token.
              </p>
            </div>
            <button type="button" className="btn-danger" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export default ProfilePage
