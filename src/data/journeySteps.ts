/**
 * journeySteps.ts — the narrative + camera choreography for "The Signal's Journey".
 * Each step drives both the 3D scene (phase, camera) and the teaching panel (body, telemetry).
 *
 * Telemetry numbers are derived from a representative Ku-band GEO link
 * (≈36,000 km slant range, 14 GHz up / 12 GHz down) so the story stays quantitatively honest.
 */
import type { Phase } from '../three/sceneConfig'

export interface Telemetry {
  label: string
  value: string
  tone?: 'normal' | 'good' | 'warn'
  /** Optional glossary id for an ⓘ plain-English explanation. */
  info?: string
}

export interface JourneyStep {
  id: string
  index: number
  phase: Phase
  eyebrow: string
  title: string
  body: string
  /** expr: the equation, note: the units, plain: a beginner-friendly reading. */
  formula?: { expr: string; note: string; plain: string }
  telemetry: Telemetry[]
  /** Camera position + look-at target in scene units. */
  camera: { pos: [number, number, number]; target: [number, number, number] }
}

export const JOURNEY_STEPS: JourneyStep[] = [
  {
    id: 'uplink',
    index: 0,
    phase: 'uplink',
    eyebrow: 'Phase 01 — Origin',
    title: 'The Uplink',
    body:
      'Every link begins at a teleport. A high-power amplifier drives a large parabolic dish, concentrating energy into a pencil beam aimed at a satellite 35,786 km away. The figure of merit here is EIRP — Effective Isotropic Radiated Power — the product of transmit power and antenna gain. A 6 m Ku-band dish turns a few hundred watts into the equivalent of well over a hundred megawatts radiated isotropically, because almost none of it is wasted off-axis.',
    formula: {
      expr: 'EIRP = P_tx + G_antenna − L_feed',
      note: 'dBW = dBW + dBi − dB',
      plain:
        "How 'loud' the transmitter effectively is = its raw power, multiplied by how tightly the dish focuses the beam, minus small cable losses. A big dish makes a modest amplifier act enormous.",
    },
    telemetry: [
      { label: 'HPA Power', value: '300 W', info: 'txPower' },
      { label: 'Dish Ø', value: '6.0 m', info: 'txDish' },
      { label: 'Tx Gain', value: '56.9 dBi', tone: 'good', info: 'txGain' },
      { label: 'EIRP', value: '81.7 dBW', tone: 'good', info: 'eirp' },
      { label: 'Uplink Freq', value: '14.0 GHz', info: 'frequency' },
    ],
    camera: { pos: [-1.1, 1.3, 3.6], target: [0.4, 1.4, 6.4] },
  },
  {
    id: 'fspl',
    index: 1,
    phase: 'fspl',
    eyebrow: 'Phase 02 — The Void',
    title: 'Free-Space Path Loss',
    body:
      'Now the brutal arithmetic of distance. As the wavefront expands, power spreads over the surface of an ever-growing sphere — falling with the square of distance. Over a GEO slant path at 14 GHz, the signal is attenuated by more than 200 dB: it arrives weaker by a factor of 100 billion billion. This single term dominates the entire budget, and it is why satellite engineering obsesses over every fraction of a decibel elsewhere.',
    formula: {
      expr: 'FSPL = 20·log₁₀(d) + 20·log₁₀(f) + 32.45',
      note: 'd in km, f in MHz → dB',
      plain:
        'The signal weakens as it spreads out over distance. Double the distance (or the frequency) and you lose 6 dB — three-quarters of the power. Over 36,000 km that piles up to a staggering 200+ dB.',
    },
    telemetry: [
      { label: 'Slant Range', value: '37,506 km', info: 'slantRange' },
      { label: 'Frequency', value: '14.0 GHz', info: 'frequency' },
      { label: 'Path Loss', value: '206.8 dB', tone: 'warn', info: 'pathLoss' },
      { label: 'One-way Delay', value: '125 ms', tone: 'warn', info: 'oneWayDelay' },
      { label: 'Power Ratio', value: '4.8 × 10²⁰' },
    ],
    camera: { pos: [6.5, 4.2, 9.0], target: [1.0, 0.8, 3.0] },
  },
  {
    id: 'atmo',
    index: 2,
    phase: 'atmo',
    eyebrow: 'Phase 03 — The Air',
    title: 'Atmospheric & Rain Fade',
    body:
      'The last few kilometres through the troposphere extract their own toll. Oxygen and water vapour absorb energy; rain is worse still, with droplets that scatter higher frequencies most severely. At Ku-band a heavy storm can cost 6–10 dB; at Ka-band it can exceed 20 dB and close the link entirely. Operators fight back with adaptive coding and modulation (ACM) and uplink power control, trading data rate for availability when the weather turns.',
    formula: {
      expr: 'A_rain = γ·L = (k·R^α)·L_slant',
      note: 'ITU-R P.838 specific attenuation',
      plain:
        "Rain loss = how hard it's raining (R) combined with how far the signal travels through the storm (L). The constants k and α grow with frequency, so high bands like Ka get punished far harder than low ones.",
    },
    telemetry: [
      { label: 'Clear-air Loss', value: '0.4 dB' },
      { label: 'Rain Rate', value: '25 mm/hr', info: 'rainRate' },
      { label: 'Ku Rain Fade', value: '−6.8 dB', tone: 'warn', info: 'rainFade' },
      { label: 'Ka Equivalent', value: '−21 dB', tone: 'warn', info: 'rainFade' },
      { label: 'Mitigation', value: 'ACM + UPC', tone: 'good' },
    ],
    camera: { pos: [2.6, 1.4, 3.4], target: [0.0, 0.4, 0.0] },
  },
  {
    id: 'transponder',
    index: 3,
    phase: 'transponder',
    eyebrow: 'Phase 04 — The Bird',
    title: 'The Transponder',
    body:
      'What reaches the satellite is a whisper near the noise floor. A low-noise amplifier (LNA) lifts it without adding much noise of its own — the satellite\'s G/T figure of merit captures how good it is at this. The transponder then translates the carrier to a different downlink frequency (14 GHz → 12 GHz) so the powerful retransmission never deafens its own receiver, amplifies it through a traveling-wave-tube amplifier, and sends it back down. Bent-pipe transponders simply relay; modern regenerative payloads demodulate and re-encode onboard.',
    formula: {
      expr: 'G/T = G_rx − 10·log₁₀(T_sys)',
      note: 'figure of merit, dB/K',
      plain:
        "How good the satellite's receiver is = how much its antenna focuses, minus how noisy its own electronics are. A bigger antenna and quieter, cooler electronics both raise this score.",
    },
    telemetry: [
      { label: 'Rx Carrier', value: '−125 dBW', tone: 'warn', info: 'rxPower' },
      { label: 'Sat G/T', value: '+3.5 dB/K', tone: 'good', info: 'gOverT' },
      { label: 'Translation', value: '14 → 12 GHz', tone: 'good' },
      { label: 'TWTA Power', value: '120 W' },
      { label: 'Mode', value: 'Bent-pipe' },
    ],
    camera: { pos: [1.7, 2.0, 7.6], target: [0.4, 1.4, 6.4] },
  },
  {
    id: 'downlink',
    index: 4,
    phase: 'downlink',
    eyebrow: 'Phase 05 — The Footprint',
    title: 'Downlink & Coverage',
    body:
      'The downlink beam fans out to paint a coverage footprint on the Earth. A wide global beam reaches everyone but spreads power thinly; a narrow spot beam concentrates EIRP onto a region and, crucially, lets the same frequencies be reused in non-adjacent beams — the core idea behind high-throughput satellites (HTS) that deliver hundreds of gigabits by reusing spectrum dozens of times over.',
    formula: {
      expr: 'θ_3dB ≈ 70·λ / D',
      note: 'beamwidth sets footprint size',
      plain:
        'The beam width depends on the wavelength (λ) and the dish diameter (D). A bigger dish makes a narrower, more concentrated spot — which also lets the same frequencies be reused in other, separate beams.',
    },
    telemetry: [
      { label: 'Downlink Freq', value: '12.0 GHz', info: 'frequency' },
      { label: 'Sat EIRP', value: '52 dBW', tone: 'good', info: 'eirp' },
      { label: 'Spot Beam', value: '0.6° / ~450 km' },
      { label: 'Freq Reuse', value: '×20', tone: 'good' },
      { label: 'Footprint', value: 'Regional' },
    ],
    camera: { pos: [2.4, 2.0, 4.2], target: [0.3, 0.2, 0.6] },
  },
  {
    id: 'demod',
    index: 5,
    phase: 'demod',
    eyebrow: 'Phase 06 — Recovery',
    title: 'Demodulation & Link Margin',
    body:
      'At the receiving terminal the dish concentrates the faint carrier and the demodulator recovers symbols from a noisy constellation. Whether the bits survive comes down to one number: the link margin — how far the received Eb/N0 sits above the demodulator\'s threshold for the chosen modulation and forward-error-correction scheme. Shannon sets the ceiling on what is even possible; modern DVB-S2X with LDPC coding operates within a fraction of a dB of it. Positive margin means the link closes. The journey is complete.',
    formula: {
      expr: 'Margin = (Eb/N0)_rx − (Eb/N0)_req',
      note: 'must be ≥ 0 dB to close',
      plain:
        'The safety cushion = the signal quality you actually received minus the minimum the demodulator needs. Positive means the bits survive; negative means the link drops. Engineers design in a few dB on purpose.',
    },
    telemetry: [
      { label: 'Modulation', value: '8PSK 3/4' },
      { label: 'Required Eb/N0', value: '6.6 dB', info: 'reqEbN0' },
      { label: 'Received Eb/N0', value: '9.1 dB', tone: 'good' },
      { label: 'Link Margin', value: '+2.5 dB', tone: 'good', info: 'linkMargin' },
      { label: 'Status', value: 'LINK CLOSED', tone: 'good' },
    ],
    // Frame the receiving ground station (DOWNLINK_POS ≈ 1.86, 0.28, 0.68) so the
    // arriving downlink beam and coverage footprint are clearly in view.
    camera: { pos: [3.7, 1.9, 2.9], target: [1.86, 0.28, 0.68] },
  },
]
