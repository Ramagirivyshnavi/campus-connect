import { useState } from 'react'
import { authApi } from './api/client'

const PORTAL_META = {
  STUDENT: {
    eyebrow: 'STUDENT PORTAL',
    title: 'Student Login',
    subtitle: 'Sign in with your student account to explore and register for campus events.',
    placeholder: 'student@college.edu',
  },
  TEACHER: {
    eyebrow: 'FACULTY & ORGANISER PORTAL',
    title: 'Teacher / Organiser Login',
    subtitle:
      'Sign in with the teacher account provisioned by your college administrator.',
    placeholder: 'faculty@college.edu',
  },
  ADMIN: {
    eyebrow: 'PLATFORM ADMINISTRATION',
    title: 'Admin Login',
    subtitle: 'Authorised platform administrators only.',
    placeholder: 'admin@campusconnect.edu',
  },
}

function Login({
  initialPortal = 'STUDENT',
  onBack,
  onLoginSuccess,
  onRegister,
  onNavigate,
}) {
  const [portal, setPortal] = useState(initialPortal)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(false)

  const meta = PORTAL_META[portal] || PORTAL_META.STUDENT

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal)
    setMessage('')
    setIsError(false)
    if (onNavigate) {
      const target =
        nextPortal === 'TEACHER'
          ? '/teacher/login'
          : nextPortal === 'ADMIN'
            ? '/admin/login'
            : '/login'
      onNavigate(target)
    }
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setMessage('')
    setIsError(false)
    setLoading(true)

    try {
      const data = await authApi.login({ email, password, portal })
      setMessage(`Login successful! Welcome, ${data.name}`)
      if (onLoginSuccess) {
        onLoginSuccess(data)
      }
    } catch (error) {
      setIsError(true)
      setMessage(error.message || 'Unable to log in.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <button type="button" className="text-back" onClick={onBack}>
          ← Back to Events
        </button>

        <div className="portal-tabs" role="tablist" aria-label="Login portal selection">
          <button
            type="button"
            role="tab"
            aria-selected={portal === 'STUDENT'}
            className={`portal-tab ${portal === 'STUDENT' ? 'active' : ''}`}
            onClick={() => switchPortal('STUDENT')}
          >
            Student
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={portal === 'TEACHER'}
            className={`portal-tab ${portal === 'TEACHER' ? 'active' : ''}`}
            onClick={() => switchPortal('TEACHER')}
          >
            Teacher / Organiser
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={portal === 'ADMIN'}
            className={`portal-tab ${portal === 'ADMIN' ? 'active' : ''}`}
            onClick={() => switchPortal('ADMIN')}
          >
            Admin
          </button>
        </div>

        <span className="eyebrow">{meta.eyebrow}</span>
        <h2>{meta.title}</h2>
        <p className="auth-subtitle">{meta.subtitle}</p>

        <form className="stack-form" onSubmit={handleLogin}>
          <div className="field-group">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={meta.placeholder}
              autoComplete="email"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? 'Signing in...' : `Sign In to ${portal === 'STUDENT' ? 'Student' : portal === 'TEACHER' ? 'Organiser' : 'Admin'} Portal`}
          </button>
        </form>

        {message && (
          <div
            className={`alert ${isError ? 'alert-error' : 'alert-success'}`}
            role="status"
            aria-live="polite"
          >
            {message}
          </div>
        )}

        {portal === 'STUDENT' && (
          <p className="auth-switch">
            New student on CampusConnect?{' '}
            <button type="button" className="link-button" onClick={onRegister}>
              Create a student account
            </button>
          </p>
        )}

        {portal === 'TEACHER' && (
          <p className="auth-note">
            Only authorised faculty and teachers can serve as event organisers.
            Contact your college administrator if you need an account provisioned.
          </p>
        )}

        {portal === 'ADMIN' && (
          <p className="auth-note">
            Public admin registration is disabled. Use your configured platform administrator account.
          </p>
        )}
      </div>
    </section>
  )
}

export default Login
