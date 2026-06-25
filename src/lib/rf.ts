/**
 * rf.ts — Radio-frequency link-budget mathematics.
 *
 * All decibel conventions follow standard satellite-comms practice:
 *  - Powers in dBW unless noted, gains in dBi, temperatures in Kelvin.
 *  - Boltzmann's constant in dB:  k = 10·log10(1.380649e-23) = -228.6 dBW/K/Hz
 *
 * References: Maral & Bousquet, "Satellite Communications Systems";
 * ITU-R P.618 (atmospheric attenuation).
 */

export const SPEED_OF_LIGHT = 299_792_458 // m/s
export const BOLTZMANN_DBW = -228.6 // dBW / K / Hz
export const EARTH_RADIUS_KM = 6378.137
export const GEO_ALTITUDE_KM = 35_786
export const GM_EARTH = 398_600.4418 // km^3 / s^2 (standard gravitational parameter)

/** Free-space path loss in dB. distance in km, frequency in GHz. */
export function freeSpacePathLoss(distanceKm: number, freqGHz: number): number {
  // FSPL(dB) = 20log10(d_km) + 20log10(f_MHz) + 32.44778
  const freqMHz = freqGHz * 1000
  return 20 * Math.log10(distanceKm) + 20 * Math.log10(freqMHz) + 32.44778
}

/**
 * Parabolic (dish) antenna gain in dBi.
 * diameter in m, frequency in GHz, efficiency 0..1 (typical 0.55–0.70).
 * G = eta · (π·D·f/c)^2
 */
export function parabolicGain(diameterM: number, freqGHz: number, efficiency = 0.6): number {
  const freqHz = freqGHz * 1e9
  const ratio = (Math.PI * diameterM * freqHz) / SPEED_OF_LIGHT
  const linear = efficiency * ratio * ratio
  return 10 * Math.log10(linear)
}

/** -3 dB beamwidth (degrees) of a parabolic dish. */
export function beamwidthDeg(diameterM: number, freqGHz: number): number {
  const lambda = SPEED_OF_LIGHT / (freqGHz * 1e9)
  return 70 * (lambda / diameterM) // common engineering approximation
}

/** EIRP (dBW) = Tx power (dBW) + antenna gain (dBi) − feed losses (dB). */
export function eirp(txPowerDbw: number, antennaGainDbi: number, feedLossDb = 0): number {
  return txPowerDbw + antennaGainDbi - feedLossDb
}

/** Figure of merit G/T (dB/K) = receive gain (dBi) − 10log10(system noise temp). */
export function gOverT(rxGainDbi: number, systemTempK: number): number {
  return rxGainDbi - 10 * Math.log10(systemTempK)
}

/** Watts → dBW. */
export const wattsToDbw = (w: number) => 10 * Math.log10(w)
/** dBW → Watts. */
export const dbwToWatts = (dbw: number) => Math.pow(10, dbw / 10)

export interface LinkBudgetInputs {
  txPowerW: number
  txDiameterM: number
  rxDiameterM: number
  freqGHz: number
  distanceKm: number
  systemTempK: number
  bandwidthMHz: number
  dataRateMbps: number
  atmosphericLossDb: number
  rainFadeDb: number
  otherLossesDb: number
  efficiency: number
  requiredEbN0Db: number // demod threshold for target BER incl. coding gain
}

export interface LinkBudgetResult {
  txGainDbi: number
  rxGainDbi: number
  eirpDbw: number
  fsplDb: number
  totalLossDb: number
  gOverTDbK: number
  rxPowerDbw: number
  cOverN0DbHz: number
  cOverNDb: number
  ebN0Db: number
  linkMarginDb: number
  shannonCapacityMbps: number
  closed: boolean
}

/**
 * Full one-way link budget.
 *
 *  C/N0 = EIRP − FSPL − ΣLosses + G/T − k        [dB-Hz]
 *  C/N  = C/N0 − 10log10(B)                        [dB]
 *  Eb/N0 = C/N0 − 10log10(Rb)                      [dB]
 *  Margin = Eb/N0 − (Eb/N0)required                [dB]
 */
