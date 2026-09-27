import { describe, expect, test, vi } from 'vitest'
import { MIN_CHECK_GAP_MS, createUpdater } from '../src/update'

function setup() {
  const page = { hidden: false, online: true, time: 0 }
  const reload = vi.fn()
  const updater = createUpdater({
    now: () => page.time,
    isHidden: () => page.hidden,
    isOnline: () => page.online,
    reload,
  })
  const activate = vi.fn(async () => {})
  const check = vi.fn(async () => {})
  updater.registered(check)
  const hide = () => {
    page.hidden = true
    updater.visibilityChanged()
  }
  const show = () => {
    page.hidden = false
    updater.visibilityChanged()
  }
  return { page, reload, updater, activate, check, hide, show }
}

describe('updates never interrupt anyone', () => {
  test('a new version waits while the app is in use, and takes over once the app is closed', () => {
    const { updater, activate, reload, hide } = setup()
    updater.setSafe(true)
    updater.updateReady(activate)
    expect(activate).not.toHaveBeenCalled()
    hide()
    expect(activate).toHaveBeenCalledOnce()
    updater.needReload()
    expect(reload).toHaveBeenCalledOnce()
  })

  test('never in parent mode: a photo picker or the camera hides the page while a card is being edited', () => {
    const { updater, activate, hide, show } = setup()
    updater.setSafe(false)
    updater.updateReady(activate)
    hide()
    expect(activate).not.toHaveBeenCalled()
    show()
    updater.setSafe(true) // back on the child's board, still visible
    expect(activate).not.toHaveBeenCalled()
    hide()
    expect(activate).toHaveBeenCalledOnce()
  })

  test('a download finishing while the app is already closed on the board switches right away', () => {
    const { updater, activate, hide } = setup()
    updater.setSafe(true)
    hide()
    updater.updateReady(activate)
    expect(activate).toHaveBeenCalledOnce()
  })

  test('another tab switched versions: this one reloads only when it too is idle', () => {
    const { updater, reload, hide, show } = setup()
    updater.setSafe(false)
    updater.needReload()
    hide()
    expect(reload).not.toHaveBeenCalled()
    show()
    updater.setSafe(true)
    expect(reload).not.toHaveBeenCalled()
    hide()
    expect(reload).toHaveBeenCalledOnce()
  })

  test('a failed switch can be tried again next time', async () => {
    const { updater, hide, show } = setup()
    const activate = vi.fn().mockRejectedValueOnce(new Error('nope')).mockResolvedValue(undefined)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    updater.setSafe(true)
    updater.updateReady(activate)
    hide()
    await Promise.resolve()
    await Promise.resolve()
    show()
    hide()
    expect(activate).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })
})

describe('looking for new versions', () => {
  test('on coming back into view, at most every few minutes, and never offline', () => {
    const { page, check, hide, show } = setup()
    show()
    expect(check).toHaveBeenCalledTimes(1)
    hide()
    show()
    expect(check).toHaveBeenCalledTimes(1)
    page.time += MIN_CHECK_GAP_MS
    page.online = false
    hide()
    show()
    expect(check).toHaveBeenCalledTimes(1)
    page.online = true
    hide()
    show()
    expect(check).toHaveBeenCalledTimes(2)
  })

  test('the hourly tick checks while open, but not while hidden; a failed check is harmless', async () => {
    const { page, updater, check } = setup()
    check.mockRejectedValueOnce(new Error('offline'))
    updater.tick()
    expect(check).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    page.hidden = true
    updater.tick()
    expect(check).toHaveBeenCalledTimes(1)
  })
})
