import { registerSW } from 'virtual:pwa-register'
import { CHECK_EVERY_MS, createUpdater } from './update'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Listener = () => void

let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<Listener>()
const notify = () => listeners.forEach((l) => l())

const updater = createUpdater({
  now: () => Date.now(),
  isHidden: () => document.visibilityState === 'hidden',
  isOnline: () => navigator.onLine !== false,
  reload: () => window.location.reload(),
})

/** The app reports whether switching to a new version right now would interrupt anyone. */
export const setUpdateSafe = (safe: boolean) => updater.setSafe(safe)

/** Precache the whole app so the board opens and speaks with no network at all. */
export function registerServiceWorker(): void {
  // Android/desktop Chrome offer a native install prompt; keep it for the parent's "Add" button.
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })
  if (!('serviceWorker' in navigator)) return
  // New versions wait for a quiet moment instead of reloading the page mid-use (see update.ts).
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh: () => updater.updateReady(() => updateSW(true)),
    // Reloading is decided below, not by the plugin (it misses updates in a family's first session).
    onNeedReload: () => {},
    onRegisteredSW(_url, registration) {
      if (registration) updater.registered(() => registration.update())
    },
    onRegisterError(error: unknown) {
      console.warn('[vajeha] offline support unavailable', error)
    },
  })
  // The first service worker taking charge of the page is not an update; every later change is.
  let hadController = navigator.serviceWorker.controller !== null
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) updater.needReload()
    hadController = true
  })
  document.addEventListener('visibilitychange', () => updater.visibilityChanged())
  window.setInterval(() => updater.tick(), CHECK_EVERY_MS)
}

export function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true
}

/** iPhone, iPod, or iPad (iPadOS reports itself as a Mac with touch). */
export function isIos(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

export const canPromptInstall = () => deferredPrompt !== null

export function subscribeInstall(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  deferredPrompt = null
  notify()
  await event.prompt()
  return (await event.userChoice).outcome === 'accepted'
}

const RECOVER_KEY = 'vajeha.recoveredAt'

/**
 * This copy of the app is older than the data on the device (a newer version already upgraded
 * storage). Fetch and switch to the newer version instead of showing an empty app. Tries once per
 * minute at most, so it can never loop.
 */
export async function recoverFromNewerData(): Promise<void> {
  try {
    const last = Number(sessionStorage.getItem(RECOVER_KEY) ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem(RECOVER_KEY, String(Date.now()))
  } catch {
    return
  }
  const registration = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  await registration?.update().catch(() => {})
  const waiting = registration?.waiting ?? registration?.installing
  if (waiting) {
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  } else {
    window.location.reload()
  }
}
