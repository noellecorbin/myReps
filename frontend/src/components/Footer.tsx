const year = new Date().getFullYear()

function Footer() {

  return (
    <footer className="site-footer">
      <svg
        className="footer-logo"
        viewBox="0 24 400 40"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="footer-swoosh" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--color-secondary)" />
            <stop offset="1" stopColor="var(--color-primary)" />
          </linearGradient>
        </defs>
        <path
          d="M14 56 C90 45 150 37 205 36 C260 35 335 42 386 52"
          fill="none"
          stroke="url(#footer-swoosh)"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
      <p className="footer-note muted">&copy; {year} MyReps</p>
    </footer>
  )
}

export default Footer