export function computeLinkBudget(i: LinkBudgetInputs): LinkBudgetResult {
  const txGainDbi = parabolicGain(i.txDiameterM, i.freqGHz, i.efficiency)
  const rxGainDbi = parabolicGain(i.rxDiameterM, i.freqGHz, i.efficiency)
  const eirpDbw = eirp(wattsToDbw(i.txPowerW), txGainDbi)
  const fsplDb = freeSpacePathLoss(i.distanceKm, i.freqGHz)
  const totalLossDb = fsplDb + i.atmosphericLossDb + i.rainFadeDb + i.otherLossesDb
  const gOverTDbK = gOverT(rxGainDbi, i.systemTempK)

  // Received carrier power (for display): C = EIRP − losses + Grx
  const rxPowerDbw = eirpDbw - totalLossDb + rxGainDbi

  const cOverN0DbHz = eirpDbw - totalLossDb + gOverTDbK - BOLTZMANN_DBW
  const bandwidthHz = i.bandwidthMHz * 1e6
  const dataRateBps = i.dataRateMbps * 1e6
  const cOverNDb = cOverN0DbHz - 10 * Math.log10(bandwidthHz)
  const ebN0Db = cOverN0DbHz - 10 * Math.log10(dataRateBps)
  const linkMarginDb = ebN0Db - i.requiredEbN0Db

  // Shannon–Hartley capacity for context: C = B·log2(1 + SNR)
  const snrLinear = Math.pow(10, cOverNDb / 10)
  const shannonCapacityMbps = (bandwidthHz * Math.log2(1 + snrLinear)) / 1e6

  return {
    txGainDbi,
    rxGainDbi,
    eirpDbw,
    fsplDb,
    totalLossDb,
    gOverTDbK,
    rxPowerDbw,
    cOverN0DbHz,
    cOverNDb,
    ebN0Db,
    linkMarginDb,
    shannonCapacityMbps,
    closed: linkMarginDb >= 0,
  }
}

/** Frequency band reference data used across the app. */
export interface RfBand {
  name: string
  rangeGHz: [number, number]
  uses: string
  rainSensitivity: 'low' | 'moderate' | 'high' | 'severe'
  note: string
}

export const RF_BANDS: RfBand[] = [
  { name: 'L', rangeGHz: [1, 2], uses: 'GPS, Iridium, mobile sat phones', rainSensitivity: 'low', note: 'Penetrates weather and foliage; modest bandwidth.' },
  { name: 'S', rangeGHz: [2, 4], uses: 'Weather radar, some LEO, telemetry', rainSensitivity: 'low', note: 'Robust link, used for TT&C and 5G n78 nearby.' },
  { name: 'C', rangeGHz: [4, 8], uses: 'Fixed satellite, legacy TV backhaul', rainSensitivity: 'low', note: 'Very rain-tolerant; large dishes required.' },
  { name: 'X', rangeGHz: [8, 12], uses: 'Military / government SATCOM', rainSensitivity: 'moderate', note: 'Protected band, good balance of size and weather.' },
  { name: 'Ku', rangeGHz: [12, 18], uses: 'DTH TV, VSAT, broadband', rainSensitivity: 'high', note: 'Smaller dishes; noticeable rain fade.' },
  { name: 'K', rangeGHz: [18, 26.5], uses: 'Inter-satellite links, HTS feeder', rainSensitivity: 'severe', note: 'Straddles the 22 GHz water-vapor absorption line; largely avoided for ground links.' },
  { name: 'Ka', rangeGHz: [26.5, 40], uses: 'HTS broadband, Starlink user links', rainSensitivity: 'severe', note: 'Huge bandwidth; severe rain fade demands fade mitigation.' },
  { name: 'V', rangeGHz: [40, 75], uses: 'Next-gen HTS feeder, 5G mmWave', rainSensitivity: 'severe', note: 'Frontier band; atmospheric absorption is a major factor.' },
]

/**
 * Approximate rain attenuation (dB) over a slant path, ITU-R P.838 style
 * (specific attenuation γ = k·R^α, with the path length folded in). Coefficients
 * are tuned for a readable demo: a couple of dB at Ku in heavy rain, rising to
 * tens of dB — "off the chart" — at Ka/V in a downpour.
 */
export function approxRainFade(freqGHz: number, rainRateMmHr: number): number {
  if (rainRateMmHr <= 0 || freqGHz <= 0) return 0
  return Math.pow(freqGHz / 10, 1.65) * Math.pow(rainRateMmHr / 10, 0.9)
}

/** Fixed ceiling (dB) used as the chart's y-axis max so the curve's height is meaningful. */
export const RAIN_FADE_AXIS_MAX = 40
