import { useEffect, useMemo, useState } from 'react'
import { collegesApi, eventsApi, organiserApi } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import {
  EVENT_CATEGORIES,
  formatDateTime,
  isTeacherRole,
  normalizeCategory,
  toInputDateTime,
} from '../utils/format'

const EMPTY_FORM = {
  title: '',
  category: EVENT_CATEGORIES[0],
  bannerUrl: '',
  venue: '',
  eventDate: '',
  registrationDeadline: '',
  capacity: 50,
  description: '',
  status: 'PUBLISHED',
  collegeId: '',
}

function OrganiserDashboardPage({
  currentUser,
  activeSection = 'overview',
  onNavigate,
  onEventsMutated,
}) {
  const role = currentUser?.role?.toUpperCase()
  const isAuthorised = isTeacherRole(role) || role === 'ADMIN'

  const [events, setEvents] = useState([])
  const [colleges, setColleges] = useState([])
  const [loading, setLoading] = useState(isAuthorised)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [roster, setRoster] = useState([])
  const [rosterLoading, setRosterLoading] = useState(false)
  const [rosterSearch, setRosterSearch] = useState('')
  const [pendingCancelEvent, setPendingCancelEvent] = useState(null)
  const [cancelBusy, setCancelBusy] = useState(false)

  const loadData = async () => {
    setError('')
    try {
      const [myEvents, allColleges] = await Promise.all([
        organiserApi.myEvents(),
        role === 'ADMIN' ? collegesApi.listAll() : Promise.resolve([]),
      ])
      setEvents(myEvents)
      setColleges(allColleges.filter((c) => c.active))
    } catch (err) {
      setError(err.message || 'Unable to load organiser dashboard.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isAuthorised) return
    let active = true
    Promise.all([
      organiserApi.myEvents(),
      role === 'ADMIN' ? collegesApi.listAll() : Promise.resolve([]),
    ])
      .then(([myEvents, allColleges]) => {
        if (!active) return
        setEvents(myEvents)
        setColleges(allColleges.filter((c) => c.active))
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load organiser dashboard.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [currentUser?.id, role, isAuthorised])

  const resetForm = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  const startCreate = () => {
    resetForm()
    setFeedback(null)
    onNavigate('/organiser/create')
  }

  const startEdit = (event) => {
    setEditingId(event.id)
    setForm({
      title: event.title || '',
      category: normalizeCategory(event.category),
      bannerUrl: event.bannerUrl || '',
      venue: event.venue || '',
      eventDate: toInputDateTime(event.eventDate),
      registrationDeadline: toInputDateTime(event.registrationDeadline),
      capacity: event.capacity || 1,
      description: event.description || '',
      status: event.status || 'PUBLISHED',
      collegeId: event.collegeId ? String(event.collegeId) : '',
    })
    setFeedback(null)
    onNavigate('/organiser/create')
  }

  const handleSubmit = async (e, overrideStatus) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)

    try {
      const payload = {
        title: form.title,
        category: form.category,
        bannerUrl: form.bannerUrl || null,
        venue: form.venue,
        eventDate: form.eventDate,
        registrationDeadline: form.registrationDeadline || null,
        capacity: Number(form.capacity),
        description: form.description,
        status: overrideStatus || form.status,
        ...(role === 'ADMIN' && form.collegeId
          ? { collegeId: Number(form.collegeId) }
          : {}),
      }

      if (editingId) {
        await eventsApi.update(editingId, payload)
        setFeedback({ type: 'success', text: 'Event updated successfully.' })
      } else {
        await eventsApi.create(payload)
        setFeedback({
          type: 'success',
          text:
            payload.status === 'DRAFT'
              ? 'Event saved as draft.'
              : 'Event created and published successfully!',
        })
      }
      resetForm()
      await loadData()
      if (onEventsMutated) onEventsMutated()
      onNavigate('/organiser/events')
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (eventId, newStatus) => {
    setFeedback(null)
    try {
      await eventsApi.updateStatus(eventId, newStatus)
      setFeedback({ type: 'success', text: `Event status updated to ${newStatus}.` })
      await loadData()
      if (selectedEvent?.id === eventId) {
        setSelectedEvent((prev) => (prev ? { ...prev, status: newStatus } : prev))
      }
      if (onEventsMutated) onEventsMutated()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    }
  }

  const openRoster = async (event) => {
    setSelectedEvent(event)
    setRosterSearch('')
    setRosterLoading(true)
    try {
      const data = await organiserApi.eventRegistrations(event.id)
      setRoster(data)
      if (activeSection !== 'manage') {
        onNavigate('/organiser/manage')
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
      setRoster([])
    } finally {
      setRosterLoading(false)
    }
  }

  const downloadRosterCsv = () => {
    if (!selectedEvent || roster.length === 0) return
    const headers = ['Student Name', 'Email', 'Registered At', 'Status']
    const rows = roster.map((r) => [
      r.studentName || `User #${r.userId}`,
      r.studentEmail || '',
      r.registrationDate || '',
      r.status || '',
    ])
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedEvent.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendees.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const filteredEvents = useMemo(() => {
    if (statusFilter === 'ALL') return events
    return events.filter((ev) => (ev.status || '').toUpperCase() === statusFilter)
  }, [events, statusFilter])

  const filteredRoster = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase()
    if (!q) return roster
    return roster.filter(
      (r) =>
        (r.studentName || '').toLowerCase().includes(q) ||
        (r.studentEmail || '').toLowerCase().includes(q)
    )
  }, [roster, rosterSearch])

  if (!currentUser) {
    return (
      <section className="page-section">
        <div className="state-box">
          <h2>Teacher / Organiser Sign-In Required</h2>
          <p>Only authorised faculty and teachers can access the Organiser Portal.</p>
          <button type="button" className="btn-primary" onClick={() => onNavigate('/teacher/login')}>
            Go to Teacher / Organiser Login
          </button>
        </div>
      </section>
    )
  }

  if (!isAuthorised) {
    return (
      <section className="page-section">
        <div className="state-box error-state">
          <h2>Access Denied</h2>
          <p>
            Only authorised teachers/faculty and platform administrators can
            create or manage events. Students cannot become organisers.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('/')}
          >
            Return to Home
          </button>
        </div>
      </section>
    )
  }

  const totalRegistrations = events.reduce((sum, ev) => sum + (ev.registeredCount || 0), 0)
  const publishedCount = events.filter(
    (ev) => ev.status === 'PUBLISHED' || ev.status === 'UPCOMING'
  ).length
  const draftCount = events.filter((ev) => ev.status === 'DRAFT').length

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">ORGANISER WORKSPACE</span>
          <h1>
            {activeSection === 'create'
              ? editingId
                ? 'Edit Event'
                : 'Create Event'
              : activeSection === 'events'
                ? 'My Events'
                : activeSection === 'manage'
                  ? 'Manage Events & Attendees'
                  : 'Organiser Dashboard'}
          </h1>
          <p>
            {currentUser.collegeName
              ? `Authorised organiser for ${currentUser.collegeName}`
              : 'Create, publish, manage events, and track student attendees.'}
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={startCreate}>
          + Create Event
        </button>
      </div>

      <div className="subnav-tabs">
        <button
          type="button"
          className={`tab-pill ${activeSection === 'overview' ? 'active' : ''}`}
          onClick={() => onNavigate('/organiser')}
        >
          Dashboard
        </button>
        <button
          type="button"
          className={`tab-pill ${activeSection === 'create' ? 'active' : ''}`}
          onClick={() => onNavigate('/organiser/create')}
        >
          {editingId ? 'Edit Event' : 'Create Event'}
        </button>
        <button
          type="button"
          className={`tab-pill ${activeSection === 'events' ? 'active' : ''}`}
          onClick={() => onNavigate('/organiser/events')}
        >
          My Events ({events.length})
        </button>
        <button
          type="button"
          className={`tab-pill ${activeSection === 'manage' ? 'active' : ''}`}
          onClick={() => onNavigate('/organiser/manage')}
        >
          Manage & Attendees
        </button>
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

      {activeSection === 'overview' && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Total Created</span>
              <strong>{events.length}</strong>
            </div>
            <div className="stat-card">
              <span>Published / Live</span>
              <strong>{publishedCount}</strong>
            </div>
            <div className="stat-card">
              <span>Drafts</span>
              <strong>{draftCount}</strong>
            </div>
            <div className="stat-card">
              <span>Active Attendees</span>
              <strong>{totalRegistrations}</strong>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <h2>Quick Overview</h2>
              <button
                type="button"
                className="btn-outline"
                onClick={() => onNavigate('/organiser/manage')}
              >
                Open Manage Events
              </button>
            </div>
            {loading && <div className="state-box">Loading your events...</div>}
            {error && <div className="alert alert-error">{error}</div>}
            {!loading && !error && events.length === 0 && (
              <div className="state-box">
                <h3>Ready to host your first campus event?</h3>
                <p>Create an event as a draft or publish it immediately for students at your college.</p>
                <button type="button" className="btn-primary" onClick={startCreate}>
                  + Create First Event
                </button>
              </div>
            )}
            {!loading && !error && events.length > 0 && (
              <div className="organiser-card-grid">
                {events.slice(0, 4).map((ev) => (
                  <article className="org-event-card" key={ev.id}>
                    <div className="banner-badges">
                      <span className="category-pill">{normalizeCategory(ev.category)}</span>
                      <span className="status-badge badge-muted">{ev.status}</span>
                    </div>
                    <h3>{ev.title}</h3>
                    <p className="cell-sub">
                      📅 {formatDateTime(ev.eventDate)} · 📍 {ev.venue}
                    </p>
                    <p className="cell-sub">
                      👥 {ev.registeredCount} / {ev.capacity} registered
                    </p>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn-sm btn-outline"
                        onClick={() => openRoster(ev)}
                      >
                        View Attendees
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-outline"
                        onClick={() => startEdit(ev)}
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {activeSection === 'create' && (
        <div className="panel-card">
          <div className="panel-header">
            <h2>{editingId ? 'Update Event Details' : 'New Event Details'}</h2>
            {editingId && (
              <button type="button" className="btn-outline" onClick={resetForm}>
                Reset to New Event
              </button>
            )}
          </div>

          <form className="stack-form" onSubmit={(e) => handleSubmit(e)}>
            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="ev-title">Event Title</label>
                <input
                  id="ev-title"
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Annual Tech Hackathon"
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="ev-category">Category</label>
                <select
                  id="ev-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label htmlFor="ev-venue">Venue</label>
                <input
                  id="ev-venue"
                  type="text"
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="e.g. Main Auditorium"
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="ev-capacity">Capacity</label>
                <input
                  id="ev-capacity"
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="ev-date">Event Date & Time</label>
                <input
                  id="ev-date"
                  type="datetime-local"
                  value={form.eventDate}
                  onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="ev-deadline">Registration Deadline (Optional)</label>
                <input
                  id="ev-deadline"
                  type="datetime-local"
                  value={form.registrationDeadline}
                  onChange={(e) =>
                    setForm({ ...form, registrationDeadline: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="ev-banner">Banner Image URL (Optional)</label>
                <input
                  id="ev-banner"
                  type="url"
                  value={form.bannerUrl}
                  onChange={(e) => setForm({ ...form, bannerUrl: e.target.value })}
                  placeholder="https://example.com/banner.jpg"
                />
              </div>

              {role === 'ADMIN' ? (
                <div className="field-group">
                  <label htmlFor="ev-college">College</label>
                  <select
                    id="ev-college"
                    value={form.collegeId}
                    onChange={(e) => setForm({ ...form, collegeId: e.target.value })}
                    required={!editingId}
                    disabled={Boolean(editingId)}
                  >
                    <option value="">Select College</option>
                    {colleges.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="field-group">
                  <label htmlFor="ev-college-readonly">College</label>
                  <input
                    id="ev-college-readonly"
                    type="text"
                    value={currentUser.collegeName || 'Assigned College'}
                    disabled
                  />
                </div>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="ev-desc">Description</label>
              <textarea
                id="ev-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Share event rules, agenda, speakers, or prerequisites..."
              />
            </div>

            {editingId && (
              <div className="field-group">
                <label htmlFor="ev-status">Event Status</label>
                <select
                  id="ev-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="PUBLISHED">Published (Open for Registration)</option>
                  <option value="DRAFT">Draft (Hidden from Students)</option>
                  <option value="CLOSED">Closed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            )}

            <div className="form-actions-row">
              {!editingId ? (
                <>
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={saving}
                    onClick={(e) => handleSubmit(e, 'DRAFT')}
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={saving}
                    onClick={(e) => handleSubmit(e, 'PUBLISHED')}
                  >
                    {saving ? 'Publishing...' : 'Publish Event'}
                  </button>
                </>
              ) : (
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving Changes...' : 'Save Event Updates'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {activeSection === 'events' && (
        <div className="panel-card">
          <div className="panel-header">
            <h2>My Created Events</h2>
            <button type="button" className="btn-primary" onClick={startCreate}>
              + New Event
            </button>
          </div>
          {loading && <div className="state-box">Loading your events...</div>}
          {error && <div className="alert alert-error">{error}</div>}
          {!loading && !error && events.length === 0 && (
            <div className="state-box">
              You have not created any events yet.
            </div>
          )}
          {!loading && !error && events.length > 0 && (
            <div className="organiser-card-grid">
              {events.map((ev) => {
                const fillPct = ev.capacity
                  ? Math.min(100, Math.round((ev.registeredCount / ev.capacity) * 100))
                  : 0
                return (
                  <article className="org-event-card" key={ev.id}>
                    <div className="banner-badges">
                      <span className="category-pill">{normalizeCategory(ev.category)}</span>
                      <span className="status-badge badge-muted">{ev.status}</span>
                    </div>
                    <h3>{ev.title}</h3>
                    <p className="cell-sub">
                      📅 {formatDateTime(ev.eventDate)}
                    </p>
                    <p className="cell-sub">📍 {ev.venue}</p>
                    <div className="capacity-bar-wrap">
                      <div className="capacity-bar-labels">
                        <span>
                          {ev.registeredCount} / {ev.capacity} registered
                        </span>
                        <span>{ev.remainingCapacity} left</span>
                      </div>
                      <div className="capacity-track">
                        <div className="capacity-fill" style={{ width: `${fillPct}%` }} />
                      </div>
                    </div>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn-sm btn-outline"
                        onClick={() => openRoster(ev)}
                      >
                        Attendees
                      </button>
                      <button
                        type="button"
                        className="btn-sm btn-outline"
                        onClick={() => startEdit(ev)}
                      >
                        Edit
                      </button>
                      {ev.status !== 'PUBLISHED' && ev.status !== 'UPCOMING' && (
                        <button
                          type="button"
                          className="btn-sm btn-primary"
                          onClick={() => handleStatusChange(ev.id, 'PUBLISHED')}
                        >
                          Publish
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {activeSection === 'manage' && (
        <>
          <div className="panel-card">
            <div className="panel-header">
              <h2>Manage Events</h2>
              <div className="tab-pills compact">
                {['ALL', 'PUBLISHED', 'DRAFT', 'CLOSED', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`tab-pill ${statusFilter === st ? 'active' : ''}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {loading && <div className="state-box">Loading events...</div>}
            {error && <div className="alert alert-error">{error}</div>}
            {!loading && !error && filteredEvents.length === 0 && (
              <div className="state-box">No events in this status filter.</div>
            )}

            {!loading && !error && filteredEvents.length > 0 && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Date & Venue</th>
                      <th>Capacity</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td>
                          <strong>{ev.title}</strong>
                          <div className="cell-sub">
                            {normalizeCategory(ev.category)}
                            {ev.collegeName ? ` · ${ev.collegeName}` : ''}
                          </div>
                        </td>
                        <td>
                          <div>{formatDateTime(ev.eventDate)}</div>
                          <div className="cell-sub">{ev.venue}</div>
                        </td>
                        <td>
                          <strong>
                            {ev.registeredCount} / {ev.capacity}
                          </strong>
                          <div className="cell-sub">{ev.remainingCapacity} left</div>
                        </td>
                        <td>
                          <span className="category-pill">{ev.status}</span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn-sm btn-outline"
                              onClick={() => openRoster(ev)}
                            >
                              Attendees
                            </button>
                            <button
                              type="button"
                              className="btn-sm btn-outline"
                              onClick={() => startEdit(ev)}
                            >
                              Edit
                            </button>
                            {ev.status !== 'PUBLISHED' && ev.status !== 'UPCOMING' && (
                              <button
                                type="button"
                                className="btn-sm btn-primary"
                                onClick={() => handleStatusChange(ev.id, 'PUBLISHED')}
                              >
                                Publish
                              </button>
                            )}
                            {(ev.status === 'PUBLISHED' || ev.status === 'UPCOMING') && (
                              <button
                                type="button"
                                className="btn-sm btn-outline"
                                onClick={() => handleStatusChange(ev.id, 'CLOSED')}
                              >
                                Close
                              </button>
                            )}
                            {ev.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                className="btn-sm btn-danger"
                                onClick={() => setPendingCancelEvent(ev)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedEvent && (
            <div className="panel-card">
              <div className="panel-header">
                <div>
                  <h2>Attendee List — {selectedEvent.title}</h2>
                  <p className="cell-sub">
                    {roster.filter((r) => r.status === 'REGISTERED').length} active /{' '}
                    {roster.length} total records
                  </p>
                </div>
                <div className="table-actions">
                  {roster.length > 0 && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={downloadRosterCsv}
                    >
                      Export CSV
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => setSelectedEvent(null)}
                  >
                    Close Roster
                  </button>
                </div>
              </div>

              {roster.length > 0 && (
                <div className="roster-search-row">
                  <input
                    type="search"
                    placeholder="Search attendees by name or email..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                  />
                </div>
              )}

              {rosterLoading ? (
                <div className="state-box">Loading registered students...</div>
              ) : filteredRoster.length === 0 ? (
                <div className="state-box">
                  {roster.length === 0
                    ? 'No students have registered for this event yet.'
                    : 'No attendees match your search.'}
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Student Name</th>
                        <th>Email</th>
                        <th>Registered At</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRoster.map((reg) => (
                        <tr key={reg.id}>
                          <td>{reg.studentName || `User #${reg.userId}`}</td>
                          <td>{reg.studentEmail || '—'}</td>
                          <td>{formatDateTime(reg.registrationDate)}</td>
                          <td>
                            <span
                              className={`status-badge ${
                                reg.status === 'REGISTERED' ? 'badge-success' : 'badge-muted'
                              }`}
                            >
                              {reg.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(pendingCancelEvent)}
        title="Cancel Event"
        message={
          pendingCancelEvent
            ? `Are you sure you want to cancel "${pendingCancelEvent.title}"? Registered students will see it marked as cancelled and new registrations will be blocked.`
            : ''
        }
        confirmLabel="Cancel Event"
        tone="danger"
        busy={cancelBusy}
        onConfirm={async () => {
          if (!pendingCancelEvent) return
          setCancelBusy(true)
          await handleStatusChange(pendingCancelEvent.id, 'CANCELLED')
          setCancelBusy(false)
          setPendingCancelEvent(null)
        }}
        onCancel={() => setPendingCancelEvent(null)}
      />
    </section>
  )
}

export default OrganiserDashboardPage
