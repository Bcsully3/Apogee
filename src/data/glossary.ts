/**
 * glossary.ts — beginner-friendly, plain-English definitions for the jargon
 * used across the modules. Surfaced via <Info id="..." /> tooltips.
 * Keep these conversational and assume no prior RF knowledge.
 */
export interface GlossEntry {
  term: string
  plain: string
}

export const GLOSSARY: Record<string, GlossEntry> = {
  // ----- Decibels & constants -----
  decibel: {
    term: 'Decibel (dB)',
    plain:
      'A compact way to write very big or very small ratios. Every +3 dB roughly doubles the power; every −3 dB halves it. +10 dB is 10×, −10 dB is one-tenth. Using dB turns hard multiplication into simple addition.',
  },
  boltzmann: {
    term: "Boltzmann's Constant",
    plain:
      'A fixed number from physics (−228.6 dB) that represents the unavoidable thermal noise floor of the universe. It sets the baseline every receiver has to fight against.',
  },

  // ----- Link budget inputs -----
  txPower: {
    term: 'Transmit Power',
    plain:
      "How much radio power the transmitter pushes out, in watts — like a light bulb's wattage. More power makes a stronger signal, but it's expensive, so engineers lean on big antennas instead.",
  },
  txDish: {
    term: 'Transmit Dish Size',
    plain:
      'The diameter of the sending antenna. A bigger dish squeezes the energy into a tighter, stronger beam aimed at the satellite, instead of spraying it everywhere.',
  },
  rxDish: {
    term: 'Receive Dish Size',
    plain:
      'The diameter of the receiving antenna. A bigger dish collects more of the faint incoming signal — like a bigger bucket catching more rain.',
  },
  frequency: {
    term: 'Frequency',
    plain:
      'Which radio "channel" the signal rides on, in gigahertz (GHz). Higher frequencies can carry more data and use smaller dishes, but they fade much more in rain.',
  },
  slantRange: {
    term: 'Slant Range',
    plain:
      "The real line-of-sight distance to the satellite. It's longer than the straight-up altitude because the satellite is usually off to the side, low on your horizon.",
  },
  systemTemp: {
    term: 'System Noise Temperature',
    plain:
      'A score for how much background hiss the receiver\'s own electronics add, measured in Kelvin. Lower is better — less self-noise means a cleaner signal. Cooled amplifiers push this down.',
  },
  bandwidth: {
    term: 'Bandwidth',
    plain:
      'How wide a slice of spectrum the signal occupies, in MHz. A wider slice can carry more data per second — but also lets in more noise.',
  },
  dataRate: {
    term: 'Data Rate',
    plain:
      'How many megabits per second you are trying to push through the link. Asking for more data makes the link harder to close, because each bit gets less energy.',
  },
  rainFade: {
    term: 'Rain Fade',
    plain:
      'Extra signal loss when rain absorbs and scatters the beam. It gets dramatically worse at higher frequencies — a non-issue at C-band, but it can knock out a Ka-band link entirely.',
  },
  reqEbN0: {
    term: 'Required Eb/N₀',
    plain:
      'The minimum signal-quality-per-bit the receiver needs to decode without errors. It depends on the modulation and error-correction scheme. The link "closes" only if the received quality beats this threshold.',
  },

  // ----- Link budget outputs -----
  txGain: {
    term: 'Transmit Gain',
    plain:
      'How much the transmit dish focuses the signal toward the satellite versus spraying it in every direction, in dBi. Bigger dish or higher frequency → more gain.',
  },
  rxGain: {
    term: 'Receive Gain',
    plain:
      'The same focusing idea for the receiving dish — how strongly it favours the satellite\'s direction over everything else.',
  },
  eirp: {
    term: 'EIRP',
    plain:
      'Effective Isotropic Radiated Power = transmit power + antenna gain. One number for how "loud" the transmitter effectively is in the direction it\'s pointing. A modest amplifier behind a big dish yields an enormous EIRP.',
  },
  pathLoss: {
    term: 'Free-Space Path Loss',
    plain:
      'How much the signal weakens simply by spreading out over the vast distance to orbit — it thins over the surface of an ever-growing sphere. This is by far the biggest loss in the whole budget (200+ dB to GEO).',
  },
  gOverT: {
    term: 'G/T — Figure of Merit',
    plain:
      "The receiver's overall quality score: its antenna gain divided by its noise temperature. Higher G/T means a more sensitive receiver. It bundles 'big dish' and 'quiet electronics' into one number.",
  },
  rxPower: {
    term: 'Received Power',
    plain:
      'The actual carrier power arriving at the receiver — astonishingly tiny, often less than a billionth of a billionth of a watt. The whole game is pulling this out of the noise.',
  },
  cn0: {
    term: 'C/N₀ (Carrier-to-Noise Density)',
    plain:
      'The ratio of signal power to noise, measured per hertz. It is the core quality number of the link — everything else (data rate, margin) is derived from it.',
  },
  cn: {
    term: 'C/N (Carrier-to-Noise Ratio)',
    plain:
      "The signal-to-noise ratio across the whole signal's bandwidth. It has to stay high enough for the demodulator to recover the bits.",
  },
  shannon: {
    term: 'Shannon Capacity',
    plain:
      'The theoretical maximum data rate this link could ever carry, set by Claude Shannon\'s 1948 law. Real systems can approach it but never beat it — modern coding gets within a fraction of a dB.',
  },
  linkMargin: {
    term: 'Link Margin',
    plain:
      'How much signal quality you have to spare above the bare minimum. Positive margin = the link works (and survives rain, aging, and pointing errors). Negative = it fails. Engineers design in a few dB of cushion on purpose.',
  },
  budgetWaterfall: {
    term: 'Budget Waterfall',
    plain:
      'A running tally of the link in decibels: start with EIRP, subtract the losses (path loss, rain), add back what the receiver recovers (G/T), and remove the noise floor. What remains is your signal quality.',
  },

  // ----- Spectrum -----
  rainAttenuation: {
    term: 'Rain Attenuation',
    plain:
      'How many decibels of signal raindrops steal as it passes through a storm. The curve climbs steeply with frequency — which is the central trade-off of picking a band.',
  },
  rainRate: {
    term: 'Rain Rate',
    plain:
      'How hard it is raining, in millimetres per hour. Drizzle is ~1, heavy rain ~25, a tropical downpour ~100. Heavier rain steals more signal, especially at high frequencies.',
  },
  rainSensitivity: {
    term: 'Rain Sensitivity',
    plain:
      'A quick label for how badly rain hurts a band. Low-frequency bands (L, C) shrug off weather; high-frequency bands (Ku, Ka) suffer badly and need fade-mitigation tricks.',
  },
  band: {
    term: 'Frequency Band',
    plain:
      'A named range of frequencies (L, S, C, X, Ku, K, Ka, V) with its own personality — a trade-off between data capacity, antenna size, and how much weather hurts it.',
  },

  // ----- Orbits -----
  altitude: {
    term: 'Altitude',
    plain:
      'How high above the surface the satellite orbits. Altitude decides almost everything else: speed, how long it takes to circle Earth, how much ground it sees, and the signal delay.',
  },
  orbitalVelocity: {
    term: 'Orbital Velocity',
    plain:
      'How fast the satellite must travel to stay in orbit. Lower orbits require higher speed (the ISS races at ~7.7 km/s); high orbits crawl. It comes straight from balancing gravity against motion.',
  },
  orbitalPeriod: {
    term: 'Orbital Period',
    plain:
      'How long one full lap around the Earth takes. Low orbits: ~90 minutes. GEO: exactly one day, which is why those satellites appear to hang still in the sky.',
  },
  oneWayDelay: {
    term: 'One-Way Delay',
    plain:
      'How long the signal takes to travel up (or down) once, limited by the speed of light. To GEO that is ~120 ms each way — noticeable as lag on a phone call.',
  },
  roundTripLatency: {
    term: 'Round-Trip Latency',
    plain:
      'The time for a signal to go up to the satellite and back down — double the one-way delay. This is why GEO video calls feel laggy and LEO constellations (like Starlink) exist to cut it.',
  },
  earthCoverage: {
    term: 'Earth Coverage',
    plain:
      'How much of the planet a single satellite can "see" from its altitude. Higher orbits see more of Earth at once — one GEO satellite covers nearly a third of the globe.',
  },
  maxDoppler: {
    term: 'Doppler Shift',
    plain:
      "How much the signal's frequency gets stretched or squeezed because the satellite is racing toward or away from you (like a siren changing pitch). Fast LEO satellites force receivers to constantly retune.",
  },
  orbitRegime: {
    term: 'Orbit Regime',
    plain:
      'The altitude band a satellite lives in: LEO (low, fast, short delay), MEO (medium, where GPS lives), or GEO (high, fixed over one spot). Each is a different set of trade-offs.',
  },

  // ----- Passes / ground segment -----
  groundStation: {
    term: 'Ground Station',
    plain:
      'The antenna on the ground that talks to the satellite. Where it sits on Earth decides which satellites it can see and when — polar stations catch nearly every low-orbit pass, equatorial ones see far fewer.',
  },
  pass: {
    term: 'Pass (Contact)',
    plain:
      'A single window when the satellite is above the station\'s horizon and they can talk. A low-orbit pass lasts only a few minutes, so ground systems schedule every contact carefully.',
  },
  aosLos: {
    term: 'AOS / LOS',
    plain:
      'Acquisition of Signal and Loss of Signal — the moments the satellite rises above, and later drops below, the station\'s horizon mask. They bracket every contact.',
  },
  elevationAngle: {
    term: 'Elevation',
    plain:
      'How high the satellite sits above the horizon, from 0° (on the horizon) to 90° (straight overhead). Higher elevation means a shorter, cleaner path through less atmosphere.',
  },
  azimuth: {
    term: 'Azimuth',
    plain:
      'The compass bearing to point the antenna, measured clockwise from north (0°=N, 90°=E, 180°=S, 270°=W). Together with elevation it aims the dish at the satellite.',
  },
  maskAngle: {
    term: 'Mask / Minimum Elevation',
    plain:
      'The lowest elevation a station will work a satellite at. Below it, buildings, terrain, and thick atmosphere ruin the link, so contacts below the mask are not counted.',
  },
  maxElevation: {
    term: 'Maximum Elevation',
    plain:
      'The highest point a satellite reaches during a pass. A near-overhead pass (high max elevation) is longer, closer, and gives the strongest link; a low one barely clips the horizon.',
  },
  tca: {
    term: 'TCA — Time of Closest Approach',
    plain:
      'The instant the satellite is nearest the station (peak elevation, minimum range). The link is strongest here, and it is exactly where the Doppler shift passes through zero.',
  },
  skyPlot: {
    term: 'Sky Plot (Polar Plot)',
    plain:
      'A radar-style map of the local sky: the center is straight up, the outer ring is the horizon, and compass bearing runs around the edge. The curve traces the satellite\'s arc across the sky during a pass.',
  },
}
