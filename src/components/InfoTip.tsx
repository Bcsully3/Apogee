import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { GLOSSARY } from '../data/glossary'

const TIP_WIDTH = 264

/**
 * InfoTip — a small "ⓘ" trigger that shows a plain-English explanation on
 * hover, keyboard focus, or tap. The bubble is portaled to <body> and
 * positioned with fixed coords so it is never clipped by panels with overflow.
 */
export function InfoTip({ children, label }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; below: boolean }>({
    top: 0,
    left: 0,
    below: false,
  })
  const ref = useRef<HTMLButtonElement>(null)

  const position = useCallback(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const m = 10
    let left = r.left + r.width / 2 - TIP_WIDTH / 2
    left = Math.max(m, Math.min(left, window.innerWidth - TIP_WIDTH - m))
    const below = r.top < 160 // not enough room above → drop below
    const top = below ? r.bottom + 8 : r.top - 8
    setCoords({ top, left, below })
  }, [])

  const show = useCallback(() => {
    position()
    setOpen(true)
  }, [position])
  const hide = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onMove = () => position()
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [open, position])

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={label ? `Explain: ${label}` : 'More information'}
        className="ml-1 inline-flex h-3.5 w-3.5 shrink-0 translate-y-[1px] items-center justify-center rounded-full border border-cyan-glow/40 font-serif text-[9px] font-bold italic leading-none text-cyan-glow/70 transition-colors hover:bg-cyan-glow/15 hover:text-cyan-glow focus:outline-none focus-visible:ring-1 focus-visible:ring-cyan-glow"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.preventDefault()
          open ? hide() : show()
        }}
      >
        i
      </button>
      {open &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: TIP_WIDTH,
              transform: coords.below ? undefined : 'translateY(-100%)',
            }}
            className="pointer-events-none z-[200] rounded-lg border border-cyan-glow/30 bg-space-800/95 p-3 text-xs leading-relaxed text-slate-300 shadow-glow-lg backdrop-blur"
          >
            {label && (
              <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-cyan-glow">
                {label}
              </div>
            )}
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}

/** Glossary-backed InfoTip: <Info id="eirp" /> renders the ⓘ with its definition. */
export function Info({ id }: { id: string }) {
  const g = GLOSSARY[id]
  if (!g) return null
  return <InfoTip label={g.term}>{g.plain}</InfoTip>
}
