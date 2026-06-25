import { describe, it, expect, beforeAll } from 'vitest'
import * as satellite from 'satellite.js'
import {
  STATIONS, predictPasses, samplePass, lookAngle, dopplerHz,
  azToCompass, formatDuration, formatCountdown,
  type GroundStation, type Pass, type PassSample,
} from './passes'
import { maxDopplerKHz } from './orbital'

// Real ISS TLE (epoch 2024-06-12 ≈ day 164.5). Anchoring the prediction near the
// epoch keeps SGP4 accurate and makes the test deterministic.
const ISS_L1 = '1 25544U 98067A   24164.51782528  .00016717  00000-0  30532-3 0  9994'
const ISS_L2 = '2 25544  51.6402 247.4627 0006703 130.5360 325.0288 15.49814556451516'
const FROM = new Date('2024-06-12T12:00:00Z')

// A station at the ISS inclination latitude sees frequent, high-elevation passes.
const STN: GroundStation = {
  id: 'test', name: 'Test', place: '', latDeg: 51.6, lonDeg: 0, altKm: 0.1, note: '',
}

let satrec: satellite.SatRec
let passes: Pass[]
let best: Pass
let samples: PassSample[]

beforeAll(() => {
  satrec = satellite.twoline2satrec(ISS_L1, ISS_L2)
  passes = predictPasses(satrec, STN, { fromDate: FROM, horizonHours: 24, minElevationDeg: 5 })
  best = passes.reduce((b, p) => (p.maxElDeg > b.maxElDeg ? p : b), passes[0])
  samples = samplePass(satrec, STN, best, 8.2e9)
})

describe('STATIONS catalogue integrity', () => {
  it('has five stations with unique ids and valid coordinates', () => {
    expect(STATIONS).toHaveLength(5)
    expect(new Set(STATIONS.map((s) => s.id)).size).toBe(5)
    for (const s of STATIONS) {
      expect(Math.abs(s.latDeg)).toBeLessThanOrEqual(90)
      expect(Math.abs(s.lonDeg)).toBeLessThanOrEqual(180)
      expect(s.altKm).toBeGreaterThanOrEqual(0)
    }
  })
  it('spans polar to equatorial latitudes', () => {
    const lats = STATIONS.map((s) => s.latDeg)
    expect(Math.max(...lats)).toBeGreaterThan(70) // Svalbard
    expect(Math.min(...lats)).toBeLessThan(10) // Kourou
  })
})

describe('lookAngle', () => {
  it('returns physically valid az/el/range', () => {
    const la = lookAngle(satrec, STN, FROM)
    expect(la).not.toBeNull()
    expect(la!.azDeg).toBeGreaterThanOrEqual(0)
    expect(la!.azDeg).toBeLessThan(360)
    expect(la!.elDeg).toBeGreaterThanOrEqual(-90)
    expect(la!.elDeg).toBeLessThanOrEqual(90)
    expect(la!.rangeKm).toBeGreaterThan(0)
  })
})

describe('predictPasses — ISS over a 51.6°N station', () => {
  it('finds several passes in 24 h', () => {
    expect(passes.length).toBeGreaterThanOrEqual(3)
  })
  it('every pass is well-formed: AOS < TCA ≤ LOS, positive bounded duration', () => {
    for (const p of passes) {
      expect(p.aos.getTime()).toBeLessThan(p.los.getTime())
      expect(p.tca.getTime()).toBeGreaterThanOrEqual(p.aos.getTime())
      expect(p.tca.getTime()).toBeLessThanOrEqual(p.los.getTime())
      expect(p.durationSec).toBeGreaterThan(0)
      expect(p.durationSec).toBeLessThan(15 * 60) // a LEO pass never exceeds ~12 min
    }
  })
  it('every max elevation is above the mask and ≤ 90°', () => {
    for (const p of passes) {
      expect(p.maxElDeg).toBeGreaterThan(5)
      expect(p.maxElDeg).toBeLessThanOrEqual(90)
    }
  })
  it('respects a higher elevation mask (fewer/shorter passes)', () => {
    const strict = predictPasses(satrec, STN, { fromDate: FROM, horizonHours: 24, minElevationDeg: 30 })
    expect(strict.length).toBeLessThanOrEqual(passes.length)
    for (const p of strict) expect(p.maxElDeg).toBeGreaterThan(30)
  })
})

