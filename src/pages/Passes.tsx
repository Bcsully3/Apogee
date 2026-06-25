import { useEffect, useMemo, useState } from 'react'
import { Page } from '../components/Page'
import { Eyebrow, Divider, CanvasLoader } from '../components/ui'
import { Info } from '../components/InfoTip'
import {
  STATIONS, predictPasses, samplePass, lookAngle, azToCompass,
  formatDuration, formatCountdown, type Pass, type PassSample,
} from '../lib/passes'
import { loadSatellites, GROUP_META, type TrackedSat, type SatGroup, type DataSource } from '../lib/tle'
import { computeLinkBudget, type LinkBudgetInputs } from '../lib/rf'

// Representative spaceborne X-band downlink used for the Doppler curve and the
// link snapshot, so the geometry of a pass connects to a real RF result.
const DOWNLINK_GHZ = 8.2
const DOWNLINK_HZ = DOWNLINK_GHZ * 1e9

const LINK_BASE: Omit<LinkBudgetInputs, 'distanceKm'> = {
  txPowerW: 6,
  txDiameterM: 0.6,
  rxDiameterM: 3.7,
  freqGHz: DOWNLINK_GHZ,
  systemTempK: 120,
  bandwidthMHz: 100,
  dataRateMbps: 150,
  atmosphericLossDb: 0.5,
  rainFadeDb: 0,
  otherLossesDb: 1.5,
  efficiency: 0.6,
  requiredEbN0Db: 6,
}

const fmtUTC = (d: Date) => d.toISOString().slice(11, 19)

