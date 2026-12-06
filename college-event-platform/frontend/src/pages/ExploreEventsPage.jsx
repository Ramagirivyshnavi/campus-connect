import { useMemo, useState } from 'react'
import EventCard from '../components/EventCard'
import { EVENT_CATEGORIES, isTeacherRole, matchesCategory } from '../utils/format'

function ExploreEventsPage({
  currentUser,
  events,
  colleges,
  loading,
  error,
  initialCategory = 'ALL',
  onRefresh,
  onViewDetails,
  onRegister,
  registeringId,
  feedbackMap,
}) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(initialCategory || 'ALL')
  const [collegeId, setCollegeId] = useState('ALL')

  const role = currentUser?.role?.toUpperCase()
  const isScopedUser = role === 'STUDENT' || isTeacherRole(role)

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return events.filter((event) => {
      if (!matchesCategory(event.category, category)) {
        return false
      }
      if (!isScopedUser && collegeId !== 'ALL' && String(event.collegeId) !== collegeId) {
        return false
      }
      if (!q) return true
      return (
        (event.title || '').toLowerCase().includes(q) ||
        (event.description || '').toLowerCase().includes(q) ||
        (event.venue || '').toLowerCase().includes(q) ||
        (event.collegeName || '').toLowerCase().includes(q) ||
        (event.category || '').toLowerCase().includes(q)
      )
    })
  }, [events, search, category, collegeId, isScopedUser])

  const clearFilters = () => {
    setSearch('')
    setCategory('ALL')
    setCollegeId('ALL')
  }

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">EXPLORE EVENTS</span>
          <h1>
            {isScopedUser && currentUser.collegeName
              ? `${currentUser.collegeName} Events`
              : 'Explore Campus Events'}
          </h1>
          <p>
            {isScopedUser
              ? 'Showing published events hosted by your college.'
              : 'Discover published events across participating colleges. Log in as a student to register.'}
          </p>
        </div>
        <button type="button" className="btn-outline" onClick={onRefresh}>
          Refresh Events
        </button>
      </div>

      <div className="filter-bar">
        <input
          type="search"
          aria-label="Search events"
          placeholder="Search by title, description, category, or venue..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        {!isScopedUser && colleges.length > 0 && (
          <select
            aria-label="Filter by college"
            value={collegeId}
            onChange={(e) => setCollegeId(e.target.value)}
          >
            <option value="ALL">All Colleges</option>
            {colleges.map((col) => (
              <option key={col.id} value={String(col.id)}>
                {col.name}
              </option>
            ))}
          </select>
        )}

        {(search || category !== 'ALL' || collegeId !== 'ALL') && (
          <button type="button" className="btn-outline" onClick={clearFilters}>
            Clear Filters
          </button>
        )}
      </div>

      <div className="tab-pills">
        <button
          type="button"
          className={`tab-pill ${category === 'ALL' ? 'active' : ''}`}
          onClick={() => setCategory('ALL')}
        >
          All
        </button>
        {EVENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`tab-pill ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading && <div className="state-box">Loading published events...</div>}
      {error && (
        <div className="state-box error-state" role="alert">
          <p>{error}</p>
          <button type="button" className="btn-primary" onClick={onRefresh}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && filteredEvents.length === 0 && (
        <div className="state-box">
          <h3>No matching published events</h3>
          <p>
            {events.length === 0
              ? 'No published events are currently available.'
              : 'Try adjusting your search keywords or category filters.'}
          </p>
          {(search || category !== 'ALL' || collegeId !== 'ALL') && (
            <button type="button" className="btn-outline" onClick={clearFilters}>
              Show All Events
            </button>
          )}
        </div>
      )}

      {!loading && !error && filteredEvents.length > 0 && (
        <>
          <p className="results-meta">
            Showing {filteredEvents.length} of {events.length} published event(s)
          </p>
          <div className="event-grid">
            {filteredEvents.map((event) => (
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
        </>
      )}
    </section>
  )
}

export default ExploreEventsPage
