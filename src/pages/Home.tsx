import { Suspense } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { HeroScene } from '../three/HeroScene'
import { CanvasLoader, Eyebrow } from '../components/ui'
import { COURSES } from '../data/courses'

export function Home() {
  return (
    <div>
      {/* HERO */}
      <section className="relative h-screen w-full overflow-hidden">
        <div className="absolute inset-0">
          <Suspense fallback={<CanvasLoader />}>
            <HeroScene />
          </Suspense>
        </div>

        {/* gradient vignette so text stays readable over the globe */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-space-900 via-space-900/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-space-900 to-transparent" />

        <div className="relative z-10 mx-auto flex h-full max-w-7xl items-center px-5">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <Eyebrow>Interactive · Satellite Communications</Eyebrow>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl">
              The physics of the link,
              <span className="text-cyan-glow text-glow"> made visible.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-300">
              Apogee is a flight school for spacecraft communications — orbital
              mechanics, the RF link budget, spectrum, and live orbit tracking.
              Real engineering, taught through interactive 3D.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/journey"
                className="group inline-flex items-center gap-2 rounded-lg bg-cyan-glow px-5 py-3 font-medium text-space-900 shadow-glow transition-transform hover:scale-[1.03]"
              >
                Begin the Signal's Journey
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link
                to="/learn"
                className="rounded-lg border border-cyan-glow/25 px-5 py-3 font-medium text-slate-200 transition-colors hover:bg-cyan-glow/10"
              >
                Browse the curriculum
              </Link>
            </div>

            <div className="mt-10 flex items-center gap-6 font-mono text-xs text-slate-500">
              <span>5 MODULES</span>
              <span className="h-3 w-px bg-slate-700" />
              <span>SGP4 LIVE PROPAGATION</span>
              <span className="h-3 w-px bg-slate-700" />
              <span>REAL LINK MATH</span>
            </div>
          </motion.div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-float font-mono text-[10px] uppercase tracking-widest text-slate-500">
          ↓ scroll to explore
        </div>
      </section>

      {/* CURRICULUM STRIP */}
      <section className="bg-mission relative border-t border-cyan-glow/10 py-20">
        <div className="mx-auto max-w-7xl px-5">
          <Eyebrow>Curriculum</Eyebrow>
          <h2 className="mt-4 font-display text-3xl font-semibold text-white">
            From orbits to bits — five hands-on modules
          </h2>
          <p className="mt-3 max-w-2xl text-slate-400">
            Each module pairs rigorous content with something you can actually
            manipulate: a camera that flies the signal path, a live link-budget
            calculator, an orbit explorer, and real spacecraft propagated in your browser.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COURSES.map((c) => (
              <Link
                key={c.slug}
                to={c.to}
                className="hud-frame group relative flex flex-col rounded-xl border border-cyan-glow/10 bg-space-800/50 p-5 transition-all hover:-translate-y-1 hover:border-cyan-glow/30 hover:bg-space-700/60"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-600">MOD {c.index}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                      c.level === 'Core'
                        ? 'border-cyan-glow/30 text-cyan-glow/90'
                        : 'border-amber-alert/30 text-amber-alert/90'
                    }`}
                  >
                    {c.level}
                  </span>
                </div>
                <h3 className={`mt-3 font-display text-xl font-semibold ${c.accent}`}>{c.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{c.blurb}</p>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {c.tags.slice(0, 2).map((t) => (
                      <span key={t} className="rounded bg-space-600/70 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">{c.minutes} MIN</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-cyan-glow/10 bg-space-900 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 text-center font-mono text-xs text-slate-600 sm:flex-row sm:text-left">
          <span>APOGEE · SATCOM FLIGHT SCHOOL</span>
          <span>Built with React · Three.js · satellite.js — for the engineers who fly the link.</span>
        </div>
      </footer>
    </div>
  )
}
