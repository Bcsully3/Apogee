# Apogee — SATCOM Flight School

[![CI](https://github.com/Bcsully3/Apogee/actions/workflows/ci.yml/badge.svg)](https://github.com/Bcsully3/Apogee/actions/workflows/ci.yml)
&nbsp;**[▶ Live demo](https://apogee-learner.web.app)**

An interactive, visually-driven learning experience for **satellite communications,
orbital mechanics, the RF link budget, spectrum, ground-station passes, and live orbit
tracking**. It teaches genuinely complex material — the same engineering done at
defense/aerospace ground-system shops — through real-time 3D and hands-on widgets rather
than slides. Every number on screen is computed from first principles, not faked.

![Apogee](docs/home.png)

## What's inside

| Module | Route | What it teaches | Interactive element |
|---|---|---|---|
| **The Signal's Journey** | `/journey` | The full end-to-end RF chain of a GEO link: uplink/EIRP → free-space path loss → rain fade → transponder/frequency translation → downlink footprint → demod & link margin | A camera that flies between 6 steps around a textured Earth, satellite, and animated signal beams, with live telemetry per step |
| **Orbital Mechanics** | `/learn/orbits` | Why GEO sits at 35,786 km; LEO/MEO/GEO tradeoffs; velocity, period, coverage, latency, Doppler | Altitude slider that recomputes a two-body orbit model live |
| **The Link Budget** | `/learn/link-budget` | EIRP, FSPL, G/T, C/N₀, Eb/N₀, Shannon capacity, and the margin that decides if a link closes | Full calculator with three realistic presets (incl. a Ka-band link that fails under rain) and a budget waterfall |
| **Spectrum & Bands** | `/learn/spectrum` | L → V bands, the bandwidth-vs-rain-fade tradeoff, and the link to 5G mmWave | Frequency/rain sliders driving an ITU-style rain-attenuation curve |
| **Ground-Station Passes** | `/learn/passes` | AOS/LOS prediction, elevation mask, azimuth/elevation sky track, slant range, and pass Doppler for a real station network | Per-station pass schedule with a polar sky plot, elevation & Doppler curves, and a link-margin check at minimum elevation |
| **Live Orbit Tracker** | `/track` | Real spacecraft propagated *right now* in the browser | SGP4 propagation (satellite.js) of live CelesTrak TLEs on a 3D globe, with time acceleration |

|  |  |
|:--:|:--:|
| ![The Signal's Journey](docs/journey.png) | ![Ground-station passes](docs/passes.png) |
| *The Signal's Journey — camera-driven RF chain* | *Ground-station pass predictor with sky plot* |

## Architecture

- **React 18 · TypeScript · Vite.** Strict TS across the app; routes are lazy-loaded and
  code-split so the non-3D pages never download Three.js.
- **3D:** Three.js with `@react-three/fiber` + `drei` + `postprocessing`. Versions are
  intentionally pinned to a known-good combination (React 18 / R3F v8 / drei v9) to avoid
  the well-known R3F major-version compatibility breakage.
- **Bundle discipline:** `three` (~684 kB), `r3f`, and `satellite.js` are split into their
  own cacheable chunks via `manualChunks`, so a visitor who only opens the link-budget
  calculator pulls ~40 kB of app code, not the renderer.
- **Custom Earth:** a day/night terminator shader blends a daylight map with a city-lights
  night map by sun angle, plus a rotating cloud shell and a Fresnel atmosphere.

```
src/
├── lib/          # the math — pure, framework-free, unit-tested
│   ├── rf.ts        # link budget: FSPL, antenna gain, EIRP, G/T, C/N₀, Eb/N₀, Shannon
│   ├── orbital.ts   # Kepler/orbits: velocity, period, slant range, coverage, Doppler
│   ├── passes.ts    # look angles, AOS/LOS pass prediction, sky track, pass Doppler
│   └── tle.ts       # CelesTrak GP fetch + SGP4 propagation (with embedded fallback)
├── data/         # link-budget presets, ground stations, courses, glossary
├── three/        # Earth, globe, scene config, R3F components
├── pages/        # one component per route
└── components/   # shared UI
```

## The engineering, honestly

All on-screen telemetry derives from real formulas, with the standard references:

- **Orbits** (`orbital.ts`) — circular two-body model: `v = √(μ/r)`, `T = 2π√(r³/μ)`
  (vis-viva / Kepler's third law), slant range from the law of cosines, geocentric coverage
  half-angle `acos(Rₑ/Rₛ)`, and the `(v/c)·f` Doppler bound.
- **Link budget** (`rf.ts`) — free-space path loss, parabolic antenna gain
  `G = η(πD/λ)²`, EIRP, figure of merit `G/T`, carrier-to-noise-density
  `C/N₀ = EIRP − FSPL − ΣLosses + G/T − k` with Boltzmann `k = −228.6 dBW/K/Hz`,
  then Eb/N₀, C/N, and Shannon capacity.
- **Passes** (`passes.ts`) — topocentric look angles via ECI→ECEF→ENU, AOS/LOS found by
  coarse grid + bisection refinement against an elevation mask, time of closest approach,
  and pass Doppler from numerical line-of-sight range rate, `Δf = −(ṙ/c)·f`.
- **Propagation** (`tle.ts`) — SGP4/SDP4 via [`satellite.js`](https://github.com/shashwatak/satellite-js),
  an implementation of the Vallado algorithms — the same orbit model flown in production
  ground systems — fed by live [CelesTrak](https://celestrak.org) GP data.

**References:** Vallado, *Fundamentals of Astrodynamics and Applications*; ITU-R P.618 / P.838
(rain attenuation); standard link-budget and SGP4 literature.

### Known limitations (read this in an interview)

Being explicit about a model's edges is the difference between a demo and engineering:

- **Coordinate frames.** SGP4 outputs **TEME-of-date** (True Equator, Mean Equinox); the
  ECI→ECEF conversion uses GMST only — no precession, nutation, or polar-motion corrections.
  That's accurate to roughly a kilometer, which is right for visualization and pass planning,
  but it is *not* precision/operational-grade ephemeris.
- **TLE staleness.** TLE accuracy degrades with epoch age (~1–3 km/day). The tracker does not
  yet down-weight or warn on old elements — a natural next feature.
- **Rain fade** (`approxRainFade`) is a deliberately pedagogical, ITU-R P.838-*style*
  approximation tuned for a readable demo, **not** the full frequency- and
  polarization-dependent `k, α` coefficient tables. It is correct in shape and magnitude
  (~7 dB at 20 GHz / 25 mm·h⁻¹; C-band shrugs off rain; Ka gets hammered), not to the dB.
- **Two-body orbits.** The Orbits page uses an idealized circular model (no J2, no drag); the
  live tracker uses full SGP4.

### Validation

Math is guarded two ways:

1. **Reference-value tests** — e.g. the GEO period resolves to one sidereal day (86,164 s),
   GEO FSPL to ~205.1 dB, and Kepler's relation `v·T = 2πr` closes at every altitude.
2. **Internal-consistency tests** — e.g. `C/N₀` reconstructs exactly from its terms; pass
   Doppler crosses zero at closest approach and stays under the `(v/c)·f` bound; min slant
   range coincides with peak elevation.

The honest next step toward operational credibility is **external validation** — comparing
predicted AOS/LOS/max-elevation against an independent authority (GMAT/STK or observed
truth) and committing the residuals. That is tracked as future work.

## Testing & verification

```bash
npm test           # 78 Vitest unit tests (rf / orbital / passes / scene math)
npm run typecheck  # strict tsc -b, no emit into the tree
npm run verify     # Playwright: load every route in headless software-WebGL, fail on
                   # any console/runtime error (benign CelesTrak rate-limiting filtered)
```

`verify.mjs` is the way to catch shader/runtime errors a type-check and unit tests can't
see — it renders every route in headless Chromium with SwiftShader and screenshots to
`shots/`.

## CI/CD

`.github/workflows/ci.yml` runs on every push to `main` and every pull request:

```
quality   ─▶  build            ─▶  deploy-live      (push to main)
typecheck     vite build           Firebase live channel
unit tests    Playwright smoke
              upload artifacts ─▶  deploy-preview   (pull requests)
                                   ephemeral Firebase preview + PR comment
```

Pull requests get their own throwaway preview URL; merges to `main` ship to production.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build to dist/
npm run preview    # serve the production build
```

## Deployment

Hosted on **Firebase Hosting** (global CDN, atomic deploys, per-PR preview channels) at
project `apogee-satcom` → **https://apogee-learner.web.app**. Every merge to `main`
auto-deploys via CI using a dedicated, least-privilege service account stored in the
`FIREBASE_SERVICE_ACCOUNT` repository secret. Manual deploy:

```bash
npm run deploy           # typecheck -> tests -> build -> route smoke test -> live
npm run deploy:preview   # same gates, but to an ephemeral preview channel
```

`scripts/deploy.sh` runs the same gates as CI, so a manual deploy can't ship
something the pipeline would reject. It reads the project from `.firebaserc` and
the hosting site from `firebase.json`, so retargeting needs no edit to the script.
Pass `--skip-checks` to build and ship without the gates.

The deploy jobs gracefully **skip** (rather than fail) if that secret is absent — so a fork
still gets the full `quality` / `build` / smoke-test pipeline without deploy access.

> The hosting target is swappable — the CI build produces a plain static `dist/`, so Vercel,
> Netlify, Cloudflare Pages, or S3+CloudFront would each take a one-line change to the deploy
> step.

## Tech stack

React 18 · TypeScript · Vite · Three.js + @react-three/fiber + drei + postprocessing ·
satellite.js · Tailwind CSS · Framer Motion · Vitest · Playwright · Firebase Hosting.
