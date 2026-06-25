import { Link } from 'react-router-dom'
import { Page } from '../components/Page'
import { Eyebrow } from '../components/ui'
import { COURSES } from '../data/courses'

export function Learn() {
  return (
    <Page>
      <div className="bg-mission -mx-5 -mt-20 px-5 pb-10 pt-28">
        <div className="mx-auto max-w-7xl">
          <Eyebrow>Curriculum</Eyebrow>
          <h1 className="mt-4 font-display text-4xl font-bold text-white">The Apogee Curriculum</h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-400">
            Five modules that build from orbital geometry up to closing a real
            radio link. Designed for engineers who want the actual math — not
            the brochure version.
          </p>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-7xl">
        <div className="grid gap-5 lg:grid-cols-2">
          {COURSES.map((c) => (
            <Link
              key={c.slug}
              to={c.to}
              className="hud-frame group relative flex gap-5 rounded-xl border border-cyan-glow/10 bg-space-800/50 p-6 transition-all hover:-translate-y-1 hover:border-cyan-glow/30 hover:bg-space-700/50"
            >
              <div className="font-display text-5xl font-bold text-space-500 transition-colors group-hover:text-cyan-glow/40">
                {c.index}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h2 className={`font-display text-2xl font-semibold ${c.accent}`}>{c.title}</h2>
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
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.blurb}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {c.tags.map((t) => (
                    <span key={t} className="rounded bg-space-600/70 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                      {t}
                    </span>
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-slate-500">{c.minutes} MIN →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </Page>
  )
}
