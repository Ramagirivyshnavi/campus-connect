function Footer({ onNavigate }) {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <a
          className="brand footer-brand"
          href="/"
          onClick={(e) => {
            e.preventDefault()
            onNavigate('/')
          }}
        >
          <span className="brand-icon">C</span>
          <span>CampusConnect</span>
        </a>

        <p>Connecting students, organisers, and colleges in one organised platform.</p>

        <div className="footer-links">
          <a
            href="/events"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('/events')
            }}
          >
            Explore Events
          </a>
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('/login')
            }}
          >
            Student Login
          </a>
          <a
            href="/teacher/login"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('/teacher/login')
            }}
          >
            Teacher Login
          </a>
          <a
            href="/admin/login"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('/admin/login')
            }}
          >
            Admin Login
          </a>
          <a
            href="/register"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('/register')
            }}
          >
            Student Signup
          </a>
        </div>

        <span className="copyright">© 2026 CampusConnect</span>
      </div>
    </footer>
  )
}

export default Footer
