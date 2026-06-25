import { lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Navbar } from './components/Navbar'
import { CanvasLoader } from './components/ui'

// Code-split routes so the heavy Three.js bundle only loads on 3D pages.
const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })))
const Journey = lazy(() => import('./pages/Journey').then((m) => ({ default: m.Journey })))
const Learn = lazy(() => import('./pages/Learn').then((m) => ({ default: m.Learn })))
const LinkBudget = lazy(() => import('./pages/LinkBudget').then((m) => ({ default: m.LinkBudget })))
const Spectrum = lazy(() => import('./pages/Spectrum').then((m) => ({ default: m.Spectrum })))
const Orbits = lazy(() => import('./pages/Orbits').then((m) => ({ default: m.Orbits })))
const Passes = lazy(() => import('./pages/Passes').then((m) => ({ default: m.Passes })))
const Track = lazy(() => import('./pages/Track').then((m) => ({ default: m.Track })))
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })))

export default function App() {
  const location = useLocation()
  // The Journey and Home hero own the full viewport; other pages scroll under the navbar.
  const isImmersive = location.pathname === '/journey' || location.pathname === '/'

  return (
    <div className="min-h-screen bg-space-900">
      <Navbar />
      <main className={isImmersive ? '' : 'mx-auto max-w-7xl px-5 pb-24 pt-20'}>
        <Suspense fallback={<div className="flex h-[80vh] items-center justify-center"><CanvasLoader /></div>}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<Home />} />
              <Route path="/journey" element={<Journey />} />
              <Route path="/learn" element={<Learn />} />
              <Route path="/learn/link-budget" element={<LinkBudget />} />
              <Route path="/learn/spectrum" element={<Spectrum />} />
              <Route path="/learn/orbits" element={<Orbits />} />
              <Route path="/learn/passes" element={<Passes />} />
              <Route path="/track" element={<Track />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </main>
    </div>
  )
}
