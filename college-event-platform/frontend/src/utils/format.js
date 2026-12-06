export const EVENT_CATEGORIES = [
  'Technical Fests & Hackathons',
  'Coding Competitions',
  'Workshops & Seminars',
  'Cultural Festivals',
  'Sports Events',
  'College Fests & Campus Activities',
]

export const CATEGORY_CARDS = [
  {
    name: 'Technical Fests & Hackathons',
    description: '24-hour hackathons, robotics expos, and engineering summits.',
    emoji: '💻',
    tone: 'banner-navy',
  },
  {
    name: 'Coding Competitions',
    description: 'Algorithmic contests, ICPC qualifiers, and bug-bounty sprints.',
    emoji: '⚡',
    tone: 'banner-sky',
  },
  {
    name: 'Workshops & Seminars',
    description: 'Hands-on bootcamps, guest lectures, and career masterclasses.',
    emoji: '🛠️',
    tone: 'banner-ice',
  },
  {
    name: 'Cultural Festivals',
    description: 'Music nights, theatre showcases, dance battles, and art fairs.',
    emoji: '🎭',
    tone: 'banner-indigo',
  },
  {
    name: 'Sports Events',
    description: 'Inter-college tournaments, athletics meets, and esports leagues.',
    emoji: '🏆',
    tone: 'banner-royal',
  },
  {
    name: 'College Fests & Campus Activities',
    description: 'Annual college fests, club orientations, and community drives.',
    emoji: '🎓',
    tone: 'banner-slate',
  },
]

const LEGACY_CATEGORY_MAP = {
  tech: 'Technical Fests & Hackathons',
  'technical fests & hackathons': 'Technical Fests & Hackathons',
  coding: 'Coding Competitions',
  'coding competitions': 'Coding Competitions',
  workshop: 'Workshops & Seminars',
  seminar: 'Workshops & Seminars',
  'workshops & seminars': 'Workshops & Seminars',
  cultural: 'Cultural Festivals',
  'cultural festivals': 'Cultural Festivals',
  sports: 'Sports Events',
  'sports events': 'Sports Events',
  general: 'College Fests & Campus Activities',
  'college fests & campus activities': 'College Fests & Campus Activities',
}

export function normalizeCategory(category) {
  if (!category) return 'College Fests & Campus Activities'
  const key = String(category).trim().toLowerCase()
  return LEGACY_CATEGORY_MAP[key] || category
}

export function matchesCategory(eventCategory, selectedCategory) {
  if (!selectedCategory || selectedCategory === 'ALL') return true
  return normalizeCategory(eventCategory).toLowerCase() === selectedCategory.toLowerCase()
}

export function getCategoryVisual(category, title = '') {
  const normalized = normalizeCategory(category)
  const found = CATEGORY_CARDS.find((c) => c.name === normalized)
  if (found) {
    return { label: found.name, emoji: found.emoji, tone: found.tone }
  }
  const lowerTitle = (title || '').toLowerCase()
  if (lowerTitle.includes('sport')) {
    return { label: normalized, emoji: '🏆', tone: 'banner-royal' }
  }
  if (lowerTitle.includes('hack') || lowerTitle.includes('code')) {
    return { label: normalized, emoji: '💻', tone: 'banner-navy' }
  }
  return { label: normalized, emoji: '🎓', tone: 'banner-sky' }
}

export function formatDateTime(value) {
  if (!value) return 'To be announced'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'To be announced'
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function toInputDateTime(value) {
  if (!value) return ''
  return String(value).slice(0, 16)
}

export function isDeadlinePassed(event) {
  if (!event?.registrationDeadline) return false
  return new Date() > new Date(event.registrationDeadline)
}

export function isEventStarted(event) {
  if (!event?.eventDate) return false
  return new Date() > new Date(event.eventDate)
}

export function getEventAvailability(event) {
  const status = (event?.status || 'UPCOMING').toUpperCase()
  if (status === 'CANCELLED') {
    return { label: 'Cancelled', tone: 'badge-danger', canRegister: false, reason: 'Event cancelled' }
  }
  if (status === 'DRAFT') {
    return { label: 'Draft', tone: 'badge-muted', canRegister: false, reason: 'Not published' }
  }
  if (status === 'CLOSED') {
    return { label: 'Closed', tone: 'badge-muted', canRegister: false, reason: 'Registration closed' }
  }
  if (isEventStarted(event)) {
    return { label: 'Ended', tone: 'badge-muted', canRegister: false, reason: 'Event has started' }
  }
  if (isDeadlinePassed(event)) {
    return { label: 'Deadline Passed', tone: 'badge-warning', canRegister: false, reason: 'Deadline passed' }
  }
  if ((event?.remainingCapacity ?? 0) <= 0) {
    return { label: 'Full', tone: 'badge-warning', canRegister: false, reason: 'Event is full' }
  }
  return { label: 'Open', tone: 'badge-success', canRegister: true, reason: '' }
}

export function getInitials(name) {
  if (!name) return 'U'
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function isTeacherRole(role) {
  const upper = (role || '').toUpperCase()
  return upper === 'TEACHER' || upper === 'ORGANISER'
}

export function getRoleDisplayName(role) {
  const upper = (role || '').toUpperCase()
  if (upper === 'TEACHER' || upper === 'ORGANISER') return 'Teacher (Organiser)'
  if (upper === 'ADMIN') return 'Platform Admin'
  if (upper === 'STUDENT') return 'Student'
  return upper || 'Member'
}
