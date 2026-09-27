// Rasterizes the Vajeha mark into PWA / Apple icons with headless Chromium.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const targets = [
  { file: 'icon-192.png', size: 192, pad: 0, bg: 'transparent' },
  { file: 'icon-512.png', size: 512, pad: 0, bg: 'transparent' },
  { file: 'apple-touch-icon.png', size: 180, pad: 0, bg: '#17726f', full: true },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.12, bg: '#17726f', full: true },
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const t of targets) {
  // "full" icons fill the whole square with the tile colour (no rounded corners / transparency).
  const inner = t.full ? svg.replace('rx="26"', 'rx="0"').replace('x="4" y="4" width="88" height="88"', 'x="-10" y="-10" width="116" height="116"') : svg
  const pad = Math.round(t.size * t.pad)
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(`<html><body style="margin:0;background:${t.bg}"><div style="width:${t.size}px;height:${t.size}px;padding:${pad}px;box-sizing:border-box">${inner.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`)
  await page.screenshot({ path: `public/${t.file}`, omitBackground: t.bg === 'transparent' })
}
await browser.close()
