import type { ReactNode } from 'react'
import { Info } from './InfoTip'

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="tlm-label inline-flex items-center gap-2 text-cyan-glow/80">
      <span className="h-px w-6 bg-cyan-glow/50" />
      {children}
    </span>
  )
}

export function Telemetry({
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
  const color =
    tone === 'good' ? 'text-signal-green' : tone === 'warn' ? 'text-amber-alert' : 'text-slate-100'
  return (
    <div className="flex flex-col gap-1 rounded-md border border-cyan-glow/10 bg-space-800/60 px-3 py-2">
      <span className="flex items-center">
        <span className="tlm-label">{label}</span>
        {info && <Info id={info} />}
      </span>
      <span className={`tlm-value text-sm font-medium ${color}`}>{value}</span>
    </div>
  )
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-cyan-glow/20 bg-cyan-glow/5 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan-glow/80">
      {children}
    </span>
  )
}

export function CanvasLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-space-900">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-glow/20 border-t-cyan-glow" />
        <span className="tlm-label animate-pulse">Acquiring signal…</span>
      </div>
    </div>
  )
}

export function Divider() {
  return <div className="h-px w-full bg-gradient-to-r from-transparent via-cyan-glow/20 to-transparent" />
}
