/** courses.ts — catalog metadata for the Learn hub. */

export interface Course {
  slug: string
  to: string
  index: string
  title: string
  blurb: string
  level: 'Core' | 'Advanced'
  minutes: number
  tags: string[]
  interactive: boolean
  accent: string // tailwind text color class
}

export const COURSES: Course[] = [
  {
    slug: 'signal-journey',
    to: '/journey',
    index: '00',
    title: "The Signal's Journey",
    blurb:
      'A guided 3D flythrough of a complete satellite link — from teleport uplink through free-space loss, the transponder, and down to a closed link. Start here.',
    level: 'Core',
    minutes: 8,
    tags: ['3D', 'RF chain', 'GEO'],
    interactive: true,
    accent: 'text-cyan-glow',
  },
  {
    slug: 'orbits',
    to: '/learn/orbits',
    index: '01',
    title: 'Orbital Mechanics',
    blurb:
      'Why GEO sits at 35,786 km, how altitude trades against latency and coverage, and the constellation/handover problem LEO networks must solve. Includes a live orbit explorer.',
    level: 'Core',
    minutes: 12,
    tags: ['Kepler', 'LEO/MEO/GEO', 'Interactive'],
    interactive: true,
    accent: 'text-cyan-glow',
  },
  {
    slug: 'link-budget',
    to: '/learn/link-budget',
    index: '02',
    title: 'The Link Budget',
    blurb:
      'The accountant\'s view of every satellite link. Build one yourself: EIRP, path loss, G/T, C/N0, and the margin that decides whether the link closes. Fully interactive calculator.',
    level: 'Advanced',
    minutes: 15,
    tags: ['Decibels', 'C/N0', 'Calculator'],
    interactive: true,
    accent: 'text-amber-alert',
  },
  {
    slug: 'spectrum',
    to: '/learn/spectrum',
    index: '03',
    title: 'Spectrum & Bands',
    blurb:
      'L through Ka and into 5G mmWave — the universal tradeoff between bandwidth and rain fade, and why the same physics governs satellite and terrestrial wireless. Interactive band explorer.',
    level: 'Advanced',
    minutes: 10,
    tags: ['EM spectrum', '5G', 'Rain fade'],
    interactive: true,
    accent: 'text-amber-alert',
  },
  {
    slug: 'passes',
    to: '/learn/passes',
    index: '04',
    title: 'Pass Prediction',
    blurb:
      'When can a ground station actually talk to a satellite? Pick a real station and spacecraft and get the live contact schedule — AOS/LOS, sky track, Doppler, and how the link margin swings with geometry. The core question of every ground system.',
    level: 'Advanced',
    minutes: 10,
    tags: ['AOS/LOS', 'Look angles', 'Doppler'],
    interactive: true,
    accent: 'text-amber-alert',
  },
  {
    slug: 'track',
    to: '/track',
    index: '05',
    title: 'Live Orbit Tracker',
    blurb:
      'Real spacecraft, propagated right now in your browser from NORAD two-line elements using the SGP4 model — the same orbit propagation flown in production ground systems.',
    level: 'Advanced',
    minutes: 6,
    tags: ['TLE', 'SGP4', 'Live data'],
    interactive: true,
    accent: 'text-cyan-glow',
  },
]
