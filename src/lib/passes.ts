/**
 * passes.ts — Ground-station pass (contact) prediction.
 *
 * Given a ground station and a satellite's SGP4 record, this computes the
 * topocentric look angles (azimuth / elevation / slant range) over time and
 * extracts the discrete *passes* — the windows when the satellite rises above
 * the station's horizon mask. This is the core function of any satellite ground
 * system: knowing when, where, and for how long you can talk to a spacecraft.
 *
 * Look angles use the same ENU transform flown in production (ECI → ECF →
 * topocentric). Doppler is derived from the numerical range-rate, which is more
 * robust than transforming the ECI velocity vector for a demo.
 */
import * as satellite from 'satellite.js'
import { SPEED_OF_LIGHT } from './rf'

const DEG = Math.PI / 180
const RAD = 180 / Math.PI

export interface GroundStation {
  id: string
  name: string
  place: string
  latDeg: number
  lonDeg: number
  altKm: number
  note: string
}

/**
 * Real, recognizable ground stations spread across latitudes so the geometry
 * lesson is visible: the polar sites (Svalbard, Fairbanks) catch nearly every
 * sun-synchronous LEO pass, while the equatorial site (Kourou) sees far fewer.
 */
export const STATIONS: GroundStation[] = [
  {
    id: 'svalbard',
    name: 'SvalSat',
    place: 'Svalbard, Norway · 78.2°N',
    latDeg: 78.229,
    lonDeg: 15.408,
    altKm: 0.46,
    note: "The world's premier polar station. At 78°N nearly every polar-orbiting satellite passes within view on every revolution — which is exactly why it exists.",
  },
  {
    id: 'fairbanks',
    name: 'Fairbanks (Poker Flat)',
    place: 'Alaska, USA · 64.8°N',
    latDeg: 64.806,
    lonDeg: -147.5,
    altKm: 0.5,
    note: 'High-latitude US station favored for polar LEO downlink — frequent passes and long high-elevation contacts for sun-synchronous orbits.',
  },
  {
    id: 'vandenberg',
    name: 'Vandenberg SFB',
    place: 'California, USA · 34.7°N',
    latDeg: 34.742,
    lonDeg: -120.572,
    altKm: 0.12,
    note: 'Mid-latitude western US. Sees a handful of usable passes a day at moderate elevations — typical of most populated-latitude sites.',
  },
  {
    id: 'wallops',
    name: 'Wallops Flight Facility',
    place: 'Virginia, USA · 37.9°N',
    latDeg: 37.94,
    lonDeg: -75.466,
    altKm: 0.012,
    note: 'NASA mid-latitude eastern US station. Geometry mirrors Vandenberg but a quarter-turn around the planet, so its pass times differ by hours.',
  },
  {
    id: 'kourou',
    name: "Kourou (Guiana Space Centre)",
    place: 'French Guiana · 5.2°N',
    latDeg: 5.236,
    lonDeg: -52.768,
    altKm: 0.05,
    note: 'Near the equator. Polar satellites only clip its horizon, so passes are fewer and lower — but it is ideal for equatorial and GEO work.',
  },
]

export interface LookAngle {
  azDeg: number
  elDeg: number
  rangeKm: number
}

export interface Pass {
  aos: Date // acquisition of signal — rises above the mask
  los: Date // loss of signal — drops below the mask
  tca: Date // time of closest approach (peak elevation)
  maxElDeg: number
  durationSec: number
  aosAzDeg: number
  losAzDeg: number
  maxElAzDeg: number
  clipped: boolean // pass runs past the start/end of the search window
}

function observerGd(station: GroundStation): satellite.GeodeticLocation {
  return { longitude: station.lonDeg * DEG, latitude: station.latDeg * DEG, height: station.altKm }
}

/** Full topocentric look angle, or null if the satellite cannot be propagated. */
export function lookAngle(satrec: satellite.SatRec, station: GroundStation, date: Date): LookAngle | null {
  const pv = satellite.propagate(satrec, date)
  if (!pv || !pv.position || typeof pv.position === 'boolean') return null
  const eci = pv.position as satellite.EciVec3<number>
  if (!Number.isFinite(eci.x)) return null
  const gmst = satellite.gstime(date)
  const ecf = satellite.eciToEcf(eci, gmst)
  const la = satellite.ecfToLookAngles(observerGd(station), ecf)
  const elDeg = la.elevation * RAD
  let azDeg = la.azimuth * RAD
  if (azDeg < 0) azDeg += 360
  if (!Number.isFinite(elDeg) || !Number.isFinite(la.rangeSat)) return null
  return { azDeg, elDeg, rangeKm: la.rangeSat }
}