describe('pass geometry — the highest pass of the day', () => {
  it('samples span the pass and start/end near the mask', () => {
    expect(samples.length).toBeGreaterThan(20)
    expect(samples[0].elDeg).toBeCloseTo(5, 0) // AOS at the mask
    expect(samples[samples.length - 1].elDeg).toBeCloseTo(5, 0) // LOS at the mask
  })
  it('peak elevation in the samples matches the reported max', () => {
    const peak = Math.max(...samples.map((s) => s.elDeg))
    // The reported max comes from a finer local search, so the coarse 80-sample
    // grid can sit slightly below it but never above.
    expect(peak).toBeLessThanOrEqual(best.maxElDeg + 0.1)
    expect(peak).toBeGreaterThan(best.maxElDeg - 3)
  })
  it('closest approach (min range) coincides with peak elevation', () => {
    let elIdx = 0
    let rIdx = 0
    samples.forEach((s, i) => {
      if (s.elDeg > samples[elIdx].elDeg) elIdx = i
      if (s.rangeKm < samples[rIdx].rangeKm) rIdx = i
    })
    expect(Math.abs(elIdx - rIdx)).toBeLessThanOrEqual(1)
  })
})

describe('Doppler across a pass', () => {
  it('is positive while approaching, negative while receding', () => {
    expect(samples[0].dopplerHz).toBeGreaterThan(0) // rising → closing range
    expect(samples[samples.length - 1].dopplerHz).toBeLessThan(0) // setting → opening range
    expect(samples[0].dopplerHz).toBeGreaterThan(samples[samples.length - 1].dopplerHz)
  })
  it('passes through ~0 near closest approach', () => {
    const tcaIdx = samples.reduce((b, s, i) => (s.elDeg > samples[b].elDeg ? i : b), 0)
    // the zero-crossing sits within a couple of samples of TCA
    const near = samples.slice(Math.max(0, tcaIdx - 2), tcaIdx + 3)
    expect(Math.min(...near.map((s) => Math.abs(s.dopplerHz)))).toBeLessThan(Math.abs(samples[0].dopplerHz))
  })
  it('peak shift stays under the (v/c)·f upper bound', () => {
    const peakHz = Math.max(...samples.map((s) => Math.abs(s.dopplerHz)))
    const boundHz = maxDopplerKHz(420, 8.2) * 1000 * 1.05 // full-velocity bound + 5% slack
    expect(peakHz).toBeGreaterThan(5_000)
    expect(peakHz).toBeLessThan(boundHz)
  })
  it('dopplerHz helper agrees in sign with the sampled curve', () => {
    const early = dopplerHz(satrec, STN, new Date(samples[1].tMs), 8.2e9)
    expect(Math.sign(early)).toBe(Math.sign(samples[1].dopplerHz))
  })
})

describe('formatting + azimuth helpers', () => {
  it('azToCompass maps the cardinals and wraps 360°', () => {
    expect(azToCompass(0)).toBe('N')
    expect(azToCompass(90)).toBe('E')
    expect(azToCompass(180)).toBe('S')
    expect(azToCompass(270)).toBe('W')
    expect(azToCompass(45)).toBe('NE')
    expect(azToCompass(360)).toBe('N')
  })
  it('formatDuration renders m + zero-padded s', () => {
    expect(formatDuration(465)).toBe('7m 45s')
    expect(formatDuration(605)).toBe('10m 05s')
  })
  it('formatCountdown handles future and past', () => {
    const now = new Date('2024-06-12T12:00:00Z')
    expect(formatCountdown(new Date('2024-06-12T13:01:00Z'), now)).toBe('in 1h 1m')
    expect(formatCountdown(new Date('2024-06-12T12:02:00Z'), now)).toBe('in 2m')
    expect(formatCountdown(new Date('2024-06-12T11:59:00Z'), now)).toBe('now')
  })
})

describe('latitude vs inclination drives visibility — geometry sanity', () => {
  // The ISS inclination is 51.6°, so its ground track never reaches Svalbard
  // (78°N). A far-polar station literally cannot see it — only stations within
  // reach of the ground track can. (The "polar sees everything" rule applies to
  // true polar / sun-synchronous orbits, not the ISS.)
  it('a station near the inclination sees passes a far-polar one cannot', () => {
    const svalbard = STATIONS.find((s) => s.id === 'svalbard')! // 78°N
    const nMid = predictPasses(satrec, STN, { fromDate: FROM, horizonHours: 24, minElevationDeg: 5 }).length // 51.6°N
    const nFarPolar = predictPasses(satrec, svalbard, { fromDate: FROM, horizonHours: 24, minElevationDeg: 5 }).length
    expect(nMid).toBeGreaterThan(nFarPolar)
    expect(nFarPolar).toBe(0) // ISS (51.6° incl) never rises above Svalbard's horizon
  })
})
