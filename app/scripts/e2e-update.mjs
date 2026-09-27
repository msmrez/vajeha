// Real-browser check of how a new version reaches a device (src/update.ts):
// build v1 → family uses it → v2 is published → it downloads but never reloads the page while in
// use or in parent mode → it takes over once the app is hidden on the child's board, cards intact.
//
//   npm run e2e:update            (CHROMIUM=/path/to/chrome to use a specific browser)
import { execSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright'

const root = mkdtempSync(join(tmpdir(), 'vajeha-update-'))
const build = (version) => {
  execSync('npx vite build', { stdio: 'ignore', env: { ...process.env, VAJEHA_VERSION: version } })
  // Same order as scripts/deploy.sh: hashed files first, entry points last.
  cpSync('dist', root, { recursive: true, filter: (src) => !/(index\.html|sw\.js)$/.test(src) })
  cpSync('dist/index.html', join(root, 'index.html'))
  cpSync('dist/sw.js', join(root, 'sw.js'))
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
const server = createServer((req, res) => {
  let file = join(root, normalize(decodeURIComponent(req.url.split('?')[0])))
  try {
    if (!statSync(file).isFile()) throw new Error()
  } catch {
    file = join(root, 'index.html')
  }
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', /assets\//.test(file) ? 'max-age=31536000, immutable' : 'no-cache')
  res.end(readFileSync(file))
}).listen(0)
const BASE = `http://localhost:${server.address().port}`

const failures = []
const check = (ok, what) => {
  console.log(`${ok ? '✓' : '✗'} ${what}`)
  if (!ok) failures.push(what)
}

build('e2e-1')
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const page = await (await browser.newContext({ viewport: { width: 820, height: 1180 } })).newPage()
page.on('pageerror', (e) => failures.push(`page error: ${e.message}`))

// Let the test flip "hidden" the way closing or switching away from the app does.
await page.addInitScript(() => {
  let hidden = false
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  window.__setHidden = (h) => {
    hidden = h
    document.dispatchEvent(new Event('visibilitychange'))
  }
})
const setHidden = (h) => page.evaluate((v) => window.__setHidden(v), h)
const pin = async () => {
  for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click()
}
const openParent = async () => {
  const b = await page.locator('.parent-corner').boundingBox()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(2300)
  await page.mouse.up()
  await pin()
  await page.getByText(/Tap a card to edit/).waitFor()
}
const versionShown = async () => {
  await openParent()
  await page.getByRole('button', { name: 'Settings' }).click()
  const text = await page.locator('.app-version').textContent()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: 'Back to board' }).click()
  return text
}

await page.goto(BASE)
await page.getByRole('radio', { name: 'English' }).click()
await page.getByRole('button', { name: 'Get started' }).click()
await page.getByRole('button', { name: 'Continue' }).click()
await page.getByText('Your way into parent mode').waitFor()
await page.getByRole('button', { name: 'Continue' }).click()
await pin()
await pin()
await page.getByRole('button', { name: 'Skip for now' }).click()
await page.getByRole('button', { name: 'Got it' }).click()
await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
check((await versionShown()).includes('e2e-1'), 'family is on version 1')

// Publish version 2 while the app is open on the board.
build('e2e-2')
await page.evaluate(() => (window.__samePage = true))
await setHidden(true)
await setHidden(false) // coming back into view looks for updates
await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, null, { timeout: 15000 })
check(true, 'version 2 downloaded in the background')
await page.waitForTimeout(1500)
check(await page.evaluate(() => window.__samePage === true), 'no reload while the child is using the board')

// Parent mode: a photo picker hides the page mid-edit. Nothing may happen.
await openParent()
await page.locator('.manage-tile .card').first().click()
await page.getByRole('heading', { name: 'Edit card' }).waitFor()
await setHidden(true)
await page.waitForTimeout(2000)
await setHidden(false)
check(await page.evaluate(() => window.__samePage === true), 'no reload in parent mode, even when hidden')
check(await page.getByRole('heading', { name: 'Edit card' }).isVisible(), 'the card editor is still open')
await page.getByRole('button', { name: 'Back', exact: true }).click()
await page.getByRole('button', { name: 'Back to board' }).click()

// Closing the app on the board: version 2 takes over while hidden.
const reloaded = page.waitForEvent('load', { timeout: 15000 })
await setHidden(true)
await reloaded
check(await page.evaluate(() => window.__samePage === undefined), 'switched to version 2 while the app was hidden')
await page.locator('.child-grid .card').first().waitFor()
check((await page.locator('.child-grid .card').count()) === 12, 'all 12 cards are still there')
check((await versionShown()).includes('e2e-2'), 'family is on version 2')

await browser.close()
server.close()
rmSync(root, { recursive: true, force: true })
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
console.log('\nUpdate flow OK')