/** Elevation only (degrees), for the hot prediction loop. NaN if invalid. */
function elevationDeg(satrec: satellite.SatRec, obs: satellite.GeodeticLocation, ms: number): number {
  const pv = satellite.propagate(satrec, new Date(ms))
  if (!pv || !pv.position || typeof pv.position === 'boolean') return NaN
  const eci = pv.position as satellite.EciVec3<number>
  if (!Number.isFinite(eci.x)) return NaN
  const ecf = satellite.eciToEcf(eci, satellite.gstime(new Date(ms)))
  return satellite.ecfToLookAngles(obs, ecf).elevation * RAD
}

/** Slant range (km) only, used for numerical Doppler. NaN if invalid. */
function rangeKmAt(satrec: satellite.SatRec, obs: satellite.GeodeticLocation, ms: number): number {
  const pv = satellite.propagate(satrec, new Date(ms))
  if (!pv || !pv.position || typeof pv.position === 'boolean') return NaN
  const eci = pv.position as satellite.EciVec3<number>
  if (!Number.isFinite(eci.x)) return NaN
  const ecf = satellite.eciToEcf(eci, satellite.gstime(new Date(ms)))
  return satellite.ecfToLookAngles(obs, ecf).rangeSat
}

/**
 * Doppler shift (Hz) of a downlink at `freqHz`, from the line-of-sight
 * range-rate: Δf = −(ṙ/c)·f. Positive while the satellite approaches (range
 * shrinking), zero at closest approach, negative as it recedes.
 */
export function dopplerHz(satrec: satellite.SatRec, station: GroundStation, date: Date, freqHz: number): number {
  const obs = observerGd(station)
  const ms = date.getTime()
  const r1 = rangeKmAt(satrec, obs, ms - 500)
  const r2 = rangeKmAt(satrec, obs, ms + 500)
  if (!Number.isFinite(r1) || !Number.isFinite(r2)) return 0
  const rangeRateMS = ((r2 - r1) * 1000) / 1 // km over 1 s → m/s
  return -(rangeRateMS / SPEED_OF_LIGHT) * freqHz
}

