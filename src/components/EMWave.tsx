import { useRef, useEffect } from 'react'

/**
 * EMWave — an animated, slider-driven visualization of a radio signal crossing
 * a band of rain. It responds live to:
 *   - frequency  → wavelength (higher frequency packs more cycles in)
 *   - rain rate  → how many droplets fall
 *   - fade (dB)  → how much weaker the wave is *after* the rain
 *
 * The path + droplets are mutated imperatively in a rAF loop (reading the latest
 * props from a ref) so dragging a slider updates the animation without restarting it.
 */
export function EMWave({
  freqGHz,
  rainRate,
  fadeDb,
}: {
  freqGHz: number
  rainRate: number
  fadeDb: number
}) {
  const waveRef = useRef<SVGPathElement>(null)
  const dropsRef = useRef<SVGGElement>(null)
  const params = useRef({ freqGHz, rainRate, fadeDb })
  params.current = { freqGHz, rainRate, fadeDb }

  useEffect(() => {
    const W = 600
    const H = 170
    const mid = H / 2
    const rainStart = W * 0.4
    const rainEnd = W * 0.62
    const A0 = 44
    const NS = 'http://www.w3.org/2000/svg'

    // Create a pool of droplet line elements once.
    const g = dropsRef.current
    const drops = Array.from({ length: 70 }, () => ({
      x: rainStart + Math.random() * (rainEnd - rainStart),
      y: Math.random() * H,
      speed: 1.6 + Math.random() * 2.4,
      len: 6 + Math.random() * 9,
    }))
    const dropEls: SVGLineElement[] = []
    if (g) {
      for (let i = 0; i < drops.length; i++) {
        const ln = document.createElementNS(NS, 'line')
        ln.setAttribute('stroke', '#8ec5ff')
        ln.setAttribute('stroke-width', '1.5')
        ln.setAttribute('stroke-linecap', 'round')
        g.appendChild(ln)
        dropEls.push(ln)
      }
    }

    let raf = 0
    let phase = 0
    const tick = () => {
      const { freqGHz: f, rainRate: rr, fadeDb: fade } = params.current
      phase += 0.05 + f * 0.0015
      const wavelenPx = Math.max(9, 620 / f)
      const k = (2 * Math.PI) / wavelenPx
      const ratio = Math.pow(10, -fade / 20) // received amplitude fraction

      // Wave path: full amplitude before the rain, attenuated after.
      let d = ''
      for (let x = 0; x <= W; x += 4) {
        let amp = A0
        if (x > rainEnd) amp = A0 * ratio
        else if (x > rainStart) amp = A0 * (1 + (ratio - 1) * ((x - rainStart) / (rainEnd - rainStart)))
        const y = mid + amp * Math.sin(k * x - phase)
        d += (x === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1) + ' '
      }
      waveRef.current?.setAttribute('d', d)

      // Droplets: number shown scales with rain rate; they fall faster in heavier rain.
      const visible = Math.round((rr / 100) * dropEls.length)
      for (let i = 0; i < dropEls.length; i++) {
        const el = dropEls[i]
        if (i < visible) {
          const dp = drops[i]
          dp.y += dp.speed * (0.6 + rr / 90)
          if (dp.y > H + dp.len) {
            dp.y = -dp.len
            dp.x = rainStart + Math.random() * (rainEnd - rainStart)
          }
          el.setAttribute('x1', dp.x.toFixed(1))
          el.setAttribute('y1', dp.y.toFixed(1))
          el.setAttribute('x2', (dp.x - 1.5).toFixed(1))
          el.setAttribute('y2', (dp.y + dp.len).toFixed(1))
          el.setAttribute('opacity', '0.55')
        } else {
          el.setAttribute('opacity', '0')
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      if (g) while (g.firstChild) g.removeChild(g.firstChild)
    }
  }, [])

  const strengthPct = Math.max(0, Math.min(100, Math.round(Math.pow(10, -fadeDb / 20) * 100)))
  const strongTone =
    strengthPct > 50 ? 'text-signal-green' : strengthPct > 12 ? 'text-amber-alert' : 'text-signal-red'

  return (
    <div>
      <svg viewBox="0 0 600 170" className="w-full" preserveAspectRatio="none">
        {/* rain band */}
        <rect x={240} y={0} width={132} height={170} fill="#1d3a6b" opacity={0.18} />
        <line x1={240} y1={0} x2={240} y2={170} stroke="#2f5aa0" strokeWidth={1} opacity={0.5} />
        <line x1={372} y1={0} x2={372} y2={170} stroke="#2f5aa0" strokeWidth={1} opacity={0.5} />
        <text x={306} y={16} fill="#7fa8d8" fontSize={11} fontFamily="monospace" textAnchor="middle">RAIN</text>

        {/* transmit antenna (left) */}
        <g transform="translate(16,85)">
          <line x1={0} y1={-22} x2={0} y2={22} stroke="#cfe0f5" strokeWidth={2} />
          <path d="M0,-22 q14,11 0,22" fill="none" stroke="#38e1ff" strokeWidth={2} />
        </g>
        {/* receive antenna (right) */}
        <g transform="translate(584,85)">
          <line x1={0} y1={-22} x2={0} y2={22} stroke="#cfe0f5" strokeWidth={2} />
          <path d="M0,-22 q-14,11 0,22" fill="none" stroke="#ffb547" strokeWidth={2} />
        </g>

        {/* droplets (filled imperatively) */}
        <g ref={dropsRef} />

        {/* the wave */}
        <path ref={waveRef} d="" fill="none" stroke="#38e1ff" strokeWidth={2.25} />

        <text x={120} y={162} fill="#5b6b85" fontSize={10} fontFamily="monospace" textAnchor="middle">TRANSMITTED</text>
        <text x={486} y={162} fill="#5b6b85" fontSize={10} fontFamily="monospace" textAnchor="middle">RECEIVED</text>
      </svg>

      <div className="mt-2 flex items-center justify-between">
        <span className="font-mono text-[11px] text-slate-500">
          higher frequency → shorter wavelength · heavier rain → more loss
        </span>
        <span className="font-mono text-xs">
          <span className="text-slate-500">received strength </span>
          <span className={strongTone}>{strengthPct}%</span>
        </span>
      </div>
    </div>
  )
}
