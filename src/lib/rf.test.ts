import { describe, it, expect } from 'vitest'
import {
  freeSpacePathLoss, parabolicGain, beamwidthDeg, eirp, gOverT,
  wattsToDbw, dbwToWatts, computeLinkBudget, approxRainFade,
  RAIN_FADE_AXIS_MAX, BOLTZMANN_DBW, GEO_ALTITUDE_KM, EARTH_RADIUS_KM,
  type LinkBudgetInputs,
} from './rf'
import { LINK_PRESETS } from '../data/linkPresets'

describe('decibel conversions', () => {
  it('watts ↔ dBW round-trip', () => {
    expect(wattsToDbw(1)).toBeCloseTo(0, 9)
    expect(wattsToDbw(300)).toBeCloseTo(24.7712, 3)
    expect(dbwToWatts(wattsToDbw(300))).toBeCloseTo(300, 6)
  })
  it('+3 dB ≈ doubling of power', () => {
    expect(wattsToDbw(2) - wattsToDbw(1)).toBeCloseTo(3.0103, 3)
  })
})

describe('freeSpacePathLoss', () => {
  // FSPL(dB) = 20log10(d_km) + 20log10(f_MHz) + 32.44778
  it('matches a hand-computed Ku-band GEO value', () => {
    // 35,786 km @ 12 GHz → ~205.1 dB (textbook Ku downlink)
    expect(freeSpacePathLoss(GEO_ALTITUDE_KM, 12)).toBeCloseTo(205.11, 1)
  })
  it("reproduces the Journey scene's 14 GHz figure", () => {
    // 37,506 km slant @ 14 GHz → 206.8 dB (shown in journeySteps)
    expect(freeSpacePathLoss(37506, 14)).toBeCloseTo(206.85, 1)
  })
  it('adds 6.02 dB per doubling of distance', () => {
    const a = freeSpacePathLoss(1000, 10)
    const b = freeSpacePathLoss(2000, 10)
    expect(b - a).toBeCloseTo(6.0206, 3)
  })
  it('adds 6.02 dB per doubling of frequency', () => {
    const a = freeSpacePathLoss(1000, 10)
    const b = freeSpacePathLoss(1000, 20)
    expect(b - a).toBeCloseTo(6.0206, 3)
  })
})

describe('parabolicGain', () => {
  it('1 m dish @ 12 GHz, 60% eff ≈ 39.8 dBi', () => {
    expect(parabolicGain(1.0, 12, 0.6)).toBeCloseTo(39.77, 1)
  })
  it('6 m dish @ 14 GHz ≈ 56.7 dBi (Journey uplink antenna)', () => {
    expect(parabolicGain(6.0, 14, 0.6)).toBeCloseTo(56.7, 1)
  })
  it('quadruples gain (+6 dB) when diameter doubles', () => {
    const a = parabolicGain(1, 12, 0.6)
    const b = parabolicGain(2, 12, 0.6)
    expect(b - a).toBeCloseTo(6.0206, 3)
  })
  it('scales with efficiency as 10·log10(η)', () => {
    const full = parabolicGain(2, 12, 1.0)
    const half = parabolicGain(2, 12, 0.5)
    expect(full - half).toBeCloseTo(3.0103, 3)
  })
})

describe('beamwidth, EIRP, G/T', () => {
  it('beamwidth ≈ 70·λ/D', () => {
    // 1 m @ 12 GHz: λ = 0.025 m → ~1.75°
    expect(beamwidthDeg(1, 12)).toBeCloseTo(1.749, 2)
  })
  it('EIRP sums power and gain, subtracts feed loss', () => {
    expect(eirp(24.77, 56.7, 1.5)).toBeCloseTo(79.97, 2)
  })
  it('G/T = G − 10log10(T)', () => {
    expect(gOverT(40, 290)).toBeCloseTo(40 - 24.6239, 3)
  })
})

