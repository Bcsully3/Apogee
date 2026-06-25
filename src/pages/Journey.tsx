import { Suspense, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { JourneyScene } from '../three/JourneyScene'
import { JOURNEY_STEPS } from '../data/journeySteps'
import { CanvasLoader, Telemetry } from '../components/ui'

export function Journey() {
  const [i, setI] = useState(0)
  const step = JOURNEY_STEPS[i]
  const last = JOURNEY_STEPS.length - 1

  const next = useCallback(() => setI((v) => Math.min(v + 1, last)), [last])
  const prev = useCallback(() => setI((v) => Math.max(v - 1, 0)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev])

  return (
    <div className="fixed inset-0 top-14 overflow-hidden bg-space-900">
      {/* 3D background */}
      <div className="absolute inset-0">
        <Suspense fallback={<CanvasLoader />}>
          <JourneyScene step={step} />
        </Suspense>
      </div>

      {/* top progress bar */}
      <div className="absolute inset-x-0 top-0 z-20 h-0.5 bg-space-700">
        <motion.div
          className="h-full bg-cyan-glow shadow-glow"
          animate={{ width: `${(i / last) * 100}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>

      {/* HUD: top-right mission tag */}
      <div className="pointer-events-none absolute right-5 top-5 z-20 hidden text-right md:block">
        <div className="tlm-label">Reference Link</div>
        <div className="tlm-value text-sm text-slate-300">Ku-band GEO relay</div>
        <div className="tlm-value mt-1 text-xs text-slate-500">14 GHz ↑ / 12 GHz ↓</div>
      </div>

      {/* Left content panel */}
      <div className="absolute inset-y-0 left-0 z-20 flex w-full max-w-md items-center p-5 sm:p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="panel hud-frame w-full p-6"
          >
            <div className="tlm-label text-cyan-glow/80">{step.eyebrow}</div>
            <h2 className="mt-2 font-display text-3xl font-bold text-white">{step.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">{step.body}</p>

            {step.formula && (
              <div className="mt-4 rounded-lg border border-cyan-glow/15 bg-space-900/70 p-3">
                <div className="tlm-value text-base text-cyan-glow">{step.formula.expr}</div>
                <div className="tlm-label mt-1 normal-case tracking-normal text-slate-500">
                  {step.formula.note}
                </div>
                <div className="mt-2 border-t border-cyan-glow/10 pt-2 text-xs leading-relaxed text-slate-300">
                  <span className="font-semibold text-cyan-glow/90">In plain English: </span>
                  {step.formula.plain}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {step.telemetry.map((t) => (
                <Telemetry key={t.label} {...t} />
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom controls */}
      <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 p-5">
        <div className="flex items-center gap-2">
          {JOURNEY_STEPS.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => setI(idx)}
              aria-label={s.title}
              className={`h-2 rounded-full transition-all ${
                idx === i ? 'w-8 bg-cyan-glow shadow-glow' : 'w-2 bg-slate-600 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>

        <div className="panel flex items-center gap-2 p-1.5">
          <button
            onClick={prev}
            disabled={i === 0}
            className="rounded-md px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-cyan-glow/10 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            ← Prev
          </button>
          <span className="px-2 font-mono text-xs text-slate-500">
            {String(i + 1).padStart(2, '0')} / {String(last + 1).padStart(2, '0')}
          </span>
          {i < last ? (
            <button
              onClick={next}
              className="rounded-md bg-cyan-glow px-4 py-2 text-sm font-semibold text-space-900 transition-transform hover:scale-105"
            >
              Next →
            </button>
          ) : (
            <Link
              to="/learn"
              className="rounded-md bg-signal-green px-4 py-2 text-sm font-semibold text-space-900 transition-transform hover:scale-105"
            >
              Continue learning →
            </Link>
          )}
        </div>
        <p className="font-mono text-[10px] uppercase tracking-widest text-slate-600">
          ← → arrow keys to navigate · drag to orbit
        </p>
      </div>
    </div>
  )
}
