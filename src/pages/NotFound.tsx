import { Link } from 'react-router-dom'
import { Page } from '../components/Page'

export function NotFound() {
  return (
    <Page className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="font-mono text-7xl font-bold text-cyan-glow/30">404</div>
      <h1 className="mt-4 font-display text-2xl font-semibold text-white">Signal lost</h1>
      <p className="mt-2 max-w-md text-slate-400">
        This orbit is empty — the page you're looking for isn't in the constellation.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-cyan-glow px-5 py-3 font-medium text-space-900 shadow-glow transition-transform hover:scale-105"
      >
        Re-acquire signal →
      </Link>
    </Page>
  )
}