describe('approxRainFade (pedagogical ITU-style model)', () => {
  it('is zero with no rain or no frequency', () => {
    expect(approxRainFade(20, 0)).toBe(0)
    expect(approxRainFade(0, 50)).toBe(0)
  })
  it('increases monotonically with rain rate', () => {
    expect(approxRainFade(20, 5)).toBeLessThan(approxRainFade(20, 25))
    expect(approxRainFade(20, 25)).toBeLessThan(approxRainFade(20, 90))
  })
  it('increases steeply with frequency (C-band shrugs, Ka suffers)', () => {
    expect(approxRainFade(6, 25)).toBeLessThan(1.5) // C-band, barely any
    expect(approxRainFade(30, 25)).toBeGreaterThan(approxRainFade(12, 25))
  })
  it('gives a sane magnitude at 20 GHz / 25 mm·hr⁻¹', () => {
    expect(approxRainFade(20, 25)).toBeCloseTo(7.2, 0) // ~7 dB, heavy-rain Ka
  })
  it('chart axis ceiling is 40 dB', () => {
    expect(RAIN_FADE_AXIS_MAX).toBe(40)
  })
})

describe('computeLinkBudget — internal identities', () => {
  const inp: LinkBudgetInputs = LINK_PRESETS[0].inputs
  const r = computeLinkBudget(inp)

  it('C/N0 equals the waterfall sum EIRP − FSPL − ΣL + G/T − k', () => {
    const sumLoss = inp.atmosphericLossDb + inp.rainFadeDb + inp.otherLossesDb
    const reconstructed = r.eirpDbw - r.fsplDb - sumLoss + r.gOverTDbK - BOLTZMANN_DBW
    expect(reconstructed).toBeCloseTo(r.cOverN0DbHz, 6)
  })
  it('Eb/N0 = C/N0 − 10log10(Rb)', () => {
    expect(r.cOverN0DbHz - 10 * Math.log10(inp.dataRateMbps * 1e6)).toBeCloseTo(r.ebN0Db, 6)
  })
  it('C/N = C/N0 − 10log10(B)', () => {
    expect(r.cOverN0DbHz - 10 * Math.log10(inp.bandwidthMHz * 1e6)).toBeCloseTo(r.cOverNDb, 6)
  })
  it('margin = Eb/N0 − required', () => {
    expect(r.ebN0Db - inp.requiredEbN0Db).toBeCloseTo(r.linkMarginDb, 6)
  })
  it('actual data rate stays under the Shannon ceiling', () => {
    expect(inp.dataRateMbps).toBeLessThan(r.shannonCapacityMbps)
  })
  it('Boltzmann constant is the standard −228.6 dBW/K/Hz', () => {
    expect(BOLTZMANN_DBW).toBeCloseTo(-228.6, 1)
  })
})

describe('computeLinkBudget — shipped presets behave as labelled', () => {
  it.each(LINK_PRESETS)('$name → closed=$expectClosed', (preset) => {
    const r = computeLinkBudget(preset.inputs)
    expect(r.closed).toBe(preset.expectClosed)
    expect(r.closed).toBe(r.linkMarginDb >= 0)
  })

  it('Ku-band GEO downlink closes with ~6.5 dB margin', () => {
    const r = computeLinkBudget(LINK_PRESETS[0].inputs)
    expect(r.linkMarginDb).toBeCloseTo(6.49, 0)
  })
  it('Ka-band HTS fails in heavy rain (negative margin)', () => {
    const r = computeLinkBudget(LINK_PRESETS[1].inputs)
    expect(r.linkMarginDb).toBeLessThan(0)
  })
  it('LEO X-band closes with large margin', () => {
    const r = computeLinkBudget(LINK_PRESETS[2].inputs)
    expect(r.linkMarginDb).toBeGreaterThan(10)
  })
  it('cutting the Ka rain fade rescues the link', () => {
    const failing = LINK_PRESETS[1].inputs
    const cleared = computeLinkBudget({ ...failing, rainFadeDb: 0 })
    expect(computeLinkBudget(failing).closed).toBe(false)
    expect(cleared.linkMarginDb).toBeGreaterThan(computeLinkBudget(failing).linkMarginDb)
  })
})

describe('constants', () => {
  it('Earth radius and GEO altitude are the standard values', () => {
    expect(EARTH_RADIUS_KM).toBeCloseTo(6378.137, 3)
    expect(GEO_ALTITUDE_KM).toBe(35786)
  })
})
