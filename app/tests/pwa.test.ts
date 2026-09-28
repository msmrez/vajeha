import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

// The plugin's registration is replaced by a spy that hands back the options the app passed in.
const registerSW = vi.fn()
vi.mock('virtual:pwa-register', () => ({ registerSW }))

interface SwOptions {
  onNeedRefresh(): void
  onRegisteredSW(url: string, registration: unknown): void
  onRegisterError(error: unknown): void
}

/** A stand-in for navigator.serviceWorker: events, a controller and one registration. */
function fakeServiceWorker(registration: Record<string, unknown>) {
  const container = Object.assign(new EventTarget(), {
    controller: null as object | null,
    getRegistration: vi.fn(() => Promise.resolve(registration)),
  })
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container })
  return container
}

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' })
  document.dispatchEvent(new Event('visibilitychange'))
}

/** A fresh copy of pwa.ts (it keeps module-level state), registered like main.tsx does. */
async function start() {
  vi.resetModules()
  const pwa = await import('../src/pwa')
  const updateSW = vi.fn(() => Promise.resolve())
  registerSW.mockReturnValue(updateSW)
  pwa.registerServiceWorker()
  const options = registerSW.mock.calls.at(-1)![0] as SwOptions
  return { pwa, options, updateSW }
}

beforeEach(() => {
  registerSW.mockReset()
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
})

afterEach(() => {
  vi.useRealTimers()
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: undefined })
  sessionStorage.clear()
})

describe('service worker and updates', () => {
  test('without service worker support nothing is registered, and the app still runs', async () => {
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: undefined })
    vi.resetModules()
    const pwa = await import('../src/pwa')
    delete (navigator as { serviceWorker?: unknown }).serviceWorker
    pwa.registerServiceWorker()
    expect(registerSW).not.toHaveBeenCalled()
  })

  test('a waiting new version switches over only while the board is showing and the app is in the background', async () => {
    fakeServiceWorker({})
    const { pwa, options, updateSW } = await start()
    options.onNeedRefresh()
    expect(updateSW).not.toHaveBeenCalled() // not marked safe yet (e.g. mid-edit)
    pwa.setUpdateSafe(true)
    expect(updateSW).not.toHaveBeenCalled() // still in the child's hands
    setHidden(true)
    expect(updateSW).toHaveBeenCalledWith(true)
  })

  test('never switches while a parent is editing, even in the background', async () => {
    fakeServiceWorker({})
    const { pwa, options, updateSW } = await start()
    pwa.setUpdateSafe(false)
    options.onNeedRefresh()
    setHidden(true)
    expect(updateSW).not.toHaveBeenCalled()
  })

  test('checks for a new version every hour while the app is open', async () => {
    vi.useFakeTimers()
    fakeServiceWorker({})
    const { options } = await start()
    const update = vi.fn(() => Promise.resolve())
    options.onRegisteredSW('/sw.js', { update })
    vi.advanceTimersByTime(60 * 60 * 1000)
    expect(update).toHaveBeenCalledTimes(1)
  })

  test('a registration error is logged, not thrown', async () => {
    fakeServiceWorker({})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { options } = await start()
    options.onRegisterError(new Error('no'))
    expect(warn).toHaveBeenCalledWith('[vajeha] offline support unavailable', expect.any(Error))
    warn.mockRestore()
  })
})

describe('older app, newer data', () => {
  test('asks the waiting newer version to take over, at most once a minute', async () => {
    const waiting = { postMessage: vi.fn() }
    const registration = { update: vi.fn(() => Promise.resolve()), waiting }
    fakeServiceWorker(registration)
    const { pwa } = await start()
    await pwa.recoverFromNewerData()
    expect(registration.update).toHaveBeenCalled()
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    await pwa.recoverFromNewerData()
    expect(waiting.postMessage).toHaveBeenCalledTimes(1)
  })
})
