import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { InstallPrompt } from '../src/components/InstallPrompt'
import { I18nProvider } from '../src/i18n/I18nProvider'
import { isIos, isStandalone, promptInstall, registerServiceWorker } from '../src/pwa'

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }))

const setUA = (ua: string, touch = 0) => {
  Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua })
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: touch })
}
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/128.0 Mobile Safari/537.36'

afterEach(cleanup)

const renderPrompt = (lang: 'en' | 'fa' = 'en') =>
  render(
    <I18nProvider lang={lang}>
      <InstallPrompt />
    </I18nProvider>,
  )

describe('install prompt', () => {
  test('iPadOS (reports as Mac with touch) is detected as iOS and gets Share-button steps', () => {
    setUA(IPAD, 5)
    expect(isIos()).toBe(true)
    expect(isStandalone()).toBe(false)
    renderPrompt()
    expect(screen.getByText(/Add Vajeha to the Home Screen/)).toBeTruthy()
    expect(screen.getByText(/tap the Share button/)).toBeTruthy()
  })

  test('shows in Persian too', () => {
    setUA(IPAD, 5)
    renderPrompt('fa')
    expect(screen.getByText('واژه‌ها را به صفحهٔ اصلی اضافه کنید')).toBeTruthy()
  })

  test('Not now hides it and remembers for a week', () => {
    setUA(IPAD, 5)
    renderPrompt()
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.queryByText(/Add Vajeha to the Home Screen/)).toBeNull()
    cleanup()
    renderPrompt()
    expect(screen.queryByText(/Add Vajeha to the Home Screen/)).toBeNull()
  })

  test('Android without a native prompt shows nothing; with one, the button triggers it', async () => {
    setUA(ANDROID, 5)
    renderPrompt()
    expect(screen.queryByText(/Add Vajeha to the Home Screen/)).toBeNull()
    cleanup()

    registerServiceWorker()
    const prompt = vi.fn(() => Promise.resolve())
    const event = Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) })
    window.dispatchEvent(event)
    renderPrompt()
    fireEvent.click(screen.getByRole('button', { name: /Add to Home Screen/ }))
    expect(prompt).toHaveBeenCalled()
    expect(await promptInstall()).toBe(false) // one-shot: already used
  })

  test('hidden when already installed', () => {
    setUA(IPAD, 5)
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
    renderPrompt()
    expect(screen.queryByText(/Add Vajeha to the Home Screen/)).toBeNull()
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: undefined })
  })
})
