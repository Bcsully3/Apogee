import { describe, it, expect } from 'vitest'
import {
  orbitalVelocity, orbitalPeriodSec, slantRange, propagationDelayMs,
  coverageHalfAngleDeg, maxDopplerKHz, formatPeriod,
} from './orbital'
import { EARTH_RADIUS_KM, GEO_ALTITUDE_KM } from './rf'

const TWO_PI = 2 * Math.PI

describe('orbitalVelocity — v = sqrt(μ/r)', () => {
  it('≈7.9 km/s at the surface (first cosmic velocity)', () => {
    expect(orbitalVelocity(0)).toBeCloseTo(7.905, 2)
  })
  it('≈7.66 km/s at the ISS altitude (420 km)', () => {
    expect(orbitalVelocity(420)).toBeCloseTo(7.66, 1)
  })
  it('≈3.07 km/s at GEO', () => {
    expect(orbitalVelocity(GEO_ALTITUDE_KM)).toBeCloseTo(3.07, 1)
  })
  it('decreases with altitude', () => {
    expect(orbitalVelocity(550)).toBeGreaterThan(orbitalVelocity(20200))
  })
})

describe('orbitalPeriodSec — T = 2π·sqrt(r³/μ)', () => {
  it('GEO period is one sidereal day (≈86,164 s / 1436 min)', () => {
    expect(orbitalPeriodSec(GEO_ALTITUDE_KM)).toBeCloseTo(86164, -2) // within ~100 s
  })
  it('≈92.9 min at the ISS altitude (420 km)', () => {
    expect(orbitalPeriodSec(420) / 60).toBeCloseTo(93, 0)
  })
  it('GPS (20,200 km) ≈ 11h 58m (half a sidereal day)', () => {
    expect(orbitalPeriodSec(20200) / 3600).toBeCloseTo(11.97, 1)
  })
})

describe("Kepler consistency — circular orbit closes: v·T = 2π·r", () => {
  it.each([0, 420, 550, 20200, GEO_ALTITUDE_KM])('holds at %i km', (alt) => {
    const r = EARTH_RADIUS_KM + alt
    const v = orbitalVelocity(alt)
    const T = orbitalPeriodSec(alt)
    expect(v * T).toBeCloseTo(TWO_PI * r, 3)
  })
})

describe('slantRange', () => {
  it('equals the altitude at the sub-satellite point (90° elevation)', () => {
    expect(slantRange(GEO_ALTITUDE_KM, 90)).toBeCloseTo(GEO_ALTITUDE_KM, 6)
    expect(slantRange(550, 90)).toBeCloseTo(550, 6)
  })
  it('equals sqrt(Rs² − Re²) at the horizon (0° elevation)', () => {
    const Rs = EARTH_RADIUS_KM + GEO_ALTITUDE_KM
    expect(slantRange(GEO_ALTITUDE_KM, 0)).toBeCloseTo(Math.sqrt(Rs * Rs - EARTH_RADIUS_KM ** 2), 3)
  })
  it('ISS at 10° elevation ≈ 1493 km', () => {
    expect(slantRange(420, 10)).toBeCloseTo(1493, 0)
  })
  it('is longer at low elevation than overhead', () => {
    expect(slantRange(550, 5)).toBeGreaterThan(slantRange(550, 90))
  })
})

describe('propagationDelayMs — d / c', () => {
  it('light travels 299,792.458 km in exactly 1000 ms', () => {
    expect(propagationDelayMs(299792.458)).toBeCloseTo(1000, 6)
  })
  it('GEO one-way delay ≈ 119 ms', () => {
    expect(propagationDelayMs(GEO_ALTITUDE_KM)).toBeCloseTo(119.4, 0)
  })
})

describe('coverageHalfAngleDeg — λ = acos(Re/Rs)', () => {
  it('GEO geocentric coverage half-angle ≈ 81.3°', () => {
    expect(coverageHalfAngleDeg(GEO_ALTITUDE_KM)).toBeCloseTo(81.3, 1)
  })
  it('matches the closed form', () => {
    const Rs = EARTH_RADIUS_KM + 550
    expect(coverageHalfAngleDeg(550)).toBeCloseTo((Math.acos(EARTH_RADIUS_KM / Rs) * 180) / Math.PI, 6)
  })
  it('grows with altitude (higher sees more)', () => {
    expect(coverageHalfAngleDeg(20200)).toBeGreaterThan(coverageHalfAngleDeg(550))
  })
})

describe('maxDopplerKHz — Δf = (v/c)·f', () => {
  it('LEO 550 km @ 12 GHz ≈ 304 kHz upper bound', () => {
    expect(maxDopplerKHz(550, 12)).toBeCloseTo(303.6, 0)
  })
  it('scales linearly with frequency', () => {
    expect(maxDopplerKHz(550, 24) / maxDopplerKHz(550, 12)).toBeCloseTo(2, 6)
  })
})

describe('formatPeriod', () => {
  it('formats hours+minutes and minutes+seconds', () => {
    expect(formatPeriod(86164)).toBe('23h 56m')
    expect(formatPeriod(5556)).toBe('1h 32m')
    expect(formatPeriod(305)).toBe('5m 5s')
  })
})