export function Passes() {
  const [sats, setSats] = useState<TrackedSat[]>([])
  const [, setSource] = useState<DataSource>('sample')
  const [loading, setLoading] = useState(true)
  const [stationId, setStationId] = useState('vandenberg')
  const [satIdx, setSatIdx] = useState(0)
  const [minEl, setMinEl] = useState(5)
  const [horizonHours, setHorizonHours] = useState(24)
  const [selPass, setSelPass] = useState(0)
  const [now, setNow] = useState(() => new Date())

  // Live clock for countdowns and the "visible now" readout.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    let alive = true
    loadSatellites().then(({ sats, source }) => {
      if (!alive) return
      setSats(sats)
      setSource(source)
      setLoading(false)
      const iss = sats.findIndex((s) => s.name.includes('ISS'))
      setSatIdx(iss >= 0 ? iss : 0)
    })
    return () => {
      alive = false
    }
  }, [])

  const station = STATIONS.find((s) => s.id === stationId) ?? STATIONS[0]
  const sat = sats[satIdx]

  // Predict passes. Keyed on the real inputs only (NOT `now`), so the schedule
  // is stable second-to-second; the search anchor is captured at compute time.
  const passes = useMemo(() => {
    if (!sat) return [] as Pass[]
    return predictPasses(sat.satrec, station, {
      fromDate: new Date(),
      horizonHours,
      minElevationDeg: minEl,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sat, station.id, minEl, horizonHours])

  useEffect(() => setSelPass(0), [passes])

  const pass = passes[selPass]
  const samples = useMemo(() => {
    if (!sat || !pass) return [] as PassSample[]
    return samplePass(sat.satrec, station, pass, DOWNLINK_HZ)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sat, station.id, pass])

  const liveLook = sat ? lookAngle(sat.satrec, station, now) : null
  const visibleNow = !!liveLook && liveLook.elDeg >= minEl
  const nextPass = passes.find((p) => p.aos > now)

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <CanvasLoader />
      </div>
    )
  }

  return (
    <Page>
      <Eyebrow>Module 05 · Ground Segment</Eyebrow>
      <h1 className="mt-4 font-display text-4xl font-bold text-white">Ground-Station Pass Predictor</h1>
      <p className="mt-3 max-w-3xl text-lg text-slate-400">
        A satellite is only useful when you can talk to it. This is the question
        every ground system answers first: given a station on Earth and a
        spacecraft overhead, <em>when</em> does it come into view, <em>where</em>{' '}
        do I point, and <em>how good</em> is the link while it's up. Each contact
        below is computed live from the satellite's TLE with the same SGP4 model
        and look-angle geometry flown in production.
      </p>

      <div className="mt-4 flex items-start gap-3 rounded-lg border border-cyan-glow/20 bg-cyan-glow/5 p-3">
        <span className="mt-0.5 text-cyan-glow">💡</span>
        <p className="text-sm text-slate-300">
          Try it: move the <span className="text-slate-100">station</span> from mid-latitude Vandenberg up
          toward the poles (Svalbard, Fairbanks) and down to equatorial Kourou, and watch the schedule
          reshape — station latitude decides everything. Pick a{' '}
          <span className="text-slate-100">pass</span> from the schedule to see its arc across the sky,
          its Doppler S-curve, and how the link strengthens toward closest approach. Hover any{' '}
          <span className="font-serif italic text-cyan-glow">ⓘ</span> for plain-English explanations.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* ---- Controls ---- */}
        <div className="panel flex flex-col gap-5 p-5">
          {/* Station */}
          <div>
            <div className="flex items-center">
              <span className="tlm-label">Ground Station</span>
              <Info id="groundStation" />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STATIONS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStationId(s.id)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                    s.id === stationId
                      ? 'bg-cyan-glow text-space-900'
                      : 'border border-cyan-glow/20 text-slate-300 hover:bg-cyan-glow/10'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <div className="tlm-value mt-2 text-xs text-slate-400">{station.place}</div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{station.note}</p>
          </div>

          <Divider />

          {/* Satellite */}
          <div>
            <span className="tlm-label">Satellite</span>
            <select
              value={satIdx}
              onChange={(e) => setSatIdx(Number(e.target.value))}
              className="mt-2 w-full rounded-md border border-cyan-glow/20 bg-space-800 px-3 py-2 font-mono text-sm text-slate-200 outline-none focus:border-cyan-glow/60"
            >
              {(Object.keys(GROUP_META) as SatGroup[]).map((g) => {
                const opts = sats.map((s, i) => ({ s, i })).filter(({ s }) => s.group === g)
                if (opts.length === 0) return null
                return (
                  <optgroup key={g} label={GROUP_META[g].label}>
                    {opts.map(({ s, i }) => (
                      <option key={i} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                )
              })}
            </select>
          </div>

          {/* Min elevation */}
          <div>
            <div className="flex items-baseline justify-between">
              <span className="flex items-center">
                <span className="tlm-label">Min Elevation (Mask)</span>
                <Info id="maskAngle" />
              </span>
              <span className="tlm-value text-sm text-cyan-glow">{minEl}°</span>
            </div>
            <input
              type="range" min={0} max={30} step={1} value={minEl}
              onChange={(e) => setMinEl(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-space-600 accent-cyan-glow"
            />
          </div>

          {/* Lookahead */}
          <div>
            <span className="tlm-label">Search Window</span>
            <div className="mt-2 flex gap-1.5">
              {[24, 48].map((h) => (
                <button
                  key={h}
                  onClick={() => setHorizonHours(h)}
                  className={`flex-1 rounded px-3 py-1.5 font-mono text-xs transition-colors ${
                    horizonHours === h ? 'bg-cyan-glow text-space-900' : 'border border-cyan-glow/20 text-slate-300 hover:bg-cyan-glow/10'
                  }`}
                >
                  Next {h}h
                </button>
              ))}
            </div>
          </div>

          <Divider />

          {/* Visible now */}
          <div className="rounded-lg border border-cyan-glow/10 bg-space-900/50 p-3">
            <div className="flex items-center justify-between">
              <span className="tlm-label">Right Now</span>
              <span className="tlm-value text-[11px] text-slate-500">{fmtUTC(now)} UTC</span>
            </div>
            {visibleNow ? (
              <div className="mt-2 flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-signal-green" />
                <span className="font-display text-sm font-semibold text-signal-green">IN VIEW</span>
                <span className="ml-auto font-mono text-xs text-slate-300">
                  el {liveLook!.elDeg.toFixed(0)}° · az {liveLook!.azDeg.toFixed(0)}° · {liveLook!.rangeKm.toFixed(0)} km
                </span>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-600" />
                <span className="text-sm text-slate-400">Below horizon</span>
                <span className="ml-auto font-mono text-xs text-cyan-glow">
                  {nextPass ? `AOS ${formatCountdown(nextPass.aos, now)}` : 'no pass in window'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ---- Schedule ---- */}
        <div className="panel overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-cyan-glow/10 px-5 py-3">
            <h2 className="flex items-center font-display text-lg font-semibold text-slate-200">
              Contact Schedule
              <Info id="pass" />
            </h2>
            <span className="tlm-value text-xs text-slate-500">
              {passes.length} pass{passes.length === 1 ? '' : 'es'} · next {horizonHours}h
            </span>
          </div>

          {passes.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-slate-400">
              No passes above {minEl}° in the next {horizonHours}h.
              <div className="mt-1 text-xs text-slate-500">
                A station only sees satellites whose orbit reaches near its latitude — a low-inclination
                satellite never rises at a far-polar site. Try a station closer to the satellite's ground
                track, lower the mask, or pick a different satellite.
              </div>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-12 px-5 py-2 tlm-label">
                <div className="col-span-1">#</div>
                <div className="col-span-3">AOS (UTC)</div>
                <div className="col-span-2">Max El</div>
                <div className="col-span-3">Track</div>
                <div className="col-span-3 text-right">Duration</div>
              </div>
              <div className="max-h-[260px] overflow-y-auto">
                {passes.map((p, i) => {
                  const active = i === selPass
                  const quality = p.maxElDeg >= 45 ? 'text-signal-green' : p.maxElDeg >= 20 ? 'text-cyan-glow' : 'text-amber-alert'
                  return (
                    <button
                      key={i}
                      onClick={() => setSelPass(i)}
                      className={`grid w-full grid-cols-12 items-center border-t border-cyan-glow/5 px-5 py-2.5 text-left font-mono text-xs transition-colors ${
                        active ? 'bg-cyan-glow/10' : 'hover:bg-space-700/50'
                      }`}
                    >
                      <div className="col-span-1 text-slate-500">{i + 1}</div>
                      <div className="col-span-3 text-slate-200">
                        {fmtUTC(p.aos)}
                        <span className="ml-2 text-[10px] text-slate-500">{formatCountdown(p.aos, now)}</span>
                      </div>
                      <div className={`col-span-2 font-semibold ${quality}`}>{p.maxElDeg.toFixed(0)}°</div>
                      <div className="col-span-3 text-slate-400">
                        {azToCompass(p.aosAzDeg)} → {azToCompass(p.losAzDeg)}
                        {p.clipped && <span className="ml-1 text-[10px] text-slate-600">(clipped)</span>}
                      </div>
                      <div className="col-span-3 text-right text-slate-300">{formatDuration(p.durationSec)}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---- Selected pass detail ---- */}
      {pass && samples.length > 1 && (
        <PassDetail pass={pass} samples={samples} satName={sat?.name ?? ''} stationName={station.name} minEl={minEl} />
      )}

      <p className="mt-6 text-center font-mono text-[11px] text-slate-600">
        SGP4 propagation · ECI→ECF→topocentric look angles · Doppler from line-of-sight range-rate at {DOWNLINK_GHZ} GHz
      </p>
    </Page>
  )
}

function PassDetail({
  pass, samples, satName, stationName, minEl,
}: {
  pass: Pass; samples: PassSample[]; satName: string; stationName: string; minEl: number
}) {
  const minRange = Math.min(...samples.map((s) => s.rangeKm))
  const maxRange = Math.max(...samples.map((s) => s.rangeKm))
  const peakDoppler = Math.max(...samples.map((s) => Math.abs(s.dopplerHz)))

  const marginAt = (distanceKm: number) => computeLinkBudget({ ...LINK_BASE, distanceKm }).linkMarginDb
  const marginTca = marginAt(minRange)
  const marginHorizon = marginAt(maxRange)
  const oneWayMsTca = (minRange / 299_792.458) * 1000

  return (
    <div className="panel mt-6 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-slate-200">
          Pass Detail · <span className="text-cyan-glow">{satName}</span> over {stationName}
        </h2>
        <span className="tlm-value text-xs text-slate-500">
          {fmtUTC(pass.aos)} → {fmtUTC(pass.los)} UTC
        </span>
      </div>
      <Divider />

      <div className="mt-5 grid gap-6 lg:grid-cols-[300px_1fr]">
        {/* Sky plot */}
        <div className="flex flex-col items-center">
          <div className="flex items-center self-start">
            <span className="tlm-label">Sky Track</span>
            <Info id="skyPlot" />
          </div>
          <SkyPlot samples={samples} pass={pass} minEl={minEl} />
          <div className="mt-2 flex gap-4 font-mono text-[10px] text-slate-500">
            <span><span className="text-signal-green">●</span> AOS</span>
            <span><span className="text-amber-alert">●</span> TCA</span>
            <span><span className="text-signal-red">●</span> LOS</span>
          </div>
        </div>

        {/* Charts */}
        <div className="flex flex-col gap-5">
          <div>
            <div className="flex items-center">
              <span className="tlm-label">Elevation Profile</span>
              <Info id="elevationAngle" />
            </div>
            <ElevationChart samples={samples} minEl={minEl} />
          </div>
          <div>
            <div className="flex items-center">
              <span className="tlm-label">Doppler Shift @ {DOWNLINK_GHZ} GHz</span>
              <Info id="tca" />
            </div>
            <DopplerChart samples={samples} />
          </div>
        </div>
      </div>

      {/* metrics */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Metric label="Max Elevation" value={`${pass.maxElDeg.toFixed(1)}°`} info="maxElevation" tone={pass.maxElDeg >= 30 ? 'good' : 'normal'} />
        <Metric label="Duration" value={formatDuration(pass.durationSec)} />
        <Metric label="Min Range (TCA)" value={`${minRange.toFixed(0)} km`} info="tca" />
        <Metric label="1-way Delay (TCA)" value={`${oneWayMsTca.toFixed(1)} ms`} />
        <Metric label="Peak Doppler" value={`±${(peakDoppler / 1000).toFixed(1)} kHz`} info="maxDoppler" tone="warn" />
        <Metric label="Pass Direction" value={`${azToCompass(pass.aosAzDeg)} → ${azToCompass(pass.losAzDeg)}`} />
      </div>

      {/* link tie-in */}
      <div className="mt-4 rounded-lg border border-amber-alert/20 bg-amber-alert/5 p-4">
        <div className="tlm-label text-amber-alert/80">Link Margin Across the Pass · X-band downlink, 3.7 m dish</div>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Geometry drives the link. At closest approach the slant range is{' '}
          <span className="font-mono text-slate-100">{minRange.toFixed(0)} km</span> and the same downlink closes with{' '}
          <span className={`font-mono ${marginTca >= 0 ? 'text-signal-green' : 'text-signal-red'}`}>
            {marginTca >= 0 ? '+' : ''}{marginTca.toFixed(1)} dB
          </span>{' '}
          of margin — but down at the {minEl}° horizon the path stretches to{' '}
          <span className="font-mono text-slate-100">{maxRange.toFixed(0)} km</span> and margin falls to{' '}
          <span className={`font-mono ${marginHorizon >= 0 ? 'text-signal-green' : 'text-signal-red'}`}>
            {marginHorizon >= 0 ? '+' : ''}{marginHorizon.toFixed(1)} dB
          </span>
          . That {(marginTca - marginHorizon).toFixed(1)} dB swing is why schedulers prize high-elevation passes.
        </p>
      </div>
    </div>
  )
}

/** Polar az/el sky plot. Center = zenith (90°), outer ring = horizon (0°). */
function SkyPlot({ samples, pass, minEl }: { samples: PassSample[]; pass: Pass; minEl: number }) {
  const S = 240
  const c = S / 2
  const R = 104
  const project = (azDeg: number, elDeg: number) => {
    const r = R * (1 - Math.max(0, Math.min(90, elDeg)) / 90)
    const a = (azDeg * Math.PI) / 180
    return { x: c + r * Math.sin(a), y: c - r * Math.cos(a) }
  }
  const path = samples
    .map((s, i) => {
      const p = project(s.azDeg, s.elDeg)
      return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`
    })
    .join(' ')
  const aos = project(pass.aosAzDeg, minEl)
  const los = project(pass.losAzDeg, minEl)
  const tca = project(pass.maxElAzDeg, pass.maxElDeg)
  const rings = [0, 30, 60]
  const cardinals: [string, number][] = [['N', 0], ['E', 90], ['S', 180], ['W', 270]]

  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="mt-2 w-full max-w-[260px]">
      {/* elevation rings */}
      {rings.map((el) => (
        <circle key={el} cx={c} cy={c} r={R * (1 - el / 90)} fill="none" stroke="#1a263f" strokeWidth={1} />
      ))}
      <circle cx={c} cy={c} r={R} fill="#0a1322" fillOpacity={0.5} stroke="#26354f" strokeWidth={1} />
      {/* mask ring */}
      <circle cx={c} cy={c} r={R * (1 - minEl / 90)} fill="none" stroke="#ffb547" strokeWidth={1} strokeDasharray="2 3" opacity={0.4} />
      {/* radial spokes */}
      {[0, 45, 90, 135].map((deg) => {
        const a = (deg * Math.PI) / 180
        return (
          <line
            key={deg}
            x1={c - R * Math.sin(a)} y1={c + R * Math.cos(a)}
            x2={c + R * Math.sin(a)} y2={c - R * Math.cos(a)}
            stroke="#1a263f" strokeWidth={1}
          />
        )
      })}
      {/* ring labels */}
      {rings.map((el) => (
        <text key={el} x={c + 3} y={c - R * (1 - el / 90) + 10} fill="#46566f" fontSize={8} fontFamily="monospace">{el === 0 ? '0°' : `${el}°`}</text>
      ))}
      {/* cardinals */}
      {cardinals.map(([label, az]) => {
        const p = project(az, -6)
        return (
          <text key={label} x={p.x} y={p.y + 3} fill="#5b6b85" fontSize={11} fontFamily="monospace" textAnchor="middle">{label}</text>
        )
      })}
      {/* track */}
      <path d={path} fill="none" stroke="#38e1ff" strokeWidth={2} />
      <circle cx={aos.x} cy={aos.y} r={4} fill="#4ade80" />
      <circle cx={tca.x} cy={tca.y} r={4} fill="#ffb547" />
      <circle cx={los.x} cy={los.y} r={4} fill="#f87171" />
    </svg>
  )
}

function ElevationChart({ samples, minEl }: { samples: PassSample[]; minEl: number }) {
  const W = 600
  const H = 120
  const n = samples.length - 1
  const x = (i: number) => (i / n) * W
  const y = (el: number) => H - (Math.max(0, Math.min(90, el)) / 90) * (H - 10)
  const path = samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s.elDeg).toFixed(1)}`).join(' ')
  const peakI = samples.reduce((best, s, i) => (s.elDeg > samples[best].elDeg ? i : best), 0)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" preserveAspectRatio="none">
      {[30, 60].map((el) => (
        <g key={el}>
          <line x1={0} y1={y(el)} x2={W} y2={y(el)} stroke="#1a263f" strokeWidth={1} strokeDasharray="2 4" />
          <text x={4} y={y(el) - 3} fill="#46566f" fontSize={9} fontFamily="monospace">{el}°</text>
        </g>
      ))}
      <line x1={0} y1={y(minEl)} x2={W} y2={y(minEl)} stroke="#ffb547" strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />
      <path d={`${path} L${W},${H} L0,${H} Z`} fill="#38e1ff" opacity={0.12} />
      <path d={path} fill="none" stroke="#38e1ff" strokeWidth={2} />
      <circle cx={x(peakI)} cy={y(samples[peakI].elDeg)} r={3.5} fill="#ffb547" />
    </svg>
  )
}

function DopplerChart({ samples }: { samples: PassSample[] }) {
  const W = 600
  const H = 120
  const n = samples.length - 1
  const peak = Math.max(1, ...samples.map((s) => Math.abs(s.dopplerHz)))
  const x = (i: number) => (i / n) * W
  const y = (hz: number) => H / 2 - (hz / peak) * (H / 2 - 8)
  const path = samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(s.dopplerHz).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" preserveAspectRatio="none">
      <line x1={0} y1={H / 2} x2={W} y2={H / 2} stroke="#26354f" strokeWidth={1} />
      <text x={4} y={12} fill="#46566f" fontSize={9} fontFamily="monospace">+{(peak / 1000).toFixed(0)} kHz (approaching)</text>
      <text x={4} y={H - 4} fill="#46566f" fontSize={9} fontFamily="monospace">−{(peak / 1000).toFixed(0)} kHz (receding)</text>
      <path d={path} fill="none" stroke="#a78bfa" strokeWidth={2} />
    </svg>
  )
}

function Metric({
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
