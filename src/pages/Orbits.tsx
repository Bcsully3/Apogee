import { useMemo, useState } from 'react'
import { Page } from '../components/Page'
import { Eyebrow, Divider } from '../components/ui'
import { Info } from '../components/InfoTip'
import {
  ORBIT_REGIMES, orbitalVelocity, orbitalPeriodSec, propagationDelayMs,
  coverageHalfAngleDeg, maxDopplerKHz, slantRange, formatPeriod,
} from '../lib/orbital'
import { EARTH_RADIUS_KM, GEO_ALTITUDE_KM } from '../lib/rf'

export function Orbits() {
  const [alt, setAlt] = useState(550) // Starlink-ish default

  const v = orbitalVelocity(alt)
  const period = orbitalPeriodSec(alt)
  const range = slantRange(alt, 10) // at 10° elevation
  const delay = propagationDelayMs(range)
  const cover = coverageHalfAngleDeg(alt)
  const doppler = maxDopplerKHz(alt, 12)

  const regime = useMemo(
    () => ORBIT_REGIMES.find((r) => alt >= r.altKm[0] && alt <= r.altKm[1]) ?? ORBIT_REGIMES[2],
    [alt],
  )

  // SVG geometry: Earth radius fixed, orbit scaled logarithmically so LEO→GEO all read.
  const cx = 150, cy = 150
  const earthPx = 60
  const maxAlt = GEO_ALTITUDE_KM
  const orbitPx = earthPx + (Math.log(alt + 1) / Math.log(maxAlt + 1)) * 90
  const satAngle = -0.6
  const satX = cx + Math.cos(satAngle) * orbitPx
  const satY = cy + Math.sin(satAngle) * orbitPx

  return (
    <Page>
      <Eyebrow>Module 01 · Core</Eyebrow>
      <h1 className="mt-4 font-display text-4xl font-bold text-white">Orbital Mechanics</h1>
      <p className="mt-3 max-w-3xl text-lg text-slate-400">
        Altitude is destiny. It fixes how fast a satellite must travel, how long
        it takes to circle the Earth, how much ground it sees, and the latency of
        every bit it relays. Drag the altitude and watch the tradeoffs that
        separate Starlink from GPS from a TV satellite.
      </p>

      <div className="mt-4 flex items-start gap-3 rounded-lg border border-cyan-glow/20 bg-cyan-glow/5 p-3">
        <span className="mt-0.5 text-cyan-glow">💡</span>
        <p className="text-sm text-slate-300">
          Try it: drag <span className="text-slate-100">Altitude</span> from low to high and watch the orbit
          grow while the satellite slows down and latency climbs. Hover any{' '}
          <span className="font-serif italic text-cyan-glow">ⓘ</span> for a plain-English explanation.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        {/* Visualization */}
        <div className="panel flex flex-col items-center p-6">
          <svg viewBox="0 0 300 300" className="w-full max-w-sm">
            {/* orbit ring */}
            <circle cx={cx} cy={cy} r={orbitPx} fill="none" stroke="#38e1ff" strokeWidth={1} strokeDasharray="3 4" opacity={0.5} />
            {/* atmosphere */}
            <circle cx={cx} cy={cy} r={earthPx + 4} fill="#38e1ff" opacity={0.08} />
            {/* earth */}
            <defs>
              <radialGradient id="earthGrad" cx="40%" cy="35%">
                <stop offset="0%" stopColor="#2a6cb0" />
                <stop offset="70%" stopColor="#123a66" />
                <stop offset="100%" stopColor="#06121f" />
              </radialGradient>
            </defs>
            <circle cx={cx} cy={cy} r={earthPx} fill="url(#earthGrad)" stroke="#1a4a7a" strokeWidth={1} />
            {/* line to sat (slant) */}
            <line x1={cx - earthPx * 0.6} y1={cy + earthPx * 0.55} x2={satX} y2={satY} stroke="#ffb547" strokeWidth={1} strokeDasharray="2 2" opacity={0.7} />
            {/* satellite */}
            <g transform={`translate(${satX},${satY})`}>
              <circle r={6} fill="#38e1ff" opacity={0.25} />
              <rect x={-3} y={-3} width={6} height={6} fill="#e6edf6" />
              <rect x={-9} y={-1.5} width={5} height={3} fill="#1b3a6b" />
              <rect x={4} y={-1.5} width={5} height={3} fill="#1b3a6b" />
            </g>
            <text x={cx} y={cy + 4} fill="#7fb0e6" fontSize={11} fontFamily="monospace" textAnchor="middle">EARTH</text>
          </svg>

          <div className="mt-4 w-full">
            <div className="flex items-baseline justify-between">
              <span className="flex items-center">
                <label className="tlm-label">Altitude</label>
                <Info id="altitude" />
              </span>
              <span className="tlm-value text-lg text-cyan-glow">{alt.toLocaleString()} <span className="text-sm text-slate-500">km</span></span>
            </div>
            <input
              type="range" min={160} max={GEO_ALTITUDE_KM} step={10} value={alt}
              onChange={(e) => setAlt(parseFloat(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-space-600 accent-cyan-glow"
            />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-600">
              <button onClick={() => setAlt(420)} className="hover:text-cyan-glow">ISS 420</button>
              <button onClick={() => setAlt(550)} className="hover:text-cyan-glow">Starlink 550</button>
              <button onClick={() => setAlt(20200)} className="hover:text-cyan-glow">GPS 20.2k</button>
              <button onClick={() => setAlt(GEO_ALTITUDE_KM)} className="hover:text-cyan-glow">GEO 35.8k</button>
            </div>
          </div>
        </div>

        {/* Live metrics */}
        <div className="flex flex-col gap-6">
          <div className="panel hud-frame p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center">
                  <div className="tlm-label">Orbital Regime</div>
                  <Info id="orbitRegime" />
                </div>
                <div className="font-display text-4xl font-bold text-cyan-glow">{regime.name}</div>
              </div>
              <div className="text-right">
                <div className="flex items-center justify-end">
                  <div className="tlm-label">Round-trip Latency</div>
                  <Info id="roundTripLatency" />
                </div>
                <div className="tlm-value text-2xl font-bold text-amber-alert">{(delay * 2).toFixed(0)} ms</div>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-400">{regime.note}</p>
          </div>

          <div className="panel p-6">
            <h2 className="font-display text-lg font-semibold text-slate-200">Derived Orbital Parameters</h2>
            <Divider />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <M label="Velocity" value={`${v.toFixed(2)} km/s`} tone="good" info="orbitalVelocity" />
              <M label="Period" value={formatPeriod(period)} info="orbitalPeriod" />
              <M label="Slant Range" value={`${range.toLocaleString(undefined, { maximumFractionDigits: 0 })} km`} info="slantRange" />
              <M label="One-way Delay" value={`${delay.toFixed(1)} ms`} info="oneWayDelay" />
              <M label="Earth Coverage" value={`${cover.toFixed(1)}°`} info="earthCoverage" />
              <M label="Max Doppler @12GHz" value={`${doppler.toFixed(0)} kHz`} tone="warn" info="maxDoppler" />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              At {alt.toLocaleString()} km a satellite circles Earth every{' '}
              <span className="text-slate-300">{formatPeriod(period)}</span>. The{' '}
              <span className="text-slate-300">{doppler.toFixed(0)} kHz</span> Doppler shift is why LEO
              terminals must continuously retune — and why fast handover between
              satellites is the central engineering problem of mega-constellations.
            </p>
          </div>

          <div className="rounded-xl border border-cyan-glow/10 bg-space-800/40 p-5">
            <h3 className="font-display text-base font-semibold text-cyan-glow">Why GEO sits at exactly 35,786 km</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Set the orbital period equal to one sidereal day (23h 56m) and solve
              Kepler's third law for radius. The satellite then revolves in lockstep
              with the Earth's rotation, appearing to hang motionless over one
              longitude — perfect for fixed dishes, at the cost of a quarter-second
              one-way light delay.
            </p>
          </div>
        </div>
      </div>

      {/* regime table */}
      <div className="panel mt-6 overflow-hidden">
        <div className="grid grid-cols-12 border-b border-cyan-glow/10 px-5 py-3 tlm-label">
          <div className="col-span-2">Regime</div>
          <div className="col-span-3">Altitude</div>
          <div className="col-span-2">Latency</div>
          <div className="col-span-5">Notes</div>
        </div>
        {ORBIT_REGIMES.map((r) => (
          <div key={r.name} className={`grid grid-cols-12 items-center px-5 py-3 text-sm ${regime.name === r.name ? 'bg-cyan-glow/5' : ''}`}>
            <div className="col-span-2 font-display font-semibold text-cyan-glow">{r.name}</div>
            <div className="col-span-3 tlm-value text-slate-300">
              {r.altKm[0] === r.altKm[1] ? `${r.altKm[0].toLocaleString()} km` : `${r.altKm[0].toLocaleString()}–${r.altKm[1].toLocaleString()} km`}
            </div>
            <div className="col-span-2 tlm-value text-amber-alert">{r.latencyMs}</div>
            <div className="col-span-5 text-slate-400">{r.example} — {r.note}</div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-center font-mono text-[11px] text-slate-600">
        EARTH_RADIUS = {EARTH_RADIUS_KM} km · μ = 398,600 km³/s² · computed live with a two-body model
      </p>
    </Page>
  )
}

function M({
  label, value, tone = 'normal', info,
}: {
  label: string; value: string; tone?: 'normal' | 'good' | 'warn'; info?: string
}) {
  const color = tone === 'good' ? 'text-signal-green' : tone === 'warn' ? 'text-amber-alert' : 'text-slate-100'
  return (
    <div className="rounded-md border border-cyan-glow/10 bg-space-800/60 px-3 py-2">
      <div className="flex items-center">
        <div className="tlm-label">{label}</div>
        {info && <Info id={info} />}
      </div>
      <div className={`tlm-value text-sm font-medium ${color}`}>{value}</div>
    </div>
  )
}
