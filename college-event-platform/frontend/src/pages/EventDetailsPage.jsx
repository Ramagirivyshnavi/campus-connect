import { useEffect, useState } from 'react'
import { eventsApi, registrationsApi } from '../api/client'
import {
  formatDateTime,
  getCategoryVisual,
  getEventAvailability,
  isEventStarted,
} from '../utils/format'

function EventDetailsPage({
  eventId,
  currentUser,
  onBack,
  onRequireLogin,
  onRegistrationChanged,
}) {
  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [imgFailed, setImgFailed] = useState(false)

  const refreshEvent = async () => {
    try {
      const data = await eventsApi.getById(eventId)
      setEvent(data)
    } catch (err) {
      setError(err.message || 'Unable to load event details.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    eventsApi
      .getById(eventId)
      .then((data) => {
        if (active) {
          setEvent(data)
          setError('')
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load event details.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [eventId, currentUser?.id])

  const handleRegister = async () => {
    if (!currentUser) {
      onRequireLogin(`/events/${eventId}`)
      return
    }
    setActionLoading(true)
    setFeedback(null)
    try {
      await registrationsApi.register(event.id)
      setFeedback({
        type: 'success',
        text: 'Registration confirmed! You can view or manage it under My Registrations.',
      })
      await refreshEvent()
      if (onRegistrationChanged) onRegistrationChanged()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setActionLoading(false)
    }
  }

  const handleCancel = async () => {
    if (!event?.myRegistrationId) return
    setActionLoading(true)
    setFeedback(null)
    try {
      await registrationsApi.cancel(event.myRegistrationId)
      setFeedback({
        type: 'success',
        text: 'Your registration has been cancelled.',
      })
      await refreshEvent()
      if (onRegistrationChanged) onRegistrationChanged()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <section className="page-section">
        <div className="state-box">Loading event details...</div>
      </section>
    )
  }

  if (error || !event) {
    return (
      <section className="page-section">
        <button type="button" className="text-back" onClick={onBack}>
          ← Back to Events
        </button>
        <div className="alert alert-error" role="alert">
          {error || 'Event not found.'}
        </div>
      </section>
    )
  }

  const visual = getCategoryVisual(event.category, event.title)
  const availability = getEventAvailability(event)
  const isStudent = !currentUser || currentUser.role?.toUpperCase() === 'STUDENT'
  const canCancel =
    event.alreadyRegistered &&
    event.myRegistrationId &&
    event.status?.toUpperCase() !== 'CANCELLED' &&
    !isEventStarted(event)

  return (
    <section className="page-section">
      <button type="button" className="text-back" onClick={onBack}>
        ← Back to Explore Events
      </button>

      <div className="detail-card">
        <div className={`detail-banner ${visual.tone}`}>
          {event.bannerUrl && !imgFailed && (
            <img
              src={event.bannerUrl}
              alt={event.title}
              className="detail-banner-img"
              onError={() => setImgFailed(true)}
            />
          )}
          <div className="detail-banner-content">
            <div className="banner-badges">
              <span className="category-pill">{visual.label}</span>
              <span className={`status-badge ${availability.tone}`}>
                {availability.label}
              </span>
              {event.collegeName && (
                <span className="category-pill">{event.collegeName}</span>
              )}
            </div>
            <h1>{event.title}</h1>
            <p className="detail-organiser">
              Organised by {event.organiserName || 'Campus Organiser'}
            </p>
          </div>
          {(!event.bannerUrl || imgFailed) && (
            <span className="detail-emoji" aria-hidden="true">
              {visual.emoji}
            </span>
          )}
        </div>

        <div className="detail-body">
          <div className="detail-main">
            <h2>About this event</h2>
            <p className="detail-description">
              {event.description || 'No detailed description provided.'}
            </p>

            {feedback && (
              <div
                className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
                role="status"
                aria-live="polite"
              >
                {feedback.text}
              </div>
            )}
          </div>

          <aside className="detail-sidebar">
            <div className="meta-box">
              <div className="meta-row">
                <strong>Date & Time</strong>
                <span>{formatDateTime(event.eventDate)}</span>
              </div>
              <div className="meta-row">
                <strong>Venue</strong>
                <span>{event.venue}</span>
              </div>
              <div className="meta-row">
                <strong>Registration Deadline</strong>
                <span>
                  {event.registrationDeadline
                    ? formatDateTime(event.registrationDeadline)
                    : 'Until event start'}
                </span>
              </div>
              <div className="meta-row">
                <strong>Availability</strong>
                <span>
                  {event.remainingCapacity} / {event.capacity} spots left ({event.registeredCount} registered)
                </span>
              </div>
              <div className="meta-row">
                <strong>Status</strong>
                <span>{event.status}</span>
              </div>
            </div>

            {isStudent && (
              <div className="detail-actions">
                {event.alreadyRegistered ? (
                  <>
                    <div className="alert alert-success">
                      ✓ You are registered for this event.
                    </div>
                    {canCancel ? (
                      <button
                        type="button"
                        className="btn-danger full-width"
                        disabled={actionLoading}
                        onClick={handleCancel}
                      >
                        {actionLoading ? 'Cancelling...' : 'Cancel Registration'}
                      </button>
                    ) : (
                      <p className="muted-note">
                        Cancellation is unavailable after the event starts or if cancelled.
                      </p>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn-primary full-width btn-lg"
                    disabled={actionLoading || !availability.canRegister}
                    onClick={handleRegister}
                  >
                    {actionLoading
                      ? 'Registering...'
                      : availability.canRegister
                        ? currentUser
                          ? 'Confirm Registration →'
                          : 'Log in to Register →'
                        : availability.reason}
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  )
}

export default EventDetailsPage
