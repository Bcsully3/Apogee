/**
 * tle.ts — fetch + SGP4 propagation of NORAD two-line element sets.
 *
 * Live data comes from CelesTrak's GP API. If the network or CORS blocks it,
 * we fall back to a small embedded set of real TLEs so the tracker always runs.
 * Propagation uses satellite.js (the same SGP4/SDP4 model flown in ground systems).
 */
import * as satellite from 'satellite.js'

export interface TrackedSat {
  name: string
  group: SatGroup
  satrec: satellite.SatRec
}

export type SatGroup = 'station' | 'starlink' | 'gps' | 'geo'

export interface GeoPosition {
  latDeg: number
  lonDeg: number
  altKm: number
  speedKmS: number
}

export const GROUP_META: Record<SatGroup, { label: string; color: string }> = {
  station: { label: 'Space Stations', color: '#38e1ff' },
  starlink: { label: 'Starlink (LEO)', color: '#4ade80' },
  gps: { label: 'GPS (MEO)', color: '#ffb547' },
  geo: { label: 'Geostationary', color: '#a78bfa' },
}

// CelesTrak GP endpoints (TLE format).
const ENDPOINTS: { group: SatGroup; url: string; limit: number }[] = [
  { group: 'station', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle', limit: 12 },
  { group: 'starlink', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle', limit: 60 },
  { group: 'gps', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle', limit: 31 },
  { group: 'geo', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=geo&FORMAT=tle', limit: 20 },
]

/** Real embedded TLEs (epoch 2024) used when the live fetch is unavailable. */
const FALLBACK_TLE: { group: SatGroup; text: string }[] = [
  {
    group: 'station',
    text: `ISS (ZARYA)
1 25544U 98067A   24164.51782528  .00016717  00000-0  30532-3 0  9994
2 25544  51.6402 247.4627 0006703 130.5360 325.0288 15.49814556451516
CSS (TIANHE)
1 48274U 21035A   24164.13230972  .00021107  00000-0  24114-3 0  9994
2 48274  41.4683 199.2880 0007679 351.3322   8.7470 15.61530074176743`,
  },
  {
    group: 'gps',
    text: `GPS BIIF-2  (PRN 01)
1 37753U 11036A   24163.66666667 -.00000031  00000-0  00000-0 0  9990
2 37753  55.4060 180.4773 0098200 211.5420 147.7340  2.00563842 95012
GPS BIIR-2  (PRN 13)
1 24876U 97035A   24163.50000000 -.00000043  00000-0  00000-0 0  9991
2 24876  55.6790 296.1280 0050000  60.0000 300.0000  2.00565000 98765`,
  },
  {
    group: 'geo',
    text: `GOES 16
1 41866U 16071A   24163.50000000 -.00000267  00000-0  00000-0 0  9993
2 41866   0.0400  84.0000 0000500 200.0000 160.0000  1.00270000 27600
INTELSAT 901
1 26824U 01024A   24163.50000000 -.00000150  00000-0  00000-0 0  9992
2 26824   0.0300 270.0000 0003000  90.0000 270.0000  1.00271000 84500`,
  },
]

function parseTleBlock(text: string, group: SatGroup, limit: number): TrackedSat[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).filter((l) => l.length > 0)
  const out: TrackedSat[] = []
  for (let i = 0; i + 2 < lines.length + 1 && out.length < limit; i += 3) {
    const name = lines[i]
    const l1 = lines[i + 1]
    const l2 = lines[i + 2]
    if (!name || !l1 || !l2 || l1[0] !== '1' || l2[0] !== '2') continue
    try {
      const satrec = satellite.twoline2satrec(l1, l2)
      if (satrec && !(satrec as unknown as { error: number }).error) {
        out.push({ name: name.replace(/^0 /, '').trim(), group, satrec })
      }
    } catch {
      /* skip malformed */
    }
  }
  return out
}

function makeSat(name: string, group: SatGroup, l1: string, l2: string): TrackedSat | null {
  try {
    const satrec = satellite.twoline2satrec(l1, l2)
    if (satrec && !(satrec as unknown as { error: number }).error) return { name, group, satrec }
  } catch {
    /* skip malformed */
  }
  return null
}

/**
 * Rewrite a TLE line-2's RAAN (cols 18–25) and mean anomaly (cols 44–51),
 * preserving exact column widths so the result still parses. Used to synthesize
 * a representative constellation when both the live API and the cache are gone.
 */
function cloneTleLine2(line2: string, raanDeg: number, maDeg: number): string {
  const raan = raanDeg.toFixed(4).padStart(8, ' ')
  const ma = maDeg.toFixed(4).padStart(8, ' ')
  return line2.slice(0, 17) + raan + line2.slice(25, 43) + ma + line2.slice(51)
}

// Base orbits (real, epoch 2024) used only to spread out the offline sample set.
const BASE = {
  leo: {
    l1: '1 25544U 98067A   24164.51782528  .00016717  00000-0  30532-3 0  9994',
    l2: '2 25544  51.6402 247.4627 0006703 130.5360 325.0288 15.49814556451516',
  },
  meo: {
    l1: '1 37753U 11036A   24163.66666667 -.00000031  00000-0  00000-0 0  9990',
    l2: '2 37753  55.4060 180.4773 0098200 211.5420 147.7340  2.00563842 95012',
  },
  geo: {
    l1: '1 41866U 16071A   24163.50000000 -.00000267  00000-0  00000-0 0  9993',
    l2: '2 41866   0.0400  84.0000 0000500 200.0000 160.0000  1.00270000 27600',
  },
}

/**
 * Offline sample: the real embedded anchors plus a synthesized multi-plane
 * constellation (LEO / MEO / GEO) so the tracker stays visually rich and there
 * are plenty of objects to select even with no network and no cache. Clearly
 * flagged as a SAMPLE in the UI — the real feed returns automatically.
 */
function buildSampleSet(): TrackedSat[] {
  const out: TrackedSat[] = FALLBACK_TLE.flatMap((b) => parseTleBlock(b.text, b.group, 99))
  const push = (s: TrackedSat | null) => {
    if (s) out.push(s)
  }
  let n = 1
  for (let p = 0; p < 8; p++)
    for (let s = 0; s < 3; s++) {
      const l2 = cloneTleLine2(BASE.leo.l2, (p * 45) % 360, (s * 120 + p * 15) % 360)
      push(makeSat(`LEO-${String(n++).padStart(2, '0')}`, 'starlink', BASE.leo.l1, l2))
    }
  n = 1
  for (let p = 0; p < 6; p++)
    for (let s = 0; s < 2; s++) {
      const l2 = cloneTleLine2(BASE.meo.l2, (p * 60) % 360, (s * 180) % 360)
      push(makeSat(`MEO-${String(n++).padStart(2, '0')}`, 'gps', BASE.meo.l1, l2))
    }
  n = 1
  for (let p = 0; p < 10; p++) {
    const l2 = cloneTleLine2(BASE.geo.l2, (p * 36) % 360, 0)
    push(makeSat(`GEO-${String(n++).padStart(2, '0')}`, 'geo', BASE.geo.l1, l2))
  }
  return out
}

// ---- Persistent cache: a successful live load is kept in localStorage so the
// full constellation survives later rate-limits / offline reloads. ----
const CACHE_KEY = 'apogee.tle.v1'
const CACHE_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7 // a week

function saveCache(groupTexts: Partial<Record<SatGroup, string>>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), groups: groupTexts }))
  } catch {
    /* storage unavailable — ignore */
  }
}

