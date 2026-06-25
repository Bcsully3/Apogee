import { Link, NavLink } from 'react-router-dom'

const LINKS = [
  { to: '/journey', label: 'Journey' },
  { to: '/learn', label: 'Learn' },
  { to: '/learn/link-budget', label: 'Link Budget' },
  { to: '/learn/spectrum', label: 'Spectrum' },
  { to: '/learn/passes', label: 'Passes' },
  { to: '/track', label: 'Live Track' },
]

export function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-cyan-glow/10 bg-space-900/70 backdrop-blur-md">
      <nav className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
        <Link to="/" className="group flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-lg font-semibold tracking-tight text-slate-100">
            APOGEE
          </span>
          <span className="tlm-label hidden sm:inline">SATCOM FLIGHT SCHOOL</span>
        </Link>

        <div className="flex items-center gap-1">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/learn'}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-cyan-glow/10 text-cyan-glow'
                    : 'text-slate-400 hover:text-slate-100'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  )
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" className="text-cyan-glow">
      <circle cx="16" cy="16" r="6" stroke="currentColor" strokeWidth="1.5" />
      <ellipse cx="16" cy="16" rx="14" ry="6" stroke="currentColor" strokeWidth="1.2" opacity="0.5" transform="rotate(30 16 16)" />
      <circle cx="27.5" cy="9.5" r="1.8" fill="currentColor" />
    </svg>
  )
}
