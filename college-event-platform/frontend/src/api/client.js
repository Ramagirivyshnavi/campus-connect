const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'

const AUTH_STORAGE_KEY = 'campusconnect_auth'

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.token || !parsed?.user) return null
    return parsed
  } catch {
    return null
  }
}

export function saveStoredAuth(token, user) {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token, user }))
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_STORAGE_KEY)
}

async function request(path, options = {}) {
  const stored = getStoredAuth()
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(stored?.token ? { Authorization: `Bearer ${stored.token}` } : {}),
    ...options.headers,
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { message: text }
    }
  }

  if (!response.ok) {
    const err = new Error(
      data?.message || data?.error || `Request failed (${response.status})`
    )
    err.status = response.status
    err.data = data
    throw err
  }

  return data
}

export const authApi = {
  register: (payload) =>
    request('/api/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    request('/api/users/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request('/api/users/logout', {
      method: 'POST',
    }),
  getMe: () => request('/api/users/me'),
  updateMe: (payload) =>
    request('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload) =>
    request('/api/users/me/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}

export const eventsApi = {
  list: (params = {}) => {
    const query = new URLSearchParams()
    if (params.search) query.set('search', params.search)
    if (params.category && params.category !== 'ALL') {
      query.set('category', params.category)
    }
    if (params.status && params.status !== 'ALL') {
      query.set('status', params.status)
    }
    if (params.collegeId) {
      query.set('collegeId', String(params.collegeId))
    }
    const qs = query.toString()
    return request(`/api/events${qs ? `?${qs}` : ''}`)
  },
  getById: (id) => request(`/api/events/${id}`),
  create: (payload) =>
    request('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateStatus: (id, status) =>
    request(`/api/events/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
}

export const registrationsApi = {
  register: (eventId) =>
    request('/api/registrations', {
      method: 'POST',
      body: JSON.stringify({ eventId }),
    }),
  myRegistrations: () => request('/api/registrations/my'),
  cancel: (registrationId) =>
    request(`/api/registrations/${registrationId}/cancel`, {
      method: 'PATCH',
    }),
}

export const organiserApi = {
  myEvents: () => request('/api/organiser/events'),
  eventRegistrations: (eventId) =>
    request(`/api/organiser/events/${eventId}/registrations`),
}

export const collegesApi = {
  listPublic: () => request('/api/colleges/public'),
  listAll: () => request('/api/colleges'),
  generateCode: (name) =>
    request(
      `/api/colleges/generate-code${name ? `?name=${encodeURIComponent(name)}` : ''}`
    ),
  create: (payload) =>
    request('/api/colleges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    request(`/api/colleges/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  setStatus: (id, active) =>
    request(`/api/colleges/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
}

export const adminApi = {
  stats: () => request('/api/admin/stats'),
  listOrganisers: () => request('/api/admin/teachers'),
  createOrganiser: (payload) =>
    request('/api/admin/teachers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listAdmins: () => request('/api/admin/admins'),
  createAdmin: (payload) =>
    request('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  setUserStatus: (id, active) =>
    request(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
  assignOrganiserCollege: (id, collegeId) =>
    request(`/api/admin/teachers/${id}/college`, {
      method: 'PATCH',
      body: JSON.stringify({ collegeId }),
    }),
}
