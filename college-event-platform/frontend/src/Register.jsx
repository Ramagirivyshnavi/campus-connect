import { useState } from 'react'
import { authApi } from './api/client'

function Register({ onBack, onLogin, onTeacherLogin, onRegisterSuccess }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [collegeCode, setCollegeCode] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleRegister = async (e) => {
    e.preventDefault()
    setMessage('')
    setIsError(false)
    setLoading(true)

    try {
      const data = await authApi.register({
        name,
        email,
        password,
        collegeCode,
      })

      setMessage('Account created! Signing you in...')
      setName('')
      setEmail('')
      setPassword('')
      setCollegeCode('')

      if (onRegisterSuccess) {
        onRegisterSuccess(data)
      }
    } catch (error) {
      setIsError(true)
      setMessage(error.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <button type="button" className="text-back" onClick={onBack}>
          ← Back to Home
        </button>

        <span className="eyebrow">STUDENT SIGNUP</span>
        <h2>Create your student account</h2>
        <p className="auth-subtitle">
          Enter your college code to browse and register for events at your campus.
        </p>

        <form className="stack-form" onSubmit={handleRegister}>
          <div className="field-group">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="reg-email">Email Address</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              autoComplete="email"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              minLength={8}
              autoComplete="new-password"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="reg-college">College Code</label>
            <input
              id="reg-college"
              type="text"
              value={collegeCode}
              onChange={(e) => setCollegeCode(e.target.value)}
              placeholder="e.g. MIT01"
              required
            />
          </div>

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? 'Creating Account...' : 'Create Student Account'}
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

        <p className="auth-switch">
          Already have an account?{' '}
          <button type="button" className="link-button" onClick={onLogin}>
            Student Login
          </button>
          {onTeacherLogin && (
            <>
              {' · '}
              <button type="button" className="link-button" onClick={onTeacherLogin}>
                Teacher / Organiser Login
              </button>
            </>
          )}
        </p>
      </div>
    </section>
  )
}

export default Register
