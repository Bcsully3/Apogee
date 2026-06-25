import { useMemo, useState } from 'react'
import { Page } from '../components/Page'
import { Eyebrow, Divider } from '../components/ui'
import { Info } from '../components/InfoTip'
import { computeLinkBudget, type LinkBudgetInputs } from '../lib/rf'
import { LINK_PRESETS as PRESETS } from '../data/linkPresets'

interface FieldDef {
  key: keyof LinkBudgetInputs
  label: string
  unit: string
  min: number
  max: number
  step: number
  info: string
}

const FIELDS: FieldDef[] = [
  { key: 'txPowerW', label: 'Tx Power', unit: 'W', min: 1, max: 500, step: 1, info: 'txPower' },
  { key: 'txDiameterM', label: 'Tx Dish', unit: 'm', min: 0.2, max: 12, step: 0.1, info: 'txDish' },
  { key: 'rxDiameterM', label: 'Rx Dish', unit: 'm', min: 0.2, max: 12, step: 0.1, info: 'rxDish' },
  { key: 'freqGHz', label: 'Frequency', unit: 'GHz', min: 1, max: 40, step: 0.5, info: 'frequency' },
  { key: 'distanceKm', label: 'Slant Range', unit: 'km', min: 500, max: 40000, step: 100, info: 'slantRange' },
  { key: 'systemTempK', label: 'System Temp', unit: 'K', min: 50, max: 400, step: 5, info: 'systemTemp' },
  { key: 'bandwidthMHz', label: 'Bandwidth', unit: 'MHz', min: 1, max: 500, step: 1, info: 'bandwidth' },
  { key: 'dataRateMbps', label: 'Data Rate', unit: 'Mbps', min: 1, max: 600, step: 1, info: 'dataRate' },
  { key: 'rainFadeDb', label: 'Rain Fade', unit: 'dB', min: 0, max: 25, step: 0.5, info: 'rainFade' },
  { key: 'requiredEbN0Db', label: 'Req. Eb/N₀', unit: 'dB', min: 2, max: 12, step: 0.1, info: 'reqEbN0' },
]

