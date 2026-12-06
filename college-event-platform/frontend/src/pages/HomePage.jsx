import { useMemo, useState } from 'react'
import EventCard from '../components/EventCard'
import {
  CATEGORY_CARDS,
  getEventAvailability,
  isTeacherRole,
  matchesCategory,
} from '../utils/format'

function HomePage({
  currentUser,
  events,
  colleges,
  loading,
  error,
  onRetry,
  onNavigate,
  onViewDetails,
  onRegister,
  registeringId,
  feedbackMap,
}) {
  const role = (currentUser?.role || '').toUpperCase()
  const [mountTime] = useState(() => Date.now())

  const upcomingEvents = useMemo(() => {
    return events
      .filter((ev) => !ev.eventDate || new Date(ev.eventDate).getTime() >= mountTime)
      .slice(0, 3)
  }, [events, mountTime])

  const featuredEvents = useMemo(() => {
    const openEvents = events.filter((ev) => getEventAvailability(ev).canRegister)
    const upcomingIds = new Set(upcomingEvents.map((ev) => ev.id))
    const distinct = openEvents.filter((ev) => !upcomingIds.has(ev.id))
    return (distinct.length > 0 ? distinct : openEvents).slice(0, 3)
  }, [events, upcomingEvents])

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-content">
            <span className="eyebrow">YOUR CAMPUS, YOUR COMMUNITY</span>
            <h1>
              Discover campus events.
              <br />
              Register in seconds.
            </h1>
            <p>
              CampusConnect brings college fests, hackathons, workshops,
              seminars, cultural nights, and sports tournaments into one
              organised, multi-college platform.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="btn-primary btn-lg"
                onClick={() => onNavigate('/events')}
              >
                Explore Events →
              </button>

              {(!currentUser || role === 'STUDENT') && (
                <button
                  type="button"
                  className="btn-hero-secondary btn-lg"
                  onClick={() => onNavigate('/my-registrations')}
                >
                  My Registrations
                </button>
              )}

              {isTeacherRole(role) && (
                <button
                  type="button"
                  className="btn-hero-secondary btn-lg"
                  onClick={() => onNavigate('/organiser')}
                >
                  Organiser Dashboard
                </button>
              )}

              {role === 'ADMIN' && (
                <button
                  type="button"
                  className="btn-hero-secondary btn-lg"
                  onClick={() => onNavigate('/admin')}
                >
                  Admin Portal
                </button>
              )}
            </div>
          </div>

          <div className="hero-summary-card">
            <div className="hero-stat-row">
              <div>
                <span className="hero-stat-label">Published Events</span>
                <strong>{loading ? '—' : events.length}</strong>
              </div>
              <div>
                <span className="hero-stat-label">Participating Colleges</span>
                <strong>{colleges.length || '—'}</strong>
              </div>
            </div>
            <ul className="hero-checklist">
              <li>Verified student &amp; college-code access</li>
              <li>Real-time seat availability &amp; deadlines</li>
              <li>Instant registration &amp; cancellation</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">EVENT CATEGORIES</span>
            <h2>Browse by interest</h2>
            <p>Jump straight to the type of campus experience you are looking for.</p>
          </div>
        </div>

        <div className="category-grid">
          {CATEGORY_CARDS.map((cat) => {
            const count = events.filter((ev) => matchesCategory(ev.category, cat.name)).length
            return (
              <button
                key={cat.name}
                type="button"
                className="category-card"
                onClick={() =>
                  onNavigate(`/events?category=${encodeURIComponent(cat.name)}`)
                }
              >
                <div className="category-card-body">
                  <div className="category-card-top">
                    <strong>{cat.name}</strong>
                    <span className="category-count-badge">{count}</span>
                  </div>
                  <p>{cat.description}</p>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="page-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">UPCOMING EVENTS</span>
            <h2>
              {currentUser?.collegeName
                ? `Coming up at ${currentUser.collegeName}`
                : 'Upcoming campus events'}
            </h2>
            <p>Soonest scheduled events fetched live from the platform database.</p>
          </div>
          <button
            type="button"
            className="btn-outline"
            onClick={() => onNavigate('/events')}
          >
            View All Events ({events.length})
          </button>
        </div>

        {loading && (
          <div className="state-box">Loading upcoming events from server...</div>
        )}

        {error && (
          <div className="state-box error-state" role="alert">
            <p>{error}</p>
            <button type="button" className="btn-primary" onClick={onRetry}>
              Retry Connection
            </button>
          </div>
        )}

        {!loading && !error && upcomingEvents.length === 0 && (
          <div className="state-box">
            <h3>No upcoming events published yet</h3>
            <p>
              {isTeacherRole(role)
                ? 'Create and publish your first event from the Organiser Dashboard.'
                : 'New events published by your college organisers will appear here.'}
            </p>
            {isTeacherRole(role) ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => onNavigate('/organiser/create')}
              >
                Create Event
              </button>
            ) : (
              <button
                type="button"
                className="btn-outline"
                onClick={() => onNavigate('/events')}
              >
                Explore Events
              </button>
            )}
          </div>
        )}

        {!loading && !error && upcomingEvents.length > 0 && (
          <div className="event-grid">
            {upcomingEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                currentUser={currentUser}
                onViewDetails={onViewDetails}
                onRegister={onRegister}
                registeringId={registeringId}
                feedback={feedbackMap[event.id]}
              />
            ))}
          </div>
        )}
      </section>

      {!loading && !error && featuredEvents.length > 0 && (
        <section className="page-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">FEATURED EVENTS</span>
              <h2>Open for registration</h2>
              <p>Events currently accepting online student registrations.</p>
            </div>
            {(!currentUser || role === 'STUDENT') && (
              <button
                type="button"
                className="btn-outline"
                onClick={() => onNavigate('/my-registrations')}
              >
                My Registrations
              </button>
            )}
          </div>

          <div className="event-grid">
            {featuredEvents.map((event) => (
              <EventCard
                key={`featured-${event.id}`}
                event={event}
                currentUser={currentUser}
                onViewDetails={onViewDetails}
                onRegister={onRegister}
                registeringId={registeringId}
                feedback={feedbackMap[event.id]}
              />
            ))}
          </div>
        </section>
      )}

      {colleges.length > 0 && (
        <section className="page-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">PARTICIPATING COLLEGES</span>
              <h2>Multi-college community</h2>
            </div>
          </div>
          <div className="college-pills">
            {colleges.map((college) => (
              <div className="college-pill-card" key={college.id}>
                <strong>{college.name}</strong>
                {college.location && <span>{college.location}</span>}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

export default HomePage
