/**
 * linkPresets.ts — the worked-example link budgets shown on the Link Budget page.
 * Extracted into data (shared with the test suite) so the shipped numbers are
 * guarded: each preset is asserted to close / fail exactly as its note claims.
 */
import type { LinkBudgetInputs } from '../lib/rf'

export interface LinkPreset {
  name: string
  note: string
  /** Expected outcome, validated in the test suite. */
  expectClosed: boolean
  inputs: LinkBudgetInputs
}

export const LINK_PRESETS: LinkPreset[] = [
  {
    name: 'Ku-band GEO downlink',
    note: 'DTH / VSAT downlink, satellite → 1 m dish. Closes with healthy margin.',
    expectClosed: true,
    inputs: {
      txPowerW: 12, txDiameterM: 1.6, rxDiameterM: 1.0, freqGHz: 12, distanceKm: 37506,
      systemTempK: 150, bandwidthMHz: 36, dataRateMbps: 75, atmosphericLossDb: 0.4,
      rainFadeDb: 2, otherLossesDb: 1.5, efficiency: 0.6, requiredEbN0Db: 6.6,
    },
  },
  {
    name: 'Ka-band HTS (rain)',
    note: 'High-throughput spot beam in heavy rain — watch the link fail, then cut the fade.',
    expectClosed: false,
    inputs: {
      txPowerW: 8, txDiameterM: 1.1, rxDiameterM: 0.7, freqGHz: 20, distanceKm: 37506,
      systemTempK: 180, bandwidthMHz: 200, dataRateMbps: 180, atmosphericLossDb: 0.8,
      rainFadeDb: 8, otherLossesDb: 2, efficiency: 0.62, requiredEbN0Db: 5.0,
    },
  },
  {
    name: 'LEO X-band downlink',
    note: 'Short range, low power — closes comfortably despite a small spacecraft antenna.',
    expectClosed: true,
    inputs: {
      txPowerW: 3, txDiameterM: 0.4, rxDiameterM: 1.2, freqGHz: 8, distanceKm: 1200,
      systemTempK: 130, bandwidthMHz: 50, dataRateMbps: 200, atmosphericLossDb: 0.3,
      rainFadeDb: 0.5, otherLossesDb: 1, efficiency: 0.55, requiredEbN0Db: 4.4,
    },
  },
]