/** Bisection refine of an elevation = `target` crossing inside [t0, t1] ms. */
function refineCrossing(
  satrec: satellite.SatRec,
  obs: satellite.GeodeticLocation,
  t0: number,
  t1: number,
  target: number,
): number {
  let lo = t0
  let hi = t1
  const fLo = elevationDeg(satrec, obs, lo) - target
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2
    const fMid = elevationDeg(satrec, obs, mid) - target
    if (Number.isNaN(fMid)) break
    if (Math.sign(fMid) === Math.sign(fLo)) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Local fine search for the elevation peak around a coarse maximum. */
function refinePeak(
  satrec: satellite.SatRec,
  obs: satellite.GeodeticLocation,
  centerMs: number,
  spanMs: number,
): { ms: number; el: number } {
  let bestMs = centerMs
  let bestEl = elevationDeg(satrec, obs, centerMs)
  const step = spanMs / 20
  for (let t = centerMs - spanMs; t <= centerMs + spanMs; t += step) {
    const el = elevationDeg(satrec, obs, t)
    if (Number.isFinite(el) && el > bestEl) {
      bestEl = el
      bestMs = t
    }
  }
  return { ms: bestMs, el: bestEl }
}

export interface PredictOptions {
  fromDate?: Date
  horizonHours?: number
  minElevationDeg?: number
  coarseStepSec?: number
  maxPasses?: number
}

/**
 * Predict the upcoming passes of `satrec` over `station`. Walks a coarse time
 * grid detecting horizon-mask crossings, then refines AOS/LOS to sub-second and
 * the peak elevation locally. Returns passes in chronological order.
 */
export function predictPasses(
  satrec: satellite.SatRec,
  station: GroundStation,
  opts: PredictOptions = {},
): Pass[] {
  const {
    fromDate = new Date(),
    horizonHours = 24,
    minElevationDeg = 5,
    coarseStepSec = 30,
    maxPasses = 10,
  } = opts

  const obs = observerGd(station)
  const stepMs = coarseStepSec * 1000
  const start = fromDate.getTime()
  const end = start + horizonHours * 3600 * 1000

  const passes: Pass[] = []
  let prev = elevationDeg(satrec, obs, start)
  let inPass = prev >= minElevationDeg
  let aosMs = inPass ? start : 0
  let aosClipped = inPass
  let peakMs = start
  let peakEl = inPass ? prev : -90

  for (let t = start + stepMs; t <= end && passes.length < maxPasses; t += stepMs) {
    const el = elevationDeg(satrec, obs, t)
    if (Number.isNaN(el)) {
      prev = el
      continue
    }
    if (!inPass && el >= minElevationDeg) {
      aosMs = refineCrossing(satrec, obs, t - stepMs, t, minElevationDeg)
      aosClipped = false
      inPass = true
      peakMs = t
      peakEl = el
    } else if (inPass) {
      if (el > peakEl) {
        peakEl = el
        peakMs = t
      }
      if (el < minElevationDeg) {
        const losMs = refineCrossing(satrec, obs, t - stepMs, t, minElevationDeg)
        const peak = refinePeak(satrec, obs, peakMs, stepMs)
        passes.push(buildPass(satrec, station, aosMs, losMs, peak, aosClipped, false))
        inPass = false
        peakEl = -90
      }
    }
    prev = el
  }

  // Pass still in progress at the end of the window → clip it.
  if (inPass && passes.length < maxPasses) {
    const peak = refinePeak(satrec, obs, peakMs, stepMs)
    passes.push(buildPass(satrec, station, aosMs, end, peak, aosClipped, true))
  }

  return passes
}

function buildPass(
  satrec: satellite.SatRec,
  station: GroundStation,
  aosMs: number,
  losMs: number,
  peak: { ms: number; el: number },
  aosClipped: boolean,
  losClipped: boolean,
): Pass {
  const aosLA = lookAngle(satrec, station, new Date(aosMs))
  const losLA = lookAngle(satrec, station, new Date(losMs))
  const tcaLA = lookAngle(satrec, station, new Date(peak.ms))
  return {
    aos: new Date(aosMs),
    los: new Date(losMs),
    tca: new Date(peak.ms),
    maxElDeg: peak.el,
    durationSec: (losMs - aosMs) / 1000,
    aosAzDeg: aosLA?.azDeg ?? 0,
    losAzDeg: losLA?.azDeg ?? 0,
    maxElAzDeg: tcaLA?.azDeg ?? 0,
    clipped: aosClipped || losClipped,
  }
}

/** Sample look angle + Doppler evenly across a pass (for the detail charts). */
export interface PassSample {
  tMs: number
  azDeg: number
  elDeg: number
  rangeKm: number
  dopplerHz: number
}

export function samplePass(
  satrec: satellite.SatRec,
  station: GroundStation,
  pass: Pass,
  freqHz: number,
  n = 80,
): PassSample[] {
  const out: PassSample[] = []
  const a = pass.aos.getTime()
  const b = pass.los.getTime()
  for (let i = 0; i <= n; i++) {
    const ms = a + ((b - a) * i) / n
    const la = lookAngle(satrec, station, new Date(ms))
    if (!la) continue
    out.push({
      tMs: ms,
      azDeg: la.azDeg,
      elDeg: la.elDeg,
      rangeKm: la.rangeKm,
      dopplerHz: dopplerHz(satrec, station, new Date(ms), freqHz),
    })
  }
  return out
}

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW']

/** 16-point compass direction for an azimuth in degrees. */
export function azToCompass(azDeg: number): string {
  return COMPASS[Math.round((((azDeg % 360) + 360) % 360) / 22.5) % 16]
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${m}m ${String(s).padStart(2, '0')}s`
}

/** Short "in 1h 12m" / "in 4m" style countdown for a future time. */
export function formatCountdown(target: Date, now: Date): string {
  let s = Math.round((target.getTime() - now.getTime()) / 1000)
  if (s <= 0) return 'now'
  const h = Math.floor(s / 3600)
  s -= h * 3600
  const m = Math.floor(s / 60)
  if (h > 0) return `in ${h}h ${m}m`
  if (m > 0) return `in ${m}m`
  return `in ${s}s`
}
