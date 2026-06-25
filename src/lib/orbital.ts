/**
 * orbital.ts — Orbital-mechanics helpers (two-body / circular approximations).
 * Used by the journey scene and the orbit explorer widget.
 */
import { EARTH_RADIUS_KM, GM_EARTH } from './rf'

export interface OrbitRegime {
  name: string
  altKm: [number, number]
  example: string
  latencyMs: string
  note: string
}

export const ORBIT_REGIMES: OrbitRegime[] = [
  { name: 'LEO', altKm: [160, 2000], example: 'Starlink, ISS, imaging', latencyMs: '~5–30 ms', note: 'Low latency, but each satellite is visible only minutes — needs constellations + handover.' },
  { name: 'MEO', altKm: [2000, 35786], example: 'GPS, Galileo, O3b', latencyMs: '~50–150 ms', note: 'Balance of coverage and latency; GNSS lives here at ~20,200 km.' },
  { name: 'GEO', altKm: [35786, 35786], example: 'DTH TV, weather (GOES)', latencyMs: '~240–280 ms', note: 'Appears fixed in the sky — one satellite covers ~1/3 of Earth, but round-trip latency is high.' },
]

/** Circular orbital velocity (km/s) at a given altitude. v = sqrt(μ/r) */
export function orbitalVelocity(altitudeKm: number): number {
  const r = EARTH_RADIUS_KM + altitudeKm
  return Math.sqrt(GM_EARTH / r)
}

/** Orbital period (seconds) for a circular orbit. T = 2π·sqrt(r³/μ) */
export function orbitalPeriodSec(altitudeKm: number): number {
  const r = EARTH_RADIUS_KM + altitudeKm
  return 2 * Math.PI * Math.sqrt((r * r * r) / GM_EARTH)
}

/** Slant range (km) to a satellite at given altitude and elevation angle (deg). */
export function slantRange(altitudeKm: number, elevationDeg: number): number {
  const Re = EARTH_RADIUS_KM
  const Rs = Re + altitudeKm
  const el = (elevationDeg * Math.PI) / 180
  // Law of cosines on the Earth-center / station / satellite triangle.
  return Math.sqrt(Rs * Rs - Re * Re * Math.cos(el) * Math.cos(el)) - Re * Math.sin(el)
}

/** One-way propagation delay (ms) over a given distance. */
export function propagationDelayMs(distanceKm: number): number {
  return (distanceKm / 299_792.458) * 1000
}

/**
 * Earth-central (geocentric) coverage half-angle in degrees: the angular radius,
 * measured from the Earth's centre, of the spherical cap a satellite can see to
 * its true (0°-elevation) horizon. λ = acos(Re / Rs). For GEO this is ≈81.3°,
 * a cap covering ~42% of the surface at the geometric limit.
 */
export function coverageHalfAngleDeg(altitudeKm: number): number {
  const Re = EARTH_RADIUS_KM
  const Rs = Re + altitudeKm
  return (Math.acos(Re / Rs) * 180) / Math.PI
}

/** Doppler shift (kHz) magnitude for a LEO pass — first-order radial velocity model. */
export function maxDopplerKHz(altitudeKm: number, freqGHz: number): number {
  const v = orbitalVelocity(altitudeKm) * 1000 // m/s, tangential (upper bound on radial near horizon)
  const f = freqGHz * 1e9
  return (v * f) / 299_792_458 / 1000
}

export function formatPeriod(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}h ${m}m`
  const s = Math.round(sec % 60)
  return `${m}m ${s}s`
}
