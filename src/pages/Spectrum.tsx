import { useMemo, useState } from 'react'
import { Page } from '../components/Page'
import { Eyebrow, Divider } from '../components/ui'
import { Info } from '../components/InfoTip'
import { EMWave } from '../components/EMWave'
import { RF_BANDS, approxRainFade, RAIN_FADE_AXIS_MAX } from '../lib/rf'

const SENS_COLOR: Record<string, string> = {
  low: 'text-signal-green',
  moderate: 'text-cyan-glow',
  high: 'text-amber-alert',
  severe: 'text-signal-red',
}

export function Spectrum() {
  const [freq, setFreq] = useState(20)
  const [rainRate, setRainRate] = useState(25)

  const currentBand = useMemo(
    () => RF_BANDS.find((b) => freq >= b.rangeGHz[0] && freq <= b.rangeGHz[1]),
    [freq],
  )

  const fade = approxRainFade(freq, rainRate)

  // Sample the rain-fade curve 1..60 GHz for the chart.
  const curve = useMemo(() => {
    const pts: { f: number; db: number }[] = []
    for (let f = 1; f <= 60; f += 1) pts.push({ f, db: approxRainFade(f, rainRate) })
    return pts
  }, [rainRate])

  // FIXED y-axis (0 → RAIN_FADE_AXIS_MAX dB) so the curve's height — and the rain
  // slider's effect — is meaningful instead of auto-normalizing to its own peak.
  const W = 600
  const H = 200
  const x = (f: number) => ((f - 1) / 59) * W
  const y = (db: number) => H - (Math.min(db, RAIN_FADE_AXIS_MAX) / RAIN_FADE_AXIS_MAX) * (H - 16)
  const path = curve.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.f).toFixed(1)},${y(p.db).toFixed(1)}`).join(' ')
  const gridLines = [10, 20, 30, 40]

  return (
    <Page>
      <Eyebrow>Module 03 · Advanced</Eyebrow>
      <h1 className="mt-4 font-display text-4xl font-bold text-white">Spectrum & Bands</h1>
      <p className="mt-3 max-w-3xl text-lg text-slate-400">
        Choosing a frequency is the first and most consequential decision in any
        wireless system. Go higher and you unlock enormous bandwidth — and pay
        for it with smaller wavelengths that rain, oxygen, and obstacles devour.
        This same tradeoff governs deep-space links, satellite broadband, and the
        5G network in your pocket.
      </p>

      <div className="mt-4 flex items-start gap-3 rounded-lg border border-cyan-glow/20 bg-cyan-glow/5 p-3">
        <span className="mt-0.5 text-cyan-glow">💡</span>
        <p className="text-sm text-slate-300">
          Try it: drag <span className="text-slate-100">Rain Rate</span> up and watch the curve rise on the fixed
          dB scale, and the live signal below get eaten by the rain. Jump between bands with the chips, or
          drag <span className="text-slate-100">Frequency</span> to see the wavelength shrink. Hover any{' '}
          <span className="font-serif italic text-cyan-glow">ⓘ</span> for plain-English explanations.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        {/* Chart + controls */}
        <div className="panel p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="flex items-center font-display text-lg font-semibold text-slate-200">
              Rain Attenuation vs. Frequency
              <Info id="rainAttenuation" />
            </h2>
            <span className="tlm-value text-sm text-amber-alert">{fade.toFixed(1)} dB @ {freq} GHz</span>
          </div>
          <Divider />

          <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" preserveAspectRatio="none">
            {/* horizontal dB gridlines (fixed scale) */}
            {gridLines.map((db) => (
              <g key={db}>
                <line x1={0} y1={y(db)} x2={W} y2={y(db)} stroke="#1a263f" strokeWidth={1} strokeDasharray="2 4" />
                <text x={4} y={y(db) - 3} fill="#46566f" fontSize={9} fontFamily="monospace">{db} dB</text>
              </g>
            ))}
            {/* band backdrops */}
            {RF_BANDS.map((b) => {
              const x0 = x(Math.max(1, b.rangeGHz[0]))
              const x1 = x(Math.min(60, b.rangeGHz[1]))
              return (
                <g key={b.name}>
                  <rect x={x0} y={0} width={Math.max(0, x1 - x0)} height={H} fill="#38e1ff" opacity={0.03} />
                  <line x1={x0} y1={0} x2={x0} y2={H} stroke="#1a263f" strokeWidth={1} />
                  <text x={(x0 + x1) / 2} y={14} fill="#5b6b85" fontSize={10} fontFamily="monospace" textAnchor="middle">
                    {b.name}
                  </text>
                </g>
              )
            })}
            <path d={path} fill="none" stroke="#ffb547" strokeWidth={2} />
            <path d={`${path} L${W},${H} L0,${H} Z`} fill="url(#fadeGrad)" opacity={0.25} />
            <defs>
              <linearGradient id="fadeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffb547" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#ffb547" stopOpacity={0} />
              </linearGradient>
            </defs>
            {/* marker */}
            <line x1={x(freq)} y1={0} x2={x(freq)} y2={H} stroke="#38e1ff" strokeWidth={1.5} strokeDasharray="4 3" />
            <circle cx={x(freq)} cy={y(fade)} r={4} fill="#38e1ff" />
          </svg>

          <div className="mt-5 space-y-4">
            <Slider label="Frequency" unit="GHz" min={1} max={60} step={0.5} value={freq} onChange={setFreq} info="frequency" />
            <Slider label="Rain Rate" unit="mm/hr" min={0} max={100} step={1} value={rainRate} onChange={setRainRate} info="rainRate" />
          </div>

          {/* quick band jump */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="tlm-label mr-1 self-center">Jump to</span>
            {RF_BANDS.map((b) => {
              const center = Math.min(60, (b.rangeGHz[0] + b.rangeGHz[1]) / 2)
              const active = currentBand?.name === b.name
              return (
                <button
                  key={b.name}
                  onClick={() => setFreq(center)}
                  className={`rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                    active
                      ? 'bg-cyan-glow text-space-900'
                      : 'border border-cyan-glow/20 text-slate-300 hover:bg-cyan-glow/10'
                  }`}
                >
                  {b.name}
                </button>
              )
            })}
          </div>

          <Divider />
          {/* animated signal-through-rain */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-200">Signal Crossing the Rain</h3>
              <span className="font-mono text-[10px] text-slate-500">live · driven by the sliders</span>
            </div>
            <div className="mt-2">
              <EMWave freqGHz={freq} rainRate={rainRate} fadeDb={fade} />
            </div>
          </div>
        </div>

        {/* Current band card */}
        <div className="panel hud-frame flex flex-col p-6">
          <div className="flex items-center">
            <div className="tlm-label">Selected Band</div>
            <Info id="band" />
          </div>
          <div className="mt-1 font-display text-5xl font-bold text-cyan-glow">{currentBand?.name ?? '—'}-band</div>
          <div className="tlm-value mt-1 text-sm text-slate-400">
            {currentBand ? `${currentBand.rangeGHz[0]}–${currentBand.rangeGHz[1]} GHz` : 'out of range'}
          </div>
          <Divider />
          {currentBand && (
            <div className="mt-4 space-y-3 text-sm">
              <Row label="Typical use" value={currentBand.uses} />
              <Row
                label="Rain sensitivity"
                value={currentBand.rainSensitivity.toUpperCase()}
                valueClass={SENS_COLOR[currentBand.rainSensitivity]}
                info="rainSensitivity"
              />
              <p className="text-slate-400">{currentBand.note}</p>
            </div>
          )}
          <div className="mt-auto rounded-lg border border-amber-alert/20 bg-amber-alert/5 p-4">
            <div className="tlm-label text-amber-alert/80">The 5G Connection</div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              5G's mmWave bands (24–47 GHz) sit right in satellite Ka territory.
              They share the same enemy — rain and short range — which is why
              mmWave 5G needs dense small cells, exactly as Ka satellites need
              fade-mitigation. Mid-band 5G (n78, 3.5 GHz) lives near satellite
              S-band: less capacity, far better reach.
            </p>
          </div>
        </div>
      </div>

      {/* full band table */}
      <div className="panel mt-6 overflow-hidden">
        <div className="grid grid-cols-12 border-b border-cyan-glow/10 px-5 py-3 tlm-label">
          <div className="col-span-2">Band</div>
          <div className="col-span-2">Range</div>
          <div className="col-span-5">Typical Use</div>
          <div className="col-span-3">Rain Sensitivity</div>
        </div>
        {RF_BANDS.map((b) => (
          <div
            key={b.name}
            className={`grid grid-cols-12 items-center px-5 py-3 text-sm transition-colors ${
              currentBand?.name === b.name ? 'bg-cyan-glow/5' : ''
            }`}
          >
            <div className="col-span-2 font-display font-semibold text-cyan-glow">{b.name}</div>
            <div className="col-span-2 tlm-value text-slate-300">{b.rangeGHz[0]}–{b.rangeGHz[1]} GHz</div>
            <div className="col-span-5 text-slate-400">{b.uses}</div>
            <div className={`col-span-3 font-mono text-xs uppercase ${SENS_COLOR[b.rainSensitivity]}`}>
              {b.rainSensitivity}
            </div>
          </div>
        ))}
      </div>
    </Page>
  )
}

function Slider({
  label, unit, min, max, step, value, onChange, info,
}: {
  label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; info?: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="flex items-center">
          <label className="tlm-label">{label}</label>
          {info && <Info id={info} />}
        </span>
        <span className="tlm-value text-sm text-cyan-glow">{value} <span className="text-slate-500">{unit}</span></span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-space-600 accent-cyan-glow"
      />
    </div>
  )
}

function Row({
  label, value, valueClass = 'text-slate-200', info,
}: {
  label: string; value: string; valueClass?: string; info?: string
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center">
        <span className="tlm-label">{label}</span>
        {info && <Info id={info} />}
      </span>
      <span className={`tlm-value text-right text-sm ${valueClass}`}>{value}</span>
    </div>
  )
}