export function LinkBudget() {
  const [inputs, setInputs] = useState<LinkBudgetInputs>(PRESETS[0].inputs)
  const [activePreset, setActivePreset] = useState(0)

  const r = useMemo(() => computeLinkBudget(inputs), [inputs])

  const set = (key: keyof LinkBudgetInputs, value: number) => {
    setInputs((p) => ({ ...p, [key]: value }))
    setActivePreset(-1)
  }

  const loadPreset = (idx: number) => {
    setInputs(PRESETS[idx].inputs)
    setActivePreset(idx)
  }

  // Waterfall: signed contributions to the budget (dB).
  const waterfall = [
    { label: 'EIRP', value: r.eirpDbw, sign: 1 },
    { label: '− Path Loss', value: -r.fsplDb, sign: -1 },
    { label: '− Atmos/Rain', value: -(inputs.atmosphericLossDb + inputs.rainFadeDb + inputs.otherLossesDb), sign: -1 },
    { label: '+ G/T', value: r.gOverTDbK, sign: 1 },
    { label: '− Boltzmann', value: 228.6, sign: 1 },
  ]

  return (
    <Page>
      <Eyebrow>Module 02 · Advanced</Eyebrow>
      <h1 className="mt-4 font-display text-4xl font-bold text-white">The Link Budget</h1>
      <p className="mt-3 max-w-3xl text-lg text-slate-400">
        Every satellite link is an accounting exercise in decibels. You start
        with transmitted power, subtract everything the universe takes away, add
        back what your antennas and receiver recover — and check whether what's
        left clears the demodulator's threshold. Move the sliders and watch the
        margin respond in real time.
      </p>

      <div className="mt-4 flex items-start gap-3 rounded-lg border border-cyan-glow/20 bg-cyan-glow/5 p-3">
        <span className="mt-0.5 text-cyan-glow">💡</span>
        <p className="text-sm text-slate-300">
          New to this? Hover (or tap) the <span className="font-serif italic text-cyan-glow">ⓘ</span> next
          to any term for a plain-English explanation — every parameter and every
          computed value has one. The single number that matters is the{' '}
          <span className="text-slate-100">Link Margin</span>: positive means the link works.
        </p>
      </div>

      {/* presets */}
      <div className="mt-6 flex flex-wrap gap-2">
        {PRESETS.map((p, idx) => (
          <button
            key={p.name}
            onClick={() => loadPreset(idx)}
            className={`rounded-lg border px-4 py-2 text-left transition-all ${
              activePreset === idx
                ? 'border-cyan-glow bg-cyan-glow/10'
                : 'border-cyan-glow/15 bg-space-800/50 hover:border-cyan-glow/30'
            }`}
          >
            <div className="text-sm font-semibold text-slate-100">{p.name}</div>
            <div className="font-mono text-[10px] text-slate-500">{p.note}</div>
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        {/* INPUTS */}
        <div className="panel p-6">
          <h2 className="font-display text-lg font-semibold text-slate-200">Parameters</h2>
          <Divider />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <div className="flex items-baseline justify-between">
                  <span className="flex items-center">
                    <label className="tlm-label">{f.label}</label>
                    <Info id={f.info} />
                  </span>
                  <span className="tlm-value text-sm text-cyan-glow">
                    {inputs[f.key]} <span className="text-slate-500">{f.unit}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={inputs[f.key]}
                  onChange={(e) => set(f.key, parseFloat(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-space-600 accent-cyan-glow"
                />
              </div>
            ))}
          </div>
        </div>

        {/* OUTPUTS */}
        <div className="flex flex-col gap-6">
          {/* Verdict */}
          <div
            className={`panel hud-frame relative overflow-hidden p-6 ${
              r.closed ? 'border-signal-green/40' : 'border-signal-red/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center">
                  <div className="tlm-label">Link Margin</div>
                  <Info id="linkMargin" />
                </div>
                <div
                  className={`tlm-value text-4xl font-bold ${
                    r.closed ? 'text-signal-green' : 'text-signal-red'
                  }`}
                >
                  {r.linkMarginDb >= 0 ? '+' : ''}
                  {r.linkMarginDb.toFixed(1)} dB
                </div>
              </div>
              <div
                className={`rounded-lg border px-4 py-2 font-mono text-sm font-bold uppercase tracking-wider ${
                  r.closed
                    ? 'border-signal-green/40 bg-signal-green/10 text-signal-green'
                    : 'border-signal-red/40 bg-signal-red/10 text-signal-red'
                }`}
              >
                {r.closed ? '● Link Closed' : '○ Link Failed'}
              </div>
            </div>
            {/* margin bar */}
            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-space-700">
              <div
                className={`h-full rounded-full transition-all ${r.closed ? 'bg-signal-green' : 'bg-signal-red'}`}
                style={{ width: `${Math.max(2, Math.min(100, (r.linkMarginDb + 5) * 6))}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Received Eb/N₀ of <span className="tlm-value text-slate-200">{r.ebN0Db.toFixed(1)} dB</span> vs.
              required <span className="tlm-value text-slate-200">{inputs.requiredEbN0Db.toFixed(1)} dB</span>.
              {r.closed
                ? ' Bits survive the channel.'
                : ' Increase power, antenna size, or coding gain — or reduce data rate.'}
            </p>
          </div>

          {/* derived metrics */}
          <div className="panel p-6">
            <h2 className="font-display text-lg font-semibold text-slate-200">Computed Budget</h2>
            <Divider />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Metric label="Tx Gain" value={`${r.txGainDbi.toFixed(1)} dBi`} info="txGain" />
              <Metric label="Rx Gain" value={`${r.rxGainDbi.toFixed(1)} dBi`} info="rxGain" />
              <Metric label="EIRP" value={`${r.eirpDbw.toFixed(1)} dBW`} tone="good" info="eirp" />
              <Metric label="Path Loss" value={`${r.fsplDb.toFixed(1)} dB`} tone="warn" info="pathLoss" />
              <Metric label="G/T" value={`${r.gOverTDbK.toFixed(1)} dB/K`} info="gOverT" />
              <Metric label="Rx Power" value={`${r.rxPowerDbw.toFixed(0)} dBW`} info="rxPower" />
              <Metric label="C/N₀" value={`${r.cOverN0DbHz.toFixed(1)} dBHz`} tone="good" info="cn0" />
              <Metric label="C/N" value={`${r.cOverNDb.toFixed(1)} dB`} info="cn" />
              <Metric label="Shannon Cap." value={`${r.shannonCapacityMbps.toFixed(0)} Mb/s`} tone="good" info="shannon" />
            </div>
          </div>

          {/* waterfall */}
          <div className="panel p-6">
            <h2 className="flex items-center font-display text-lg font-semibold text-slate-200">
              Budget Waterfall (dB)
              <Info id="budgetWaterfall" />
            </h2>
            <Divider />
            <div className="mt-4 space-y-2">
              {waterfall.map((w) => {
                const mag = Math.min(100, (Math.abs(w.value) / 230) * 100)
                return (
                  <div key={w.label} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 font-mono text-xs text-slate-400">{w.label}</span>
                    <div className="h-4 flex-1 overflow-hidden rounded bg-space-700">
                      <div
                        className={`h-full ${w.sign > 0 ? 'bg-cyan-glow/70' : 'bg-amber-alert/70'}`}
                        style={{ width: `${mag}%` }}
                      />
                    </div>
                    <span className="w-20 text-right font-mono text-xs text-slate-300">
                      {w.value >= 0 ? '+' : ''}
                      {w.value.toFixed(1)}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="mt-4 font-mono text-[11px] leading-relaxed text-slate-500">
              C/N₀ = EIRP − FSPL − ΣL + G/T − k &nbsp;→&nbsp; {r.cOverN0DbHz.toFixed(1)} dBHz
            </p>
          </div>
        </div>
      </div>

      {/* teaching footer */}
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <Concept title="Why decibels?" body="Link budgets span 20+ orders of magnitude. Working in dB turns impossible multiplication into simple addition, and a 3 dB change always means 'double or half'." />
        <Concept title="The G/T figure of merit" body="A receiver is judged not by gain alone but by gain relative to its own noise temperature. Cryogenically cooled LNAs and big dishes both push G/T up." />
        <Concept title="Margin is insurance" body="Engineers don't design to exactly 0 dB. Positive margin absorbs rain fade, pointing error, and aging hardware so the link stays up at the target availability (e.g. 99.9%)." />
      </div>
    </Page>
  )
}

function Metric({
  label,
  value,
  tone = 'normal',
  info,
}: {
  label: string
  value: string
  tone?: 'normal' | 'good' | 'warn'
  info?: string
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

function Concept({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-cyan-glow/10 bg-space-800/40 p-5">
      <h3 className="font-display text-base font-semibold text-cyan-glow">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{body}</p>
    </div>
  )
}
