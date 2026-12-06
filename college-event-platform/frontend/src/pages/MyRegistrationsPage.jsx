import { useEffect, useState } from 'react'
import { registrationsApi } from '../api/client'
import { formatDateTime } from '../utils/format'

function MyRegistrationsPage({
  currentUser,
  onNavigate,
  onRegistrationChanged,
}) {
  const isStudent = currentUser?.role?.toUpperCase() === 'STUDENT'
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(isStudent)
  const [error, setError] = useState('')
  const [cancellingId, setCancellingId] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [filter, setFilter] = useState('ALL')

  const refreshRegistrations = async () => {
    setError('')
    try {
      const data = await registrationsApi.myRegistrations()
      setRegistrations(data)
    } catch (err) {
      setError(err.message || 'Unable to load your registrations.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isStudent) return
    let active = true
    registrationsApi
      .myRegistrations()
      .then((data) => {
        if (active) setRegistrations(data)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load your registrations.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [currentUser?.id, isStudent])

  const handleCancel = async (registration) => {
    setCancellingId(registration.id)
    setFeedback(null)
    try {
      await registrationsApi.cancel(registration.id)
      setFeedback({
        type: 'success',
        text: `Cancelled registration for "${registration.eventTitle}".`,
      })
      await refreshRegistrations()
      if (onRegistrationChanged) onRegistrationChanged()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setCancellingId(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="page-section">
        <div className="state-box">
          <h2>Sign in to view your registrations</h2>
          <p>Log in with your student account to track and manage your registered events.</p>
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

  if (currentUser.role?.toUpperCase() !== 'STUDENT') {
    return (
      <section className="page-section">
        <div className="alert alert-error">
          My Registrations is available for student accounts only.
        </div>
      </section>
    )
  }

  const filtered = registrations.filter((reg) => {
    if (filter === 'ALL') return true
    return (reg.status || '').toUpperCase() === filter
  })

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">STUDENT DASHBOARD</span>
          <h1>My Registrations</h1>
          <p>View your confirmed registrations or cancel before an event begins.</p>
        </div>
        <button
          type="button"
          className="btn-outline"
          onClick={() => onNavigate('/events')}
        >
          Browse More Events
        </button>
      </div>

      <div className="tab-pills">
        {['ALL', 'REGISTERED', 'CANCELLED'].map((tab) => (
          <button
            key={tab}
            type="button"
            className={`tab-pill ${filter === tab ? 'active' : ''}`}
            onClick={() => setFilter(tab)}
          >
            {tab === 'ALL'
              ? `All (${registrations.length})`
              : tab === 'REGISTERED'
                ? `Active (${registrations.filter((r) => r.status === 'REGISTERED').length})`
                : `Cancelled (${registrations.filter((r) => r.status === 'CANCELLED').length})`}
          </button>
        ))}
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

      {loading && <div className="state-box">Loading your registrations...</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="state-box">
          <p>You do not have any registrations in this view yet.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('/events')}
          >
            Explore Events →
          </button>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="registration-list">
          {filtered.map((reg) => (
            <article className="registration-card" key={reg.id}>
              <div className="reg-card-main">
                <div className="banner-badges">
                  <span
                    className={`status-badge ${
                      reg.status === 'REGISTERED' ? 'badge-success' : 'badge-muted'
                    }`}
                  >
                    {reg.status}
                  </span>
                  {reg.eventStatus && (
                    <span className="category-pill">Event: {reg.eventStatus}</span>
                  )}
                  {reg.collegeName && (
                    <span className="college-chip">{reg.collegeName}</span>
                  )}
                </div>

                <h3>{reg.eventTitle}</h3>

                <div className="reg-meta">
                  <span>📅 {formatDateTime(reg.eventDate)}</span>
                  <span>📍 {reg.eventVenue}</span>
                  <span>🕒 Registered on {formatDateTime(reg.registrationDate)}</span>
                </div>
              </div>

              <div className="reg-card-actions">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => onNavigate(`/events/${reg.eventId}`)}
                >
                  Event Details
                </button>
                {reg.status === 'REGISTERED' && (
                  <button
                    type="button"
                    className="btn-danger"
                    disabled={!reg.canCancel || cancellingId === reg.id}
                    onClick={() => handleCancel(reg)}
                    title={
                      reg.canCancel
                        ? 'Cancel this registration'
                        : 'Cannot cancel once the event has started or been cancelled'
                    }
                  >
                    {cancellingId === reg.id
                      ? 'Cancelling...'
                      : reg.canCancel
                        ? 'Cancel Registration'
                        : 'Cancellation Closed'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default MyRegistrationsPage
