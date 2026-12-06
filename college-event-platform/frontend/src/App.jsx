import { useCallback, useEffect, useState } from 'react'
import './App.css'
import Login from './Login'
import Register from './Register'
import {
  authApi,
  clearStoredAuth,
  collegesApi,
  eventsApi,
  getStoredAuth,
  registrationsApi,
  saveStoredAuth,
} from './api/client'
import Footer from './components/Footer'
import Navbar from './components/Navbar'
import AdminDashboardPage from './pages/AdminDashboardPage'
import EventDetailsPage from './pages/EventDetailsPage'
import ExploreEventsPage from './pages/ExploreEventsPage'
import FirstLoginSetupPage from './pages/FirstLoginSetupPage'
import HomePage from './pages/HomePage'
import MyRegistrationsPage from './pages/MyRegistrationsPage'
import OrganiserDashboardPage from './pages/OrganiserDashboardPage'
import ProfilePage from './pages/ProfilePage'
import { isTeacherRole } from './utils/format'

function normalizeUser(data) {
  if (!data) return null
  return {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
    department: data.department || null,
    mustChangePassword: Boolean(data.mustChangePassword),
    collegeId: data.collegeId || null,
    collegeName: data.collegeName || null,
  }
}

function getCurrentLocationState() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }
}

function App() {
  const [location, setLocation] = useState(getCurrentLocationState)
  const [currentUser, setCurrentUser] = useState(
    () => getStoredAuth()?.user || null
  )
  const [redirectAfterAuth, setRedirectAfterAuth] = useState(null)

  const [events, setEvents] = useState([])
  const [colleges, setColleges] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [eventsError, setEventsError] = useState('')
  const [registeringId, setRegisteringId] = useState(null)
  const [feedbackMap, setFeedbackMap] = useState({})

  const currentPath = location.pathname

  const navigate = useCallback((target) => {
    const [rawPath, rawQuery] = String(target).split('?')
    const pathname = rawPath || '/'
    const search = rawQuery ? `?${rawQuery}` : ''
    const nextUrl = `${pathname}${search}`

    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState({}, '', nextUrl)
    }
    setLocation({ pathname, search })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const onPopState = () => {
      setLocation(getCurrentLocationState())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true)
    setEventsError('')
    try {
      const data = await eventsApi.list()
      setEvents(Array.isArray(data) ? data : [])
    } catch (err) {
      setEventsError(
        err.message || 'Unable to load events. Please check the backend.'
      )
    } finally {
      setLoadingEvents(false)
    }
  }, [])

  const loadPublicColleges = useCallback(async () => {
    try {
      const data = await collegesApi.listPublic()
      setColleges(Array.isArray(data) ? data : [])
    } catch {
      setColleges([])
    }
  }, [])

  useEffect(() => {
    const stored = getStoredAuth()
    if (!stored?.token) return

    authApi
      .getMe()
      .then((profile) => {
        const normalized = normalizeUser(profile)
        saveStoredAuth(stored.token, normalized)
        setCurrentUser(normalized)
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          clearStoredAuth()
          setCurrentUser(null)
        }
      })
  }, [])

  useEffect(() => {
    loadEvents()
  }, [loadEvents, currentUser?.id])

  useEffect(() => {
    loadPublicColleges()
  }, [loadPublicColleges])

  const handleAuthSuccess = (data) => {
    const user = normalizeUser(data)
    saveStoredAuth(data.token, user)
    setCurrentUser(user)
    setFeedbackMap({})

    const role = (user.role || '').toUpperCase()
    if (isTeacherRole(role) && user.mustChangePassword) {
      navigate('/organiser/setup')
      return
    }
    if (redirectAfterAuth) {
      const target = redirectAfterAuth
      setRedirectAfterAuth(null)
      navigate(target)
      return
    }

    if (role === 'ADMIN') {
      navigate('/admin')
    } else if (isTeacherRole(role)) {
      navigate('/organiser')
    } else {
      navigate('/')
    }
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch {
      // Clear local session even if server token already expired
    }
    clearStoredAuth()
    setCurrentUser(null)
    setFeedbackMap({})
    setRedirectAfterAuth(null)
    navigate('/login')
  }

  const handleRegisterForEvent = async (event) => {
    if (!currentUser) {
      setRedirectAfterAuth(
        currentPath === '/' ? '/events' : `${currentPath}${location.search}`
      )
      navigate('/login')
      return
    }

    setRegisteringId(event.id)
    setFeedbackMap((prev) => ({ ...prev, [event.id]: null }))

    try {
      await registrationsApi.register(event.id)
      setFeedbackMap((prev) => ({
        ...prev,
        [event.id]: {
          type: 'success',
          text: 'Successfully registered! View it under My Registrations.',
        },
      }))
      await loadEvents()
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [event.id]: {
          type: 'error',
          text: err.message || 'Registration failed. Please try again.',
        },
      }))
    } finally {
      setRegisteringId(null)
    }
  }

  const handleRequireLogin = (returnTo) => {
    setRedirectAfterAuth(returnTo || '/events')
    navigate('/login')
  }

  const eventDetailMatch = currentPath.match(/^\/events\/(\d+)$/)
  const initialCategory =
    new URLSearchParams(location.search).get('category') || 'ALL'

  const renderPage = () => {
    if (
      currentPath === '/login' ||
      currentPath === '/teacher/login' ||
      currentPath === '/admin/login'
    ) {
      const initialPortal =
        currentPath === '/teacher/login'
          ? 'TEACHER'
          : currentPath === '/admin/login'
            ? 'ADMIN'
            : 'STUDENT'

      return (
        <Login
          key={initialPortal}
          initialPortal={initialPortal}
          onBack={() => navigate('/events')}
          onRegister={() => navigate('/register')}
          onNavigate={navigate}
          onLoginSuccess={handleAuthSuccess}
        />
      )
    }

    if (currentPath === '/register') {
      return (
        <Register
          onBack={() => navigate('/')}
          onLogin={() => navigate('/login')}
          onTeacherLogin={() => navigate('/teacher/login')}
          onRegisterSuccess={handleAuthSuccess}
        />
      )
    }

    if (eventDetailMatch) {
      return (
        <EventDetailsPage
          eventId={Number(eventDetailMatch[1])}
          currentUser={currentUser}
          onBack={() => navigate('/events')}
          onRequireLogin={handleRequireLogin}
          onRegistrationChanged={loadEvents}
        />
      )
    }

    if (currentPath === '/events') {
      return (
        <ExploreEventsPage
          key={initialCategory}
          currentUser={currentUser}
          events={events}
          colleges={colleges}
          loading={loadingEvents}
          error={eventsError}
          initialCategory={initialCategory}
          onRefresh={loadEvents}
          onViewDetails={(id) => navigate(`/events/${id}`)}
          onRegister={handleRegisterForEvent}
          registeringId={registeringId}
          feedbackMap={feedbackMap}
        />
      )
    }

    if (currentPath === '/my-registrations') {
      return (
        <MyRegistrationsPage
          currentUser={currentUser}
          onNavigate={navigate}
          onRegistrationChanged={loadEvents}
        />
      )
    }

    if (currentPath === '/profile') {
      return (
        <ProfilePage
          currentUser={currentUser}
          onNavigate={navigate}
          onLogout={handleLogout}
          onProfileUpdated={(updated) => {
            const stored = getStoredAuth()
            const normalized = normalizeUser(updated)
            if (stored?.token) {
              saveStoredAuth(stored.token, normalized)
            }
            setCurrentUser(normalized)
          }}
        />
      )
    }

    if (
      currentUser &&
      isTeacherRole(currentUser.role) &&
      currentUser.mustChangePassword
    ) {
      return (
        <FirstLoginSetupPage
          currentUser={currentUser}
          onLogout={handleLogout}
          onCompleted={() => {
            const stored = getStoredAuth()
            const updatedUser = { ...currentUser, mustChangePassword: false }
            if (stored?.token) {
              saveStoredAuth(stored.token, updatedUser)
            }
            setCurrentUser(updatedUser)
            navigate('/organiser')
          }}
        />
      )
    }

    if (
      currentPath === '/organiser' ||
      currentPath === '/organiser/create' ||
      currentPath === '/organiser/events' ||
      currentPath === '/organiser/manage' ||
      currentPath === '/organiser/setup'
    ) {
      const section =
        currentPath === '/organiser/create'
          ? 'create'
          : currentPath === '/organiser/events'
            ? 'events'
            : currentPath === '/organiser/manage'
              ? 'manage'
              : 'overview'

      return (
        <OrganiserDashboardPage
          currentUser={currentUser}
          activeSection={section}
          onNavigate={navigate}
          onEventsMutated={loadEvents}
        />
      )
    }

    if (
      currentPath === '/admin' ||
      currentPath === '/admin/colleges' ||
      currentPath === '/admin/teachers' ||
      currentPath === '/admin/organisers'
    ) {
      const adminSection =
        currentPath === '/admin/colleges'
          ? 'colleges'
          : currentPath === '/admin/teachers' || currentPath === '/admin/organisers'
            ? 'organisers'
            : 'dashboard'

      return (
        <AdminDashboardPage
          currentUser={currentUser}
          activeSection={adminSection}
          onNavigate={navigate}
          onCollegesChanged={loadPublicColleges}
        />
      )
    }

    return (
      <HomePage
        currentUser={currentUser}
        events={events}
        colleges={colleges}
        loading={loadingEvents}
        error={eventsError}
        onRetry={loadEvents}
        onNavigate={navigate}
        onViewDetails={(id) => navigate(`/events/${id}`)}
        onRegister={handleRegisterForEvent}
        registeringId={registeringId}
        feedbackMap={feedbackMap}
      />
    )
  }

  return (
    <div className="app-shell">
      <Navbar
        currentPath={currentPath}
        currentUser={currentUser}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
      <main className="main-content">{renderPage()}</main>
      <Footer onNavigate={navigate} />
    </div>
  )
}

export default App
