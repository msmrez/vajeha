// End-to-end walk-through: onboarding → first card with a real (fake-mic) recording → board → Persian → parent mode.
import { chromium, webkit } from 'playwright'

const BASE = process.env.BASE ?? 'http://localhost:4799'
const OUT = process.env.OUT ?? 'shots'
const errors = []

const ENGINE = process.env.BROWSER ?? 'chromium'
const IS_WEBKIT = ENGINE === 'webkit'
// WebKit has no fake microphone, so it checks recording support instead of recording a take.
const browser = IS_WEBKIT
  ? await webkit.launch()
  : await chromium.launch({
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
    })

async function run(name, viewport, isMobile) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: IS_WEBKIT ? false : isMobile,
    hasTouch: isMobile,
    ...(IS_WEBKIT ? {} : { permissions: ['microphone', 'camera'] }),
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name} console: ${m.text()}`))
  const shot = (s) => page.screenshot({ path: `${OUT}/${ENGINE}-${name}-${s}.png` })

  await page.goto(BASE)
  // Persian is the first language; this walk-through runs in English.
  await page.getByRole('button', { name: 'شروع کنیم' }).waitFor()
  await shot('00-welcome-fa')
  await page.getByRole('radio', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Get started' }).waitFor()
  await shot('01-welcome')
  await page.getByRole('button', { name: 'Get started' }).click()
  await page.getByLabel(/child’s name/).fill('Sara')
  await shot('02-things')
  await page.getByRole('button', { name: 'Continue' }).click()
  // Parent corner introduction: practise the 2-second hold.
  await page.getByText('Your way into parent mode').waitFor()
  {
    const b = await page.locator('.corner-demo .parent-corner').boundingBox()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(1000)
    await shot('02b-corner-holding')
    await page.waitForTimeout(1300)
    await page.mouse.up()
    await page.getByText(/Well done/).waitFor()
  }
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click()
  await page.getByText('Enter it once more').waitFor()
  for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click()
  await page.getByText('Create the first card').waitFor()

  // first card: label + hold-to-record English
  await page.locator('input[lang="en"]').fill('Cup')
  await page.locator('input[lang="fa"]').fill('لیوان')
  if (IS_WEBKIT) {
    const support = await page.evaluate(() => ({
      recorder: typeof MediaRecorder !== 'undefined',
      mp4: typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4'),
      audioCtx: typeof (window.AudioContext ?? window.webkitAudioContext) === 'function',
      idb: typeof indexedDB !== 'undefined',
    }))
    console.log(`${name} webkit support`, JSON.stringify(support))
    if (!support.audioCtx || !support.idb) errors.push(`${name}: webkit missing ${JSON.stringify(support)}`)
  } else {
    const rec = page.locator('.lang-panel[data-lang="en"] .btn-record')
    const box = await rec.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(1500)
    await shot('03-recording')
    await page.mouse.up()
    await page.locator('.lang-panel[data-lang="en"] .btn-play').waitFor()
  }
  await shot('04-first-card')
  await page.getByRole('button', { name: 'Save card' }).click()

  await page.locator('.child-grid .card').first().waitFor()
  await shot('05-tip')
  await page.getByRole('button', { name: 'Got it' }).click()
  await shot('06-board-en')
  // tap the recorded card (last one) → it should show the voice rings
  await page.locator('.child-grid .card').last().click()
  await page.waitForTimeout(250)
  const playing = await page.locator('.card[data-playing]').count()
  if (!IS_WEBKIT && playing !== 1) errors.push(`${name}: expected recorded card to play, got ${playing}`)
  await shot('07-playing')

  // parent gate: hold 2s
  await page.evaluate(() => window.scrollTo(0, 0))
  const corner = page.locator('.parent-corner')
  const cb = await corner.boundingBox()
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(2300)
  await page.mouse.up()
  await page.getByText('Parent PIN').waitFor()
  await shot('08-pin')
  for (const d of '1234') await page.getByRole('button', { name: d, exact: true }).click()
  await page.getByText('Tap a card to edit it').waitFor()
  await shot('09-manage')

  // settings → Persian
  await page.getByRole('button', { name: 'Settings' }).click()
  await shot('10-settings-en')
  await page.getByRole('radio', { name: 'فارسی' }).click()
  await page.waitForTimeout(200)
  const dir = await page.evaluate(() => document.documentElement.dir)
  if (dir !== 'rtl') errors.push(`${name}: dir is ${dir}`)
  await shot('11-settings-fa')
  await page.getByRole('button', { name: 'بازگشت' }).first().click()
  await shot('12-manage-fa')
  await page.locator('.manage-tile').last().locator('.card').click()
  await page.getByText('ویرایش کارت').waitFor()
  await shot('13-editor-fa')
  await page.getByRole('button', { name: 'بازگشت' }).first().click()
  await page.getByRole('button', { name: 'بازگشت به تابلو' }).click()
  await page.locator('.child-grid .card').first().waitFor()
  await shot('14-board-fa')

  // order must be identical across languages
  const labelsFa = await page.locator('.child-grid .card').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  if (labelsFa[0] !== 'آب' || labelsFa.length !== 13) errors.push(`${name}: fa board ${labelsFa.join(',')}`)

  // offline: reload with network off and the board must still render
  // Playwright drives service workers only in Chromium; offline is verified there.
  if (IS_WEBKIT) {
    await ctx.close()
    return
  }
  await page.waitForTimeout(800)
  await ctx.setOffline(true)
  await page.reload()
  await page.locator('.child-grid .card').first().waitFor({ timeout: 8000 })
  await shot('15-offline')
  await ctx.close()
}

await run('tablet', { width: 1024, height: 768 }, true)
await run('phone', { width: 390, height: 844 }, true)
await browser.close()
if (errors.length) {
  console.log('ERRORS:\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`E2E OK (${ENGINE})`)
