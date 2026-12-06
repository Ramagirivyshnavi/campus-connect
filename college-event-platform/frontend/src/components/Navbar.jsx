import { useEffect, useRef, useState } from 'react'
import { getInitials, getRoleDisplayName, isTeacherRole } from '../utils/format'

function Navbar({ currentPath, currentUser, onNavigate, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const dropdownRef = useRef(null)

  const role = (currentUser?.role || '').toUpperCase()

  useEffect(() => {
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const go = (path) => {
    setMenuOpen(false)
    setDropdownOpen(false)
    onNavigate(path)
  }

  const handleLinkClick = (e, path) => {
    e.preventDefault()
    go(path)
  }

  const renderRoleLinks = () => {
    if (isTeacherRole(role) && currentUser?.mustChangePassword) {
      return null
    }
    if (isTeacherRole(role)) {
      return (
        <>
          <a
            href="/organiser"
            className={currentPath === '/organiser' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/organiser')}
          >
            Organiser Dashboard
          </a>
          <a
            href="/organiser/create"
            className={currentPath === '/organiser/create' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/organiser/create')}
          >
            Create Event
          </a>
          <a
            href="/organiser/manage"
            className={
              currentPath === '/organiser/manage' || currentPath === '/organiser/events'
                ? 'active'
                : ''
            }
            onClick={(e) => handleLinkClick(e, '/organiser/manage')}
          >
            Manage Events
          </a>
          <a
            href="/profile"
            className={currentPath === '/profile' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/profile')}
          >
            Profile
          </a>
        </>
      )
    }

    if (role === 'ADMIN') {
      return (
        <>
          <a
            href="/admin"
            className={currentPath === '/admin' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/admin')}
          >
            Admin Dashboard
          </a>
          <a
            href="/admin/colleges"
            className={currentPath === '/admin/colleges' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/admin/colleges')}
          >
            Manage Colleges
          </a>
          <a
            href="/admin/teachers"
            className={
              currentPath === '/admin/teachers' || currentPath === '/admin/organisers'
                ? 'active'
                : ''
            }
            onClick={(e) => handleLinkClick(e, '/admin/teachers')}
          >
            Manage Teachers
          </a>
          <a
            href="/profile"
            className={currentPath === '/profile' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/profile')}
          >
            Profile
          </a>
        </>
      )
    }

    if (role === 'STUDENT') {
      return (
        <>
          <a
            href="/"
            className={currentPath === '/' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/')}
          >
            Home
          </a>
          <a
            href="/events"
            className={currentPath.startsWith('/events') ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/events')}
          >
            Explore Events
          </a>
          <a
            href="/my-registrations"
            className={currentPath === '/my-registrations' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/my-registrations')}
          >
            My Registrations
          </a>
          <a
            href="/profile"
            className={currentPath === '/profile' ? 'active' : ''}
            onClick={(e) => handleLinkClick(e, '/profile')}
          >
            Profile
          </a>
        </>
      )
    }

    return (
      <>
        <a
          href="/"
          className={currentPath === '/' ? 'active' : ''}
          onClick={(e) => handleLinkClick(e, '/')}
        >
          Home
        </a>
        <a
          href="/events"
          className={currentPath.startsWith('/events') ? 'active' : ''}
          onClick={(e) => handleLinkClick(e, '/events')}
        >
          Explore Events
        </a>
      </>
    )
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <a
            className="brand"
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
          >
            <span className="brand-icon">C</span>
            <span>CampusConnect</span>
          </a>

          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>

        <div className={`navbar-right ${menuOpen ? 'open' : ''}`}>
          <nav className="nav-links" aria-label="Primary navigation">
            {renderRoleLinks()}
          </nav>

          {currentUser ? (
            <div className="avatar-menu-wrap" ref={dropdownRef}>
              <button
                type="button"
                className="avatar-trigger"
                aria-haspopup="menu"
                aria-expanded={dropdownOpen}
                aria-label="Account menu"
                onClick={() => setDropdownOpen((prev) => !prev)}
              >
                <span className="avatar-circle">
                  {getInitials(currentUser.name)}
                </span>
                <span className="avatar-caret" aria-hidden="true">
                  ▾
                </span>
              </button>

              {dropdownOpen && (
                <div className="avatar-dropdown" role="menu">
                  <div className="dropdown-user-header">
                    <div className="dropdown-avatar-lg">
                      {getInitials(currentUser.name)}
                    </div>
                    <div className="dropdown-user-meta">
                      <strong>{currentUser.name}</strong>
                      <span>{currentUser.email}</span>
                      <div className="dropdown-badges">
                        <span className="role-tag">{getRoleDisplayName(role)}</span>
                        {currentUser.collegeName && (
                          <span className="dropdown-college">
                            {currentUser.collegeName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="dropdown-divider" />

                  {!currentUser?.mustChangePassword && (
                    <button
                      type="button"
                      role="menuitem"
                      className="dropdown-item"
                      onClick={() => go('/profile')}
                    >
                      <span>Profile</span>
                    </button>
                  )}

                  {role === 'STUDENT' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="dropdown-item"
                      onClick={() => go('/my-registrations')}
                    >
                      <span>My Registrations</span>
                    </button>
                  )}

                  {isTeacherRole(role) && !currentUser?.mustChangePassword && (
                    <button
                      type="button"
                      role="menuitem"
                      className="dropdown-item"
                      onClick={() => go('/organiser/events')}
                    >
                      <span>My Events</span>
                    </button>
                  )}

                  {role === 'ADMIN' && (
                    <button
                      type="button"
                      role="menuitem"
                      className="dropdown-item"
                      onClick={() => go('/admin')}
                    >
                      <span>Admin Dashboard</span>
                    </button>
                  )}

                  <div className="dropdown-divider" />

                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item danger"
                    onClick={() => {
                      setDropdownOpen(false)
                      setMenuOpen(false)
                      onLogout()
                    }}
                  >
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <button
                type="button"
                className="btn-outline"
                onClick={() => go('/login')}
              >
                Login
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => go('/register')}
              >
                Register
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Navbar
