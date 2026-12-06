import { useEffect, useMemo, useState } from 'react'
import { adminApi, collegesApi, eventsApi } from '../api/client'
import ConfirmDialog from '../components/ConfirmDialog'
import { formatDateTime } from '../utils/format'

function AdminDashboardPage({
  currentUser,
  activeSection = 'dashboard',
  onNavigate,
  onCollegesChanged,
}) {
  const isAdmin = currentUser?.role?.toUpperCase() === 'ADMIN'

  const [stats, setStats] = useState(null)
  const [colleges, setColleges] = useState([])
  const [organisers, setOrganisers] = useState([])
  const [admins, setAdmins] = useState([])
  const [platformEvents, setPlatformEvents] = useState([])
  const [loading, setLoading] = useState(isAdmin)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [collegeSearch, setCollegeSearch] = useState('')
  const [collegeStatusFilter, setCollegeStatusFilter] = useState('ALL')
  const [copiedCollegeId, setCopiedCollegeId] = useState(null)
  const [generatingCode, setGeneratingCode] = useState(false)

  const [collegeForm, setCollegeForm] = useState({
    name: '',
    collegeCode: '',
    location: '',
  })
  const [editingCollegeId, setEditingCollegeId] = useState(null)
  const [savingCollege, setSavingCollege] = useState(false)

  const [organiserForm, setOrganiserForm] = useState({
    name: '',
    email: '',
    department: '',
    password: '',
    collegeId: '',
  })
  const [savingOrganiser, setSavingOrganiser] = useState(false)

  const [adminForm, setAdminForm] = useState({
    name: '',
    email: '',
    password: '',
  })
  const [savingAdmin, setSavingAdmin] = useState(false)

  const [confirmState, setConfirmState] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  const loadAdminData = async () => {
    setError('')
    try {
      const [statsRes, collegesRes, organisersRes, adminsRes, eventsRes] = await Promise.all([
        adminApi.stats(),
        collegesApi.listAll(),
        adminApi.listOrganisers(),
        adminApi.listAdmins(),
        eventsApi.list(),
      ])
      setStats(statsRes)
      setColleges(collegesRes)
      setOrganisers(organisersRes)
      setAdmins(adminsRes)
      setPlatformEvents(Array.isArray(eventsRes) ? eventsRes : [])
    } catch (err) {
      setError(err.message || 'Unable to load admin portal.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    Promise.all([
      adminApi.stats(),
      collegesApi.listAll(),
      adminApi.listOrganisers(),
      adminApi.listAdmins(),
      eventsApi.list(),
    ])
      .then(([statsRes, collegesRes, organisersRes, adminsRes, eventsRes]) => {
        if (!active) return
        setStats(statsRes)
        setColleges(collegesRes)
        setOrganisers(organisersRes)
        setAdmins(adminsRes)
        setPlatformEvents(Array.isArray(eventsRes) ? eventsRes : [])
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load admin portal.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [currentUser?.id, isAdmin])

  const handleGenerateCode = async () => {
    setGeneratingCode(true)
    setFeedback(null)
    try {
      const res = await collegesApi.generateCode(collegeForm.name)
      setCollegeForm((prev) => ({ ...prev, collegeCode: res.collegeCode }))
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setGeneratingCode(false)
    }
  }

  const handleCopyCode = async (college) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(college.collegeCode)
      }
      setCopiedCollegeId(college.id)
      setTimeout(() => {
        setCopiedCollegeId((prev) => (prev === college.id ? null : prev))
      }, 2000)
    } catch {
      setFeedback({
        type: 'error',
        text: `Unable to copy automatically. Code: ${college.collegeCode}`,
      })
    }
  }

  const handleCreateAdmin = async (e) => {
    e.preventDefault()
    setSavingAdmin(true)
    setFeedback(null)
    try {
      await adminApi.createAdmin(adminForm)
      setFeedback({ type: 'success', text: 'Additional administrator account created.' })
      setAdminForm({ name: '', email: '', password: '' })
      await loadAdminData()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingAdmin(false)
    }
  }

  const activeColleges = useMemo(
    () => colleges.filter((c) => c.active),
    [colleges]
  )

  const filteredColleges = useMemo(() => {
    const q = collegeSearch.trim().toLowerCase()
    return colleges.filter((c) => {
      if (collegeStatusFilter === 'ACTIVE' && !c.active) return false
      if (collegeStatusFilter === 'INACTIVE' && c.active) return false
      if (!q) return true
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.collegeCode || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q)
      )
    })
  }, [colleges, collegeSearch, collegeStatusFilter])

  const handleSaveCollege = async (e) => {
    e.preventDefault()
    setSavingCollege(true)
    setFeedback(null)

    try {
      if (editingCollegeId) {
        await collegesApi.update(editingCollegeId, collegeForm)
        setFeedback({ type: 'success', text: 'College updated successfully.' })
      } else {
        await collegesApi.create(collegeForm)
        setFeedback({ type: 'success', text: 'College registered successfully.' })
      }
      setEditingCollegeId(null)
      setCollegeForm({ name: '', collegeCode: '', location: '' })
      await loadAdminData()
      if (onCollegesChanged) onCollegesChanged()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingCollege(false)
    }
  }

  const requestToggleCollegeStatus = (college) => {
    const nextActive = !college.active
    setConfirmState({
      title: nextActive ? 'Activate College' : 'Deactivate College',
      message: nextActive
        ? `Activate "${college.name}" so students can register with code ${college.collegeCode}?`
        : `Deactivate "${college.name}"? New student registrations and event creation for this college will be blocked.`,
      confirmLabel: nextActive ? 'Activate College' : 'Deactivate College',
      tone: nextActive ? 'primary' : 'danger',
      action: async () => {
        await collegesApi.setStatus(college.id, nextActive)
        setFeedback({
          type: 'success',
          text: `${college.name} is now ${nextActive ? 'active' : 'inactive'}.`,
        })
        await loadAdminData()
        if (onCollegesChanged) onCollegesChanged()
      },
    })
  }

  const handleCreateOrganiser = async (e) => {
    e.preventDefault()
    setSavingOrganiser(true)
    setFeedback(null)

    try {
      await adminApi.createOrganiser({
        ...organiserForm,
        collegeId: Number(organiserForm.collegeId),
      })
      setFeedback({ type: 'success', text: 'Teacher organiser account provisioned successfully.' })
      setOrganiserForm({ name: '', email: '', department: '', password: '', collegeId: '' })
      await loadAdminData()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setSavingOrganiser(false)
    }
  }

  const requestToggleUserStatus = (user) => {
    const nextActive = !user.active
    setConfirmState({
      title: nextActive ? 'Activate Teacher Account' : 'Deactivate Teacher Account',
      message: nextActive
        ? `Restore login and event management access for ${user.name} (${user.email})?`
        : `Deactivate ${user.name} (${user.email})? They will no longer be able to log in or manage events.`,
      confirmLabel: nextActive ? 'Activate Account' : 'Deactivate Account',
      tone: nextActive ? 'primary' : 'danger',
      action: async () => {
        await adminApi.setUserStatus(user.id, nextActive)
        setFeedback({
          type: 'success',
          text: `${user.name} is now ${nextActive ? 'active' : 'deactivated'}.`,
        })
        await loadAdminData()
      },
    })
  }

  const requestReassignCollege = (organiser, newCollegeId) => {
    if (!newCollegeId || Number(newCollegeId) === organiser.collegeId) return
    const targetCollege = colleges.find((c) => c.id === Number(newCollegeId))
    setConfirmState({
      title: 'Reassign Teacher College',
      message: `Assign ${organiser.name} to ${targetCollege ? targetCollege.name : 'the selected college'}? Existing events remain under their original college.`,
      confirmLabel: 'Confirm Assignment',
      tone: 'primary',
      action: async () => {
        await adminApi.assignOrganiserCollege(organiser.id, Number(newCollegeId))
        setFeedback({
          type: 'success',
          text: `Updated college assignment for ${organiser.name}.`,
        })
        await loadAdminData()
      },
    })
  }

  const runConfirmedAction = async () => {
    if (!confirmState?.action) return
    setConfirmBusy(true)
    setFeedback(null)
    try {
      await confirmState.action()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message })
    } finally {
      setConfirmBusy(false)
      setConfirmState(null)
    }
  }

  if (!currentUser) {
    return (
      <section className="page-section">
        <div className="state-box">
          <h2>Sign in to access the Admin Portal</h2>
          <p>Administrator credentials are required to manage colleges and teachers.</p>
          <button type="button" className="btn-primary" onClick={() => onNavigate('/admin/login')}>
            Go to Admin Login
          </button>
        </div>
      </section>
    )
  }

  if (!isAdmin) {
    return (
      <section className="page-section">
        <div className="state-box error-state">
          <h2>Access Denied</h2>
          <p>Only authorised platform administrators can access this area.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() =>
              onNavigate(
                currentUser.role?.toUpperCase() === 'ORGANISER' ? '/organiser' : '/'
              )
            }
          >
            Return to Dashboard
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="page-section">
      <div className="section-heading">
        <div>
          <span className="section-label">Platform Administration</span>
          <h1>
            {activeSection === 'colleges'
              ? 'Manage Colleges'
              : activeSection === 'organisers'
                ? 'Manage Teachers & Organisers'
                : 'Admin Dashboard'}
          </h1>
          <p>
            Manage participating colleges, unique college codes, and authorised
            teacher organiser accounts.
          </p>
        </div>
      </div>

      <div className="subnav-tabs">
        <button
          type="button"
          className={`tab-pill ${activeSection === 'dashboard' ? 'active' : ''}`}
          onClick={() => onNavigate('/admin')}
        >
          Admin Dashboard
        </button>
        <button
          type="button"
          className={`tab-pill ${activeSection === 'colleges' ? 'active' : ''}`}
          onClick={() => onNavigate('/admin/colleges')}
        >
          Manage Colleges ({colleges.length})
        </button>
        <button
          type="button"
          className={`tab-pill ${activeSection === 'organisers' ? 'active' : ''}`}
          onClick={() => onNavigate('/admin/teachers')}
        >
          Manage Teachers ({organisers.length})
        </button>
      </div>

      {loading && <div className="state-box">Loading platform data...</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role="status"
          aria-live="polite"
        >
          {feedback.text}
        </div>
      )}

      {activeSection === 'dashboard' && (
        <>
          {stats && (
            <div className="stats-grid">
              <div className="stat-card">
                <span>Total Colleges</span>
                <strong>{stats.colleges}</strong>
              </div>
              <div className="stat-card">
                <span>Active Colleges</span>
                <strong>{stats.activeColleges}</strong>
              </div>
              <div className="stat-card">
                <span>Students</span>
                <strong>{stats.students}</strong>
              </div>
              <div className="stat-card">
                <span>Teachers / Organisers</span>
                <strong>{stats.organisers}</strong>
              </div>
              <div className="stat-card">
                <span>Events</span>
                <strong>{stats.events}</strong>
              </div>
              <div className="stat-card">
                <span>Registrations</span>
                <strong>{stats.registrations}</strong>
              </div>
            </div>
          )}

          <div className="admin-grid">
            <div className="panel-card">
              <div className="panel-header">
                <h2>Colleges Summary</h2>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => onNavigate('/admin/colleges')}
                >
                  Manage Colleges
                </button>
              </div>
              {colleges.length === 0 ? (
                <div className="state-box">No colleges registered yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>College</th>
                        <th>Code</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {colleges.slice(0, 5).map((c) => (
                        <tr key={c.id}>
                          <td>{c.name}</td>
                          <td><code>{c.collegeCode}</code></td>
                          <td>
                            <span className={`status-badge ${c.active ? 'badge-success' : 'badge-muted'}`}>
                              {c.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="panel-card">
              <div className="panel-header">
                <h2>Teachers Summary</h2>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => onNavigate('/admin/teachers')}
                >
                  Manage Teachers
                </button>
              </div>
              {organisers.length === 0 ? (
                <div className="state-box">No teacher accounts provisioned yet.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Organiser</th>
                        <th>College</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {organisers.slice(0, 5).map((org) => (
                        <tr key={org.id}>
                          <td>
                            <strong>{org.name}</strong>
                            <div className="cell-sub">{org.email}</div>
                          </td>
                          <td>{org.collegeName || 'Unassigned'}</td>
                          <td>
                            <span className={`status-badge ${org.active ? 'badge-success' : 'badge-muted'}`}>
                              {org.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <h2>Platform Events Overview ({platformEvents.length})</h2>
              <button
                type="button"
                className="btn-outline"
                onClick={() => onNavigate('/organiser/manage')}
              >
                Manage All Events
              </button>
            </div>
            {platformEvents.length === 0 ? (
              <div className="state-box">No published events across the platform yet.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>College</th>
                      <th>Date</th>
                      <th>Registrations</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {platformEvents.slice(0, 8).map((ev) => (
                      <tr key={ev.id}>
                        <td>{ev.title}</td>
                        <td>{ev.collegeName || '—'}</td>
                        <td>{formatDateTime(ev.eventDate)}</td>
                        <td>
                          {ev.registeredCount} / {ev.capacity}
                        </td>
                        <td>
                          <span className="category-pill">{ev.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="admin-grid">
            <div className="panel-card">
              <h2>Provision Additional Admin</h2>
              <p className="muted-note">
                Only an existing administrator can add another platform admin.
              </p>
              <form className="stack-form" onSubmit={handleCreateAdmin}>
                <div className="field-group">
                  <label htmlFor="adm-name">Admin Name</label>
                  <input
                    id="adm-name"
                    type="text"
                    value={adminForm.name}
                    onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="adm-email">Admin Email</label>
                  <input
                    id="adm-email"
                    type="email"
                    value={adminForm.email}
                    onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="adm-pass">Initial Password</label>
                  <input
                    id="adm-pass"
                    type="password"
                    minLength={8}
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    required
                  />
                </div>
                <button type="submit" className="btn-primary" disabled={savingAdmin}>
                  {savingAdmin ? 'Creating...' : 'Create Admin Account'}
                </button>
              </form>
            </div>

            <div className="panel-card">
              <h2>Platform Administrators ({admins.length})</h2>
              {admins.length === 0 ? (
                <div className="state-box">No administrators loaded.</div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {admins.map((adm) => (
                        <tr key={adm.id}>
                          <td>{adm.name}</td>
                          <td>{adm.email}</td>
                          <td>
                            <span className={`status-badge ${adm.active ? 'badge-success' : 'badge-muted'}`}>
                              {adm.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {activeSection === 'colleges' && (
        <>
          <div className="panel-card">
            <div className="panel-header">
              <h2>{editingCollegeId ? 'Edit College' : 'Register New College'}</h2>
              {editingCollegeId && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setEditingCollegeId(null)
                    setCollegeForm({ name: '', collegeCode: '', location: '' })
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form className="stack-form" onSubmit={handleSaveCollege}>
              <div className="form-grid-3">
                <div className="field-group">
                  <label htmlFor="col-name">College Name</label>
                  <input
                    id="col-name"
                    type="text"
                    value={collegeForm.name}
                    onChange={(e) => setCollegeForm({ ...collegeForm, name: e.target.value })}
                    placeholder="e.g. National Institute of Technology"
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="col-code">
                    College Code (Optional on create — auto-generated if blank)
                  </label>
                  <div className="input-with-action">
                    <input
                      id="col-code"
                      type="text"
                      value={collegeForm.collegeCode}
                      onChange={(e) =>
                        setCollegeForm({
                          ...collegeForm,
                          collegeCode: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="Leave blank or click Generate"
                      pattern="^$|^[A-Za-z0-9_-]{3,40}$"
                    />
                    <button
                      type="button"
                      className="btn-outline"
                      disabled={generatingCode}
                      onClick={handleGenerateCode}
                    >
                      {generatingCode ? 'Generating...' : 'Generate Code'}
                    </button>
                  </div>
                </div>

                <div className="field-group">
                  <label htmlFor="col-loc">Location</label>
                  <input
                    id="col-loc"
                    type="text"
                    value={collegeForm.location}
                    onChange={(e) => setCollegeForm({ ...collegeForm, location: e.target.value })}
                    placeholder="e.g. Bengaluru"
                  />
                </div>
              </div>

              <div className="form-actions-row">
                <button type="submit" className="btn-primary" disabled={savingCollege}>
                  {savingCollege
                    ? 'Saving...'
                    : editingCollegeId
                      ? 'Update College'
                      : 'Register College'}
                </button>
              </div>
            </form>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <h2>Registered Colleges ({filteredColleges.length})</h2>
              <div className="college-filter-controls">
                <input
                  type="search"
                  aria-label="Search colleges"
                  placeholder="Search by name, code, or location..."
                  value={collegeSearch}
                  onChange={(e) => setCollegeSearch(e.target.value)}
                />
                <select
                  aria-label="Filter colleges by status"
                  value={collegeStatusFilter}
                  onChange={(e) => setCollegeStatusFilter(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active Only</option>
                  <option value="INACTIVE">Inactive Only</option>
                </select>
              </div>
            </div>
            {filteredColleges.length === 0 ? (
              <div className="state-box">
                {colleges.length === 0
                  ? 'No colleges registered yet.'
                  : 'No colleges match your search or filter.'}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>College</th>
                      <th>College Code</th>
                      <th>Users / Events</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredColleges.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.name}</strong>
                          <div className="cell-sub">{c.location || 'Location not set'}</div>
                        </td>
                        <td>
                          <div className="code-copy-cell">
                            <code>{c.collegeCode}</code>
                            <button
                              type="button"
                              className="btn-sm btn-outline"
                              onClick={() => handleCopyCode(c)}
                            >
                              {copiedCollegeId === c.id ? 'Copied!' : 'Copy'}
                            </button>
                          </div>
                        </td>
                        <td>
                          {c.userCount} users · {c.eventCount} events
                        </td>
                        <td>
                          <span
                            className={`status-badge ${c.active ? 'badge-success' : 'badge-muted'}`}
                          >
                            {c.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn-sm btn-outline"
                              onClick={() => {
                                setEditingCollegeId(c.id)
                                setCollegeForm({
                                  name: c.name,
                                  collegeCode: c.collegeCode,
                                  location: c.location || '',
                                })
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`btn-sm ${c.active ? 'btn-danger' : 'btn-primary'}`}
                              onClick={() => requestToggleCollegeStatus(c)}
                            >
                              {c.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeSection === 'organisers' && (
        <>
          <div className="panel-card">
            <h2>Provision Teacher Organiser Account</h2>
            <p className="muted-note">
              Only authorised teachers and faculty can serve as event organisers.
              Provisioned teachers sign in via Teacher Login and are prompted to
              set a permanent password on first login.
            </p>
            <form className="stack-form" onSubmit={handleCreateOrganiser}>
              <div className="form-grid-2">
                <div className="field-group">
                  <label htmlFor="org-name">Teacher Full Name</label>
                  <input
                    id="org-name"
                    type="text"
                    value={organiserForm.name}
                    onChange={(e) =>
                      setOrganiserForm({ ...organiserForm, name: e.target.value })
                    }
                    placeholder="e.g. Dr. Priya Sharma"
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="org-email">Faculty Email</label>
                  <input
                    id="org-email"
                    type="email"
                    value={organiserForm.email}
                    onChange={(e) =>
                      setOrganiserForm({ ...organiserForm, email: e.target.value })
                    }
                    placeholder="faculty@college.edu"
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="org-dept">Department (Optional)</label>
                  <input
                    id="org-dept"
                    type="text"
                    value={organiserForm.department}
                    onChange={(e) =>
                      setOrganiserForm({ ...organiserForm, department: e.target.value })
                    }
                    placeholder="e.g. Computer Science"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="org-pass">Temporary Password</label>
                  <input
                    id="org-pass"
                    type="password"
                    minLength={8}
                    value={organiserForm.password}
                    onChange={(e) =>
                      setOrganiserForm({ ...organiserForm, password: e.target.value })
                    }
                    placeholder="Minimum 8 characters"
                    required
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="org-college">Assigned College</label>
                  <select
                    id="org-college"
                    value={organiserForm.collegeId}
                    onChange={(e) =>
                      setOrganiserForm({ ...organiserForm, collegeId: e.target.value })
                    }
                    required
                  >
                    <option value="">Select an active college</option>
                    {activeColleges.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name} ({c.collegeCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-actions-row">
                <button type="submit" className="btn-primary" disabled={savingOrganiser}>
                  {savingOrganiser ? 'Provisioning...' : 'Provision Teacher Account'}
                </button>
              </div>
            </form>
          </div>

          <div className="panel-card">
            <h2>Authorised Teachers ({organisers.length})</h2>
            {organisers.length === 0 ? (
              <div className="state-box">No teacher organiser accounts provisioned yet.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Teacher</th>
                      <th>Assigned College</th>
                      <th>Setup</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {organisers.map((org) => (
                      <tr key={org.id}>
                        <td>
                          <strong>{org.name}</strong>
                          <div className="cell-sub">{org.email}</div>
                          {org.department && (
                            <div className="cell-sub">Dept: {org.department}</div>
                          )}
                        </td>
                        <td>
                          <select
                            aria-label={`College for ${org.name}`}
                            className="inline-select"
                            value={org.collegeId ? String(org.collegeId) : ''}
                            onChange={(e) => requestReassignCollege(org, e.target.value)}
                          >
                            <option value="">Unassigned</option>
                            {activeColleges.map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              org.mustChangePassword ? 'badge-warning' : 'badge-success'
                            }`}
                          >
                            {org.mustChangePassword ? 'Pending Setup' : 'Completed'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${org.active ? 'badge-success' : 'badge-muted'}`}
                          >
                            {org.active ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn-sm ${org.active ? 'btn-danger' : 'btn-primary'}`}
                            onClick={() => requestToggleUserStatus(org)}
                          >
                            {org.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        tone={confirmState?.tone || 'primary'}
        busy={confirmBusy}
        onConfirm={runConfirmedAction}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  )
}

export default AdminDashboardPage
