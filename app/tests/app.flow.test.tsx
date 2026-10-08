import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import * as repo from '../src/data/repo'
import { DOUBLE_TAP_MS } from '../src/audio/tapGuard'
import { PRESS_HOLD_MS } from '../src/audio/pendingPress'
import { SCROLL_QUIET_MS } from '../src/lib/scrollGuard'
import type { Settings } from '../src/data/types'
import { freshDb, holdCorner, openParent, renderApp, seedFamily, typePin } from './helpers'

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

describe('onboarding', () => {
  test('Persian first: welcome → starter board → parent corner → PIN twice → voices (later) → board', async () => {
    await freshDb()
    await renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'شروع کنیم' }))
    expect(document.documentElement.dir).toBe('rtl')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'سارا' } })
    fireEvent.click(screen.getByRole('button', { name: 'ادامه' }))
    await screen.findByText('راه ورود شما به بخش والدین')
    fireEvent.click(screen.getByRole('button', { name: 'ادامه' }))
    // PIN dots fill from the left even in Persian.
    expect(document.querySelector('.pin-dots')?.getAttribute('dir')).toBe('ltr')
    await typePin('۱۲۳۴')
    await screen.findByText('یک بار دیگر وارد کنید')
    await typePin('۱۲۳۴')
    await screen.findByText('حالا به هر کلمه صدای خودتان را بدهید')
    const step = () => (document.querySelector('.onb-step')?.textContent ?? '').replace(/[⁨⁩]/g, '')
    expect(step()).toBe('کلمهٔ ۱ از ۱۲')
    fireEvent.click(screen.getByRole('button', { name: 'از این کلمه بگذر' }))
    await waitFor(() => expect(step()).toBe('کلمهٔ ۲ از ۱۲'))
    fireEvent.click(screen.getByRole('button', { name: 'بقیه را بعداً ضبط می‌کنم' }))
    await screen.findByText('تابلو آماده است')
    screen.getByText(/خودتان هم کارت‌ها را بزنید/)
    fireEvent.click(screen.getByRole('button', { name: 'رفتن به تابلو' }))
    await screen.findByText(/دایرهٔ کوچک گوشهٔ صفحه/)
    expect(document.querySelectorAll('.child-grid .card')).toHaveLength(12)
    const settings = await repo.loadSettings()
    expect(settings.onboarded).toBe(true)
    expect(settings.language).toBe('fa')
    expect(settings.childName).toBe('سارا')
  })

  test('starting with an empty board goes to the first card instead of the voices step', async () => {
    await freshDb()
    await renderApp()
    fireEvent.click(await screen.findByRole('radio', { name: 'English' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Get started' }))
    fireEvent.click(screen.getByRole('radio', { name: /Start with an empty board/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await typePin()
    await screen.findByText('Enter it once more')
    await typePin()
    await screen.findByText('Create the first card')
    expect(screen.queryByText('Now give each word your voice')).toBeNull()
  })

  test('each setup step has a Back button that keeps what was already entered', async () => {
    await freshDb()
    await renderApp()
    fireEvent.click(await screen.findByRole('radio', { name: 'English' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Get started' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Sara' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('For parents')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Choose a parent PIN')
    await typePin()
    await screen.findByText('Enter it once more')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByText('Choose a parent PIN')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByText('For parents')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('textbox')).toHaveProperty('value', 'Sara')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByRole('button', { name: 'Get started' })
  })

  test('the parent practises the 2-second hold before choosing a PIN', async () => {
    await freshDb()
    await renderApp()
    fireEvent.click(await screen.findByRole('radio', { name: 'English' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Get started' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Your way into parent mode')
    screen.getByText(/hold the circle until the ring is full/)
    await holdCorner()
    await screen.findByText(/Well done/)
    expect(document.querySelector('.pin')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByText('Choose a parent PIN')
  })

  test('mismatched PIN confirmation asks again', async () => {
    await freshDb()
    await renderApp()
    fireEvent.click(await screen.findByRole('radio', { name: 'English' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Get started' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await typePin('1111')
    await screen.findByText('Enter it once more')
    await typePin('2222')
    await screen.findByText(/two PINs are different/)
  })

  test('Persian is the first language; English is one tap away on the welcome screen', async () => {
    await freshDb()
    await renderApp()
    await screen.findByRole('button', { name: 'شروع کنیم' })
    await waitFor(() => expect(document.documentElement.lang).toBe('fa'))
    const [first, second] = screen.getAllByRole('radio')
    expect(first.textContent).toBe('فارسی')
    expect(second.textContent).toBe('English')
    fireEvent.click(second)
    await screen.findByRole('button', { name: 'Get started' })
    expect(document.documentElement.dir).toBe('ltr')
  })
})

describe('child board', () => {
  test('lays cards out in the column count the parent chose, whatever the screen', async () => {
    await seedFamily({ settings: { columns: 5 } })
    await renderApp()
    await screen.findAllByRole('button', { name: 'Water' })
    const screenEl = document.querySelector<HTMLElement>('.child-screen')!
    expect(screenEl.style.getPropertyValue('--cols')).toBe('5')
  })

  test('the child’s words are never machine-translated by the browser', async () => {
    await seedFamily()
    await renderApp()
    await screen.findAllByRole('button', { name: 'Water' })
    expect(document.querySelector('.child-screen')?.getAttribute('translate')).toBe('no')
    expect(document.querySelector('.card-label')?.getAttribute('translate')).toBe('no')
  })

  test('keeps the same card order in English and Persian', async () => {
    await seedFamily()
    const { unmount } = await renderApp()
    const en = await screen.findAllByRole('button', { name: /^(Water|Food|Bathroom|Mom)$/ })
    expect(en.map((b) => b.getAttribute('aria-label'))).toEqual(['Water', 'Food', 'Bathroom', 'Mom'])
    unmount()
    const s = await repo.loadSettings()
    await repo.saveSettings({ ...s, language: 'fa' })
    await renderApp()
    const cards = await waitFor(() => {
      const els = [...document.querySelectorAll('.child-grid .card')]
      expect(els.length).toBe(12)
      return els
    })
    expect(cards.slice(0, 4).map((c) => c.getAttribute('aria-label'))).toEqual(['آب', 'غذا', 'دستشویی', 'مامان'])
  })

  test('shows the other language’s word, dimmed, when a card has no label in this language', async () => {
    await seedFamily({
      settings: { language: 'fa' },
      cards: (boardId) => [
        {
          id: 'c1', boardId, order: 0, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'TV', audioId: null, audioDuration: null }, fa: { label: '', audioId: null, audioDuration: null } },
        },
      ],
    })
    await renderApp()
    const card = await screen.findByRole('button', { name: 'TV' })
    const label = card.querySelector('.card-label')!
    expect(label.getAttribute('lang')).toBe('en')
    expect(label.hasAttribute('data-fallback')).toBe(true)
  })

  test('a hidden card keeps its place as an empty slot, so the cards after it never move', async () => {
    await seedFamily({
      cards: (boardId) => [
        { id: 'a', boardId, order: 0, imageId: null, placeholder: null, active: false, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Secret', audioId: null, audioDuration: null }, fa: { label: 'پنهان', audioId: null, audioDuration: null } } },
        { id: 'b', boardId, order: 1, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Yes', audioId: null, audioDuration: null }, fa: { label: 'بله', audioId: null, audioDuration: null } } },
      ],
    })
    await renderApp()
    const yes = await screen.findByRole('button', { name: 'Yes' })
    const cells = [...document.querySelectorAll('.child-grid > *')]
    expect(cells).toHaveLength(2)
    expect(cells[0].classList.contains('card-slot')).toBe(true)
    expect(cells[0].getAttribute('aria-hidden')).toBe('true')
    expect(cells[1]).toBe(yes)
  })

  test('a card without a word still has a name for screen readers', async () => {
    await seedFamily({
      cards: (boardId) => [
        { id: 'p', boardId, order: 0, imageId: null, placeholder: { emoji: '🧸', tone: 'sky' }, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: '', audioId: null, audioDuration: null }, fa: { label: '', audioId: null, audioDuration: null } } },
      ],
    })
    await renderApp()
    expect(await screen.findByRole('button', { name: /^Card ⁨?1⁩?$/ })).toBeTruthy()
  })

  test('hidden cards are not shown to the child', async () => {
    await seedFamily({
      cards: (boardId) => [
        { id: 'a', boardId, order: 0, imageId: null, placeholder: null, active: false, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Secret', audioId: null, audioDuration: null }, fa: { label: 'پنهان', audioId: null, audioDuration: null } } },
        { id: 'b', boardId, order: 1, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Yes', audioId: null, audioDuration: null }, fa: { label: 'بله', audioId: null, audioDuration: null } } },
      ],
    })
    await renderApp()
    await screen.findByRole('button', { name: 'Yes' })
    expect(screen.queryByRole('button', { name: 'Secret' })).toBeNull()
  })

  const seedTwoVoiceCards = async (settings: Partial<Settings> = {}) => {
    await seedFamily({
      settings,
      cards: (boardId) => [
        { id: 'w', boardId, order: 0, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Water', audioId: 'audio-a', audioDuration: 1 }, fa: { label: 'آب', audioId: null, audioDuration: null } } },
        { id: 'm', boardId, order: 1, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { label: 'Mom', audioId: 'audio-b', audioDuration: 1 }, fa: { label: 'مامان', audioId: null, audioDuration: null } } },
      ],
    })
    await repo.putMedia('audio', new Blob(['a'], { type: 'audio/webm' }), 'audio-a')
    await repo.putMedia('audio', new Blob(['b'], { type: 'audio/webm' }), 'audio-b')
  }
  const playingLabel = () => document.querySelector('.card[data-playing]')?.getAttribute('aria-label')
  /** Every way a voice can be cut off: Web Audio stop or media element pause. */
  const stopCount = async () => {
    const { FakeAudioContext } = await import('./setup')
    const pauses = (window.HTMLMediaElement.prototype.pause as unknown as { mock: { calls: unknown[] } }).mock.calls.length
    return FakeAudioContext.stopped.length + pauses
  }
  // The first tap reads its recording from (fake) IndexedDB, which can take over a second when the
  // whole suite runs in parallel under coverage; the default 1 s wait was racing that.
  const PLAY_WAIT = { timeout: 5000 }
  const pastDoubleTap = () => act(() => new Promise((r) => setTimeout(r, DOUBLE_TAP_MS + 50)))

  test('tapping a card with a recording plays it; a different card cuts off the first', async () => {
    await seedTwoVoiceCards()
    await renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Water' }))
    await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
    const before = await stopCount()
    await pastDoubleTap()
    fireEvent.click(screen.getByRole('button', { name: 'Mom' }))
    await waitFor(() => expect(playingLabel()).toBe('Mom'), PLAY_WAIT)
    expect(document.querySelectorAll('.card[data-playing]')).toHaveLength(1)
    expect(await stopCount()).toBeGreaterThan(before)
  })

  test('tapping the card that is still speaking does not restart it', async () => {
    await seedTwoVoiceCards()
    await renderApp()
    const water = await screen.findByRole('button', { name: 'Water' })
    fireEvent.click(water)
    await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
    const before = await stopCount()
    await pastDoubleTap()
    fireEvent.click(water)
    fireEvent.click(water)
    expect(playingLabel()).toBe('Water')
    expect(await stopCount()).toBe(before)
  })

  test('a palm on several cards: only the first card speaks', async () => {
    await seedTwoVoiceCards()
    await renderApp()
    const water = await screen.findByRole('button', { name: 'Water' })
    const mom = screen.getByRole('button', { name: 'Mom' })
    fireEvent.pointerDown(water, { pointerId: 1 })
    fireEvent.pointerDown(mom, { pointerId: 2 })
    fireEvent.pointerUp(window, { pointerId: 1 })
    fireEvent.click(water)
    await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
    await pastDoubleTap()
    fireEvent.pointerUp(window, { pointerId: 2 })
    fireEvent.click(mom)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(playingLabel()).toBe('Water')
  })

  test('PRESS → VOICE: a card speaks as the finger lands, and its click on lift doesn’t play it again', async () => {
    await seedTwoVoiceCards()
    await renderApp()
    const water = await screen.findByRole('button', { name: 'Water' })
    const { voicePlayer } = await import('../src/audio/player')
    // Decoded and unlocked (jsdom can't decode audio, so say so directly).
    const ready = vi.spyOn(voicePlayer, 'canPlayOnPress').mockReturnValue(true)
    await waitFor(() => expect(voicePlayer.isReady('audio-a')).toBe(true), PLAY_WAIT)
    const play = vi.spyOn(voicePlayer, 'play')
    fireEvent.pointerDown(water, { pointerId: 7 })
    await waitFor(() => expect(playingLabel()).toBe('Water'))
    fireEvent.pointerUp(window, { pointerId: 7 })
    fireEvent.click(water, { detail: 1 })
    expect(play).toHaveBeenCalledTimes(1)
    play.mockRestore()
    ready.mockRestore()
  })

  describe('a child scrolling the board with a finger', () => {
    const touch = (id: number, extra: object = {}) => ({ pointerId: id, pointerType: 'touch', clientX: 50, clientY: 300, ...extra })
    const pause = (ms: number) => act(() => new Promise((r) => setTimeout(r, ms)))

    const setup = async () => {
      await seedTwoVoiceCards()
      await renderApp()
      const water = await screen.findByRole('button', { name: 'Water' })
      const { voicePlayer } = await import('../src/audio/player')
      const ready = vi.spyOn(voicePlayer, 'canPlayOnPress').mockReturnValue(true)
      await waitFor(() => expect(voicePlayer.isReady('audio-a')).toBe(true), PLAY_WAIT)
      const play = vi.spyOn(voicePlayer, 'play')
      return { water, ready, play }
    }

    test('a finger that lands and slides (a scroll) plays nothing, even if a click follows', async () => {
      const { water, ready, play } = await setup()
      fireEvent.pointerDown(water, touch(11))
      fireEvent.pointerMove(window, touch(11, { clientY: 200 }))
      await pause(PRESS_HOLD_MS * 2)
      fireEvent.pointerUp(window, touch(11, { clientY: 200 }))
      fireEvent.click(water, { detail: 1 })
      await pause(50)
      expect(play).not.toHaveBeenCalled()
      expect(playingLabel()).toBeUndefined()
      play.mockRestore()
      ready.mockRestore()
    })

    test('the browser taking the touch for a scroll (pointercancel) plays nothing', async () => {
      const { water, ready, play } = await setup()
      fireEvent.pointerDown(water, touch(12))
      fireEvent.pointerCancel(window, touch(12))
      await pause(PRESS_HOLD_MS * 2)
      expect(play).not.toHaveBeenCalled()
      play.mockRestore()
      ready.mockRestore()
    })

    test('a finger put down while the board is still coasting only stops it', async () => {
      const { water, ready, play } = await setup()
      document.dispatchEvent(new Event('scroll'))
      fireEvent.pointerDown(water, touch(13))
      await pause(PRESS_HOLD_MS * 2)
      fireEvent.pointerUp(window, touch(13))
      fireEvent.click(water, { detail: 1 })
      await pause(50)
      expect(play).not.toHaveBeenCalled()
      play.mockRestore()
      ready.mockRestore()
    })

    test('a real tap that stays put still speaks once, and its click does not repeat it', async () => {
      const { water, ready, play } = await setup()
      await pause(SCROLL_QUIET_MS + 50)
      fireEvent.pointerDown(water, touch(14))
      await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
      fireEvent.pointerUp(window, touch(14))
      fireEvent.click(water, { detail: 1 })
      expect(play).toHaveBeenCalledTimes(1)
      play.mockRestore()
      ready.mockRestore()
    })

    test('a quick tap lifted before the hold time still speaks (from the click)', async () => {
      const { water, ready, play } = await setup()
      await pause(SCROLL_QUIET_MS + 50)
      fireEvent.pointerDown(water, touch(15))
      fireEvent.pointerUp(window, touch(15))
      fireEvent.click(water, { detail: 1 })
      await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
      await pause(PRESS_HOLD_MS * 2)
      expect(play).toHaveBeenCalledTimes(1)
      play.mockRestore()
      ready.mockRestore()
    })
  })

  test('“when the finger lifts”: nothing plays on touch, the lift plays it', async () => {
    await seedTwoVoiceCards({ speakOn: 'release' })
    await renderApp()
    const water = await screen.findByRole('button', { name: 'Water' })
    const { voicePlayer } = await import('../src/audio/player')
    const ready = vi.spyOn(voicePlayer, 'canPlayOnPress').mockReturnValue(true)
    fireEvent.pointerDown(water, { pointerId: 8 })
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(playingLabel()).toBeUndefined()
    fireEvent.pointerUp(window, { pointerId: 8 })
    fireEvent.click(water, { detail: 1 })
    await waitFor(() => expect(playingLabel()).toBe('Water'), PLAY_WAIT)
    ready.mockRestore()
  })

  test('the empty board’s Add card button still asks for the PIN', async () => {
    await seedFamily({ settings: { childName: 'Sara' }, cards: () => [] })
    await renderApp()
    expect(await screen.findByText(/Sara/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add card' }))
    await screen.findByText('Parent PIN')
    expect(screen.queryByText('New card')).toBeNull()
  })
}, 30000)

describe('parent gate', () => {
  test('a quick tap on the corner does nothing; a 2-second hold asks for the PIN', async () => {
    await seedFamily()
    await renderApp()
    const corner = await screen.findByRole('button', { name: /Parent controls/ })
    fireEvent.pointerDown(corner, { pointerId: 1 })
    fireEvent.pointerUp(corner, { pointerId: 1 })
    await act(() => new Promise((r) => setTimeout(r, 300)))
    expect(screen.queryByText('Parent PIN')).toBeNull()
    await holdCorner()
    await screen.findByText('Parent PIN')
  })

  test('wrong PIN is refused, right PIN opens the board manager', async () => {
    await seedFamily()
    await renderApp()
    await screen.findByRole('button', { name: /Parent controls/ })
    await holdCorner()
    await typePin('9999')
    await screen.findByText('That PIN is not right.')
    await typePin()
    await screen.findByText(/Tap a card to edit it/)
  })

  test('forgot PIN: typing RESET lets the parent choose a new PIN', async () => {
    await seedFamily()
    await renderApp()
    await screen.findByRole('button', { name: /Parent controls/ })
    await holdCorner()
    fireEvent.click(await screen.findByRole('button', { name: 'Forgot PIN?' }))
    const reset = screen.getByRole('button', { name: 'Reset PIN' }) as HTMLButtonElement
    expect(reset.disabled).toBe(true)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'reset' } })
    fireEvent.click(reset)
    await screen.findByText('Enter a new PIN')
    await typePin('5555')
    await screen.findByText(/Tap a card to edit it/)
    const s = await repo.loadSettings()
    const { verifyPin } = await import('../src/lib/pin')
    expect(await verifyPin('5555', s.pinSalt, s.pinHash)).toBe(true)
  })
}, 30000)

describe('board manager', () => {
  test('shows both languages under each card and flags missing recordings', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    const tile = document.querySelector('.manage-tile')!
    expect(within(tile as HTMLElement).getByText('Water')).toBeTruthy()
    expect(within(tile as HTMLElement).getByText('آب')).toBeTruthy()
    expect(within(tile as HTMLElement).getByText('No voice yet')).toBeTruthy()
  })

  test('says which voice is missing, and nothing once a card has both', async () => {
    const voiced = (en: string | null, fa: string | null) => ({ label: 'x', audioId: en ?? fa, audioDuration: 1 })
    await seedFamily({
      cards: (boardId) => [
        { id: 'a', boardId, order: 0, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { ...voiced('v1', null), label: 'Cup' }, fa: { label: 'لیوان', audioId: null, audioDuration: null } } },
        { id: 'b', boardId, order: 1, imageId: null, placeholder: null, active: true, createdAt: 1, updatedAt: 1,
          content: { en: { ...voiced('v2', null), label: 'Ball' }, fa: { ...voiced(null, 'v3'), label: 'توپ' } } },
      ],
    })
    await renderApp()
    await openParent()
    const [cup, ball] = document.querySelectorAll<HTMLElement>('.manage-tile')
    expect(within(cup).getByText('No Persian voice')).toBeTruthy()
    expect(ball.querySelector('.audio-status')).toBeNull()
  })
}, 30000)
