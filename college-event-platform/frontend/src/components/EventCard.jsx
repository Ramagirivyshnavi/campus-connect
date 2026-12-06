import { useState } from 'react'
import {
  formatDateTime,
  getCategoryVisual,
  getEventAvailability,
} from '../utils/format'

function EventCard({
  event,
  currentUser,
  onViewDetails,
  onRegister,
  registeringId,
  feedback,
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const visual = getCategoryVisual(event.category, event.title)
  const availability = getEventAvailability(event)
  const isStudent = !currentUser || currentUser.role?.toUpperCase() === 'STUDENT'
  const isRegistered = Boolean(event.alreadyRegistered)
  const showBannerImg = Boolean(event.bannerUrl && !imgFailed)

  return (
    <article className="event-card">
      <div className={`event-banner ${visual.tone}`}>
        {showBannerImg && (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="event-banner-img"
            onError={() => setImgFailed(true)}
          />
        )}
        <div className="event-banner-overlay">
          <div className="banner-badges">
            <span className="category-pill">{visual.label}</span>
            <span className={`status-badge ${availability.tone}`}>
              {availability.label}
            </span>
          </div>
        </div>
      </div>

      <div className="event-info">
        {event.collegeName && (
          <span className="college-chip">{event.collegeName}</span>
        )}

        <h3>{event.title}</h3>

        <p className="event-description">
          {event.description || 'Join us for an upcoming campus event.'}
        </p>

        <div className="event-meta">
          <div className="event-detail">
            <span className="meta-label">Date:</span>
            <span>{formatDateTime(event.eventDate)}</span>
          </div>
          <div className="event-detail">
            <span className="meta-label">Venue:</span>
            <span>{event.venue || 'Venue to be announced'}</span>
          </div>
          {event.registrationDeadline && (
            <div className="event-detail">
              <span className="meta-label">Deadline:</span>
              <span>{formatDateTime(event.registrationDeadline)}</span>
            </div>
          )}
          <div className="event-detail">
            <span className="meta-label">Seats:</span>
            <span>
              {event.remainingCapacity} of {event.capacity} available
            </span>
          </div>
        </div>

        <div className={`card-actions ${!isStudent ? 'single' : ''}`}>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onViewDetails(event.id)}
          >
            View Details
          </button>

          {isStudent && (
            <button
              type="button"
              className={isRegistered ? 'btn-success-muted' : 'btn-primary'}
              disabled={
                registeringId === event.id ||
                isRegistered ||
                !availability.canRegister
              }
              onClick={() => onRegister(event)}
            >
              {isRegistered
                ? '✓ Registered'
                : registeringId === event.id
                  ? 'Registering...'
                  : availability.canRegister
                    ? 'Register →'
                    : availability.reason}
            </button>
          )}
        </div>

        {feedback && (
          <p
            className={`inline-feedback ${feedback.type === 'error' ? 'error' : 'success'}`}
            role="status"
            aria-live="polite"
          >
            {feedback.text}
          </p>
        )}
      </div>
    </article>
  )
}

export default EventCard