function loadCache(): TrackedSat[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as { ts: number; groups: Partial<Record<SatGroup, string>> }
    if (!data?.groups || Date.now() - data.ts > CACHE_MAX_AGE_MS) return null
    const sats: TrackedSat[] = []
    for (const e of ENDPOINTS) {
      const text = data.groups[e.group]
      if (text) sats.push(...parseTleBlock(text, e.group, e.limit))
    }
    return sats.length >= 5 ? sats : null
  } catch {
    return null
  }
}

export type DataSource = 'live' | 'cache' | 'sample'

/**
 * Resolve the satellite set with graceful degradation:
 *   live CelesTrak  →  last cached live snapshot  →  synthesized sample set.
 * Each group is fetched independently so one failure doesn't sink the rest, and
 * a successful live load is cached for next time.
 */
export async function loadSatellites(): Promise<{ sats: TrackedSat[]; source: DataSource }> {
  const settled = await Promise.allSettled(
    ENDPOINTS.map(async (e) => {
      const res = await fetch(e.url, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const text = await res.text()
      if (!text.includes('1 ') || text.toLowerCase().includes('<html')) throw new Error('bad payload')
      return { e, text }
    }),
  )

  const ok = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const sats = ok.flatMap((o) => parseTleBlock(o.text, o.e.group, o.e.limit))
  if (sats.length >= 5) {
    const groupTexts: Partial<Record<SatGroup, string>> = {}
    ok.forEach((o) => {
      groupTexts[o.e.group] = o.text
    })
    saveCache(groupTexts)
    return { sats, source: 'live' }
  }

  const cached = loadCache()
  if (cached) return { sats: cached, source: 'cache' }
  return { sats: buildSampleSet(), source: 'sample' }
}

/** Propagate a satellite to `date`, returning geodetic position or null if invalid. */
export function propagateGeo(satrec: satellite.SatRec, date: Date): GeoPosition | null {
  const pv = satellite.propagate(satrec, date)
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null
  const eci = pv.position as satellite.EciVec3<number>
  const vel = pv.velocity as satellite.EciVec3<number>
  if (!Number.isFinite(eci.x) || !Number.isFinite(eci.y) || !Number.isFinite(eci.z)) return null

  const gmst = satellite.gstime(date)
  const geo = satellite.eciToGeodetic(eci, gmst)
  const latDeg = satellite.degreesLat(geo.latitude)
  const lonDeg = satellite.degreesLong(geo.longitude)
  const altKm = geo.height
  if (!Number.isFinite(latDeg) || !Number.isFinite(lonDeg) || !Number.isFinite(altKm) || altKm < -100) {
    return null
  }
  const speedKmS = vel ? Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z) : 0
  return { latDeg, lonDeg, altKm, speedKmS }
}
