import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { TrackGlobe } from '../three/TrackGlobe'
import { CanvasLoader } from '../components/ui'
import {
  loadSatellites, GROUP_META, type TrackedSat, type GeoPosition, type SatGroup, type DataSource,
} from '../lib/tle'

const SOURCE_META: Record<DataSource, { dot: string; label: string }> = {
  live: { dot: 'bg-signal-green', label: 'LIVE · CELESTRAK GP' },
  cache: { dot: 'bg-cyan-glow', label: 'CACHED · LAST LIVE SNAPSHOT' },
  sample: { dot: 'bg-amber-alert', label: 'SAMPLE SET · LIVE FEED UNAVAILABLE' },
}

const SPEEDS = [
  { label: '1×', value: 1 },
  { label: '60×', value: 60 },
  { label: '600×', value: 600 },
]

function regimeFor(altKm: number) {
  if (altKm < 2000) return 'LEO'
  if (altKm < 35000) return 'MEO'
  return 'GEO'
}

export function Track() {
  const [sats, setSats] = useState<TrackedSat[]>([])
  const [source, setSource] = useState<DataSource>('sample')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<number | null>(null)
  const [speed, setSpeed] = useState(60)
  const [tlm, setTlm] = useState<{ time: Date; geo: GeoPosition | null }>({ time: new Date(), geo: null })
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    loadSatellites().then(({ sats, source }) => {
      if (!alive) return
      setSats(sats)
      setSource(source)
      setLoading(false)
      const iss = sats.findIndex((s) => s.name.includes('ISS'))
      setSelected(iss >= 0 ? iss : 0)
    })
    return () => {
      alive = false
    }
  }, [])

  const onTelemetry = useCallback((t: { time: Date; geo: GeoPosition | null }) => setTlm(t), [])
  const onSelect = useCallback((i: number) => setSelected(i), [])

  // Selecting a dot on the globe should reveal that entry in the list, which
  // may be scrolled far out of view.
  useEffect(() => {
    if (selected === null) return
    listRef.current?.querySelector<HTMLElement>(`[data-sat="${selected}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const grouped = (Object.keys(GROUP_META) as SatGroup[]).map((g) => ({
    group: g,
    items: sats.map((s, i) => ({ s, i })).filter(({ s }) => s.group === g),
  }))

  const selSat = selected !== null ? sats[selected] : null

  return (
    <div className="fixed inset-0 top-14 flex flex-col bg-space-900 lg:flex-row">
      {/* Globe */}
      <div className="relative h-1/2 w-full lg:h-full lg:flex-1">
        {loading ? (
          <CanvasLoader />
        ) : (
          <Suspense fallback={<CanvasLoader />}>
            <TrackGlobe
              sats={sats}
              selected={selected}
              speed={speed}
              onTelemetry={onTelemetry}
              onSelect={onSelect}
            />
          </Suspense>
        )}

        {/* overlay HUD */}
        <div className="pointer-events-none absolute left-4 top-4 z-10 max-w-[16rem]">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${SOURCE_META[source].dot} animate-pulse`} />
            <span className="tlm-label">{SOURCE_META[source].label}</span>
          </div>
          <div className="tlm-value mt-1 text-xs text-slate-400">{tlm.time.toUTCString().replace('GMT', 'UTC')}</div>
          <div className="tlm-value text-xs text-slate-500">{sats.length} objects · SGP4 propagation</div>
          {source === 'sample' && (
            <div className="mt-2 rounded border border-amber-alert/25 bg-amber-alert/5 p-2 text-[11px] leading-snug text-amber-alert/90">
              The live CelesTrak feed is rate-limited right now, so this is a
              representative sample constellation. The real feed reconnects
              automatically — reload in a bit.
            </div>
          )}
        </div>

        {/* speed control */}
        <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-cyan-glow/15 bg-space-900/80 p-1 backdrop-blur">
          <span className="tlm-label px-2">Time</span>
          {SPEEDS.map((s) => (
            <button
              key={s.value}
              onClick={() => setSpeed(s.value)}
              className={`rounded px-3 py-1 font-mono text-xs transition-colors ${
                speed === s.value ? 'bg-cyan-glow text-space-900' : 'text-slate-300 hover:bg-cyan-glow/10'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sidebar */}
      <aside className="flex h-1/2 w-full flex-col border-t border-cyan-glow/10 bg-space-800/60 lg:h-full lg:w-96 lg:border-l lg:border-t-0">
        <div className="border-b border-cyan-glow/10 p-5">
          <h1 className="font-display text-2xl font-bold text-white">Live Orbit Tracker</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real spacecraft propagated in your browser with SGP4 — the model used
            in production ground systems.
          </p>
        </div>

        {/* selected telemetry */}
        {selSat && (
          <div className="border-b border-cyan-glow/10 bg-space-900/50 p-5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: GROUP_META[selSat.group].color }} />
              <span className="font-display text-lg font-semibold text-cyan-glow">{selSat.name}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Tlm label="Latitude" value={tlm.geo ? `${tlm.geo.latDeg.toFixed(2)}°` : '—'} />
              <Tlm label="Longitude" value={tlm.geo ? `${tlm.geo.lonDeg.toFixed(2)}°` : '—'} />
              <Tlm label="Altitude" value={tlm.geo ? `${tlm.geo.altKm.toFixed(0)} km` : '—'} />
              <Tlm label="Velocity" value={tlm.geo ? `${tlm.geo.speedKmS.toFixed(2)} km/s` : '—'} tone="good" />
              <Tlm label="Regime" value={tlm.geo ? regimeFor(tlm.geo.altKm) : '—'} />
              <Tlm label="Group" value={GROUP_META[selSat.group].label} />
            </div>
          </div>
        )}

        {/* list */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3">
          {grouped.map(
            ({ group, items }) =>
              items.length > 0 && (
                <div key={group} className="mb-4">
                  <div className="flex items-center gap-2 px-2 py-1">
                    <span className="h-2 w-2 rounded-full" style={{ background: GROUP_META[group].color }} />
                    <span className="tlm-label">{GROUP_META[group].label}</span>
                    <span className="ml-auto font-mono text-[10px] text-slate-600">{items.length}</span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {items.map(({ s, i }) => (
                      <button
                        key={i}
                        data-sat={i}
                        onClick={() => setSelected(i)}
                        className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left font-mono text-xs transition-colors ${
                          selected === i ? 'bg-cyan-glow/15 text-cyan-glow' : 'text-slate-400 hover:bg-space-700/60'
                        }`}
                      >
                        <span className="truncate">{s.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ),
          )}
        </div>
      </aside>
    </div>
  )
}

function Tlm({ label, value, tone = 'normal' }: { label: string; value: string; tone?: 'normal' | 'good' }) {
  return (
    <div className="rounded-md border border-cyan-glow/10 bg-space-800/60 px-3 py-2">
      <div className="tlm-label">{label}</div>
      <div className={`tlm-value text-sm font-medium ${tone === 'good' ? 'text-signal-green' : 'text-slate-100'}`}>
        {value}
      </div>
    </div>
  )
}
