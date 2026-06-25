import { chromium } from 'playwright'
import { mkdirSync } from 'fs'

mkdirSync('shots', { recursive: true })

const routes = [
  ['home', '/'],
  ['journey', '/journey'],
  ['learn', '/learn'],
  ['linkbudget', '/learn/link-budget'],
  ['spectrum', '/learn/spectrum'],
  ['orbits', '/learn/orbits'],
  ['passes', '/learn/passes'],
  ['track', '/track'],
]

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

let totalErrors = 0
for (const [name, path] of routes) {
  const errors = []
  const onErr = (e) => errors.push('PAGEERROR: ' + e.message)
  const onConsole = (m) => {
    if (m.type() === 'error') errors.push('CONSOLE: ' + m.text())
  }
  page.on('pageerror', onErr)
  page.on('console', onConsole)

  await page.goto((process.env.BASE || 'http://localhost:5173') + path, { waitUntil: 'networkidle', timeout: 30000 }).catch((e) => errors.push('NAV: ' + e.message))
  // allow 3D / async data to settle
  await page.waitForTimeout(3500)
  await page.screenshot({ path: `shots/${name}.png` })

  page.off('pageerror', onErr)
  page.off('console', onConsole)

  // Filter benign noise we expect and handle gracefully:
  //  - favicon / aborted requests on teardown
  //  - the live CelesTrak GP fetch, which is IP-rate-limited (403) from CI and
  //    cloud egress IPs. The tracker is designed to fall back to embedded TLEs,
  //    so a failed celestrak load is the *handled* path, not a regression.
  const BENIGN = /favicon|net::ERR_|Failed to load resource|celestrak|403/i
  const real = errors.filter((e) => !BENIGN.test(e))
  totalErrors += real.length
  console.log(`\n[${name}] ${path}  ->  ${real.length ? real.length + ' ERROR(S)' : 'clean'}`)
  real.slice(0, 6).forEach((e) => console.log('   ' + e.slice(0, 200)))
}

console.log(`\n==== TOTAL ERRORS: ${totalErrors} ====`)
await browser.close()
// Non-zero exit fails the CI job; benign network/fallback noise is filtered above.
process.exit(totalErrors > 0 ? 1 : 0)
