import { useState } from 'react'
import { authApi } from '../api/client'

function FirstLoginSetupPage({ currentUser, onCompleted, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFeedback(null)

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({ type: 'error', text: 'All password fields are required.' })
      return
    }
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', text: 'New password must be at least 8 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'New password and confirmation do not match.' })
      return
    }

    setSaving(true)
    try {
      await authApi.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      })
      if (onCompleted) {
        onCompleted()
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <span className="eyebrow">TEACHER ACCOUNT SETUP</span>
        <h2>Set your permanent password</h2>
        <p className="auth-subtitle">
          Welcome, {currentUser?.name}. Because your teacher organiser account was
          provisioned with a temporary password, please set a personal password
          before accessing the Organiser Dashboard.
        </p>

        <form className="stack-form" onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="setup-cur-pass">Temporary Password</label>
            <input
              id="setup-cur-pass"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="setup-new-pass">New Password</label>
            <input
              id="setup-new-pass"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="setup-confirm-pass">Confirm New Password</label>
            <input
              id="setup-confirm-pass"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              required
            />
          </div>

          {feedback && (
            <div
              className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
              role="status"
              aria-live="polite"
            >
              {feedback.text}
            </div>
          )}

          <div className="form-actions-row">
            <button type="submit" className="btn-primary full-width" disabled={saving}>
              {saving ? 'Completing Setup...' : 'Save Password & Continue'}
            </button>
          </div>
        </form>

        <p className="auth-switch">
          Need to switch accounts?{' '}
          <button type="button" className="link-button" onClick={onLogout}>
            Logout
          </button>
        </p>
      </div>
    </section>
  )
}

export default FirstLoginSetupPage
