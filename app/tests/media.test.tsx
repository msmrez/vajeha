import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import * as repo from '../src/data/repo'
import { openParent, renderApp, seedFamily } from './helpers'

beforeAll(() => {
  // jsdom can't decode images or draw; give it just enough to exercise the cropper.
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, value: () => Promise.resolve() })
  Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { configurable: true, get: () => 1200 })
  Object.defineProperty(HTMLImageElement.prototype, 'naturalHeight', { configurable: true, get: () => 800 })
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn(), imageSmoothingQuality: 'low' })) as never
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(['jpeg'], { type: 'image/jpeg' }))
  }
})
beforeEach(() => {
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

const photo = () => new File(['img'], 'cup.jpg', { type: 'image/jpeg' })

describe('photos', () => {
  test('choose → crop (drag, zoom) → use photo → saved card shows the photo, not the example', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    await screen.findByText('Edit card')
    const input = document.querySelectorAll('input[type="file"]')[1] as HTMLInputElement
    fireEvent.change(input, { target: { files: [photo()] } })
    await screen.findByText('Adjust photo')
    const frame = document.querySelector('.crop-frame') as HTMLElement
    await waitFor(() => expect(frame.querySelector('img')).not.toBeNull())
    Object.defineProperty(frame, 'clientWidth', { configurable: true, value: 300 })
    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 160, clientY: 100 })
    fireEvent.pointerUp(frame, { pointerId: 1 })
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2' } })
    fireEvent.wheel(frame, { deltaY: -100 })
    fireEvent.click(screen.getByRole('button', { name: 'Use photo' }))
    await waitFor(() => expect(screen.queryByText('Adjust photo')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    const water = (await repo.listCards()).find((c) => c.content.en.label === 'Water')!
    expect(water.imageId).toBeTruthy()
    expect(water.placeholder).toBeNull()
    expect((await repo.getMedia(water.imageId!))?.kind).toBe('image')
    await waitFor(() => expect(document.querySelector('.manage-tile img')).not.toBeNull())
  }, 30000)

  test('cancelling the cropper keeps the card as it was', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    const input = (await waitFor(() => document.querySelectorAll('input[type="file"]')[0])) as HTMLInputElement
    fireEvent.change(input, { target: { files: [photo()] } })
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Adjust photo')).toBeNull()
    expect(screen.getByRole('button', { name: 'Choose photo' })).toBeTruthy()
  }, 30000)

  test('child photo appears in the parent header', async () => {
    await seedFamily({ settings: { childName: 'Sara' } })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const input = (await waitFor(() => document.querySelector('.settings input[accept="image/*"]'))) as HTMLInputElement
    fireEvent.change(input, { target: { files: [photo()] } })
    fireEvent.click(await screen.findByRole('button', { name: 'Use photo' }))
    await waitFor(async () => expect((await repo.loadSettings()).childPhotoId).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await waitFor(() => expect(document.querySelector('.parent-avatar')).not.toBeNull())
  }, 30000)
})

describe('recordings in the editor', () => {
  test('play, record again and remove a take', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    const panel = (await waitFor(() => document.querySelector('.lang-panel[data-lang="en"]'))) as HTMLElement
    const hold = async (btn: HTMLElement) => {
      fireEvent.pointerDown(btn, { pointerId: 9 })
      await waitFor(() => expect(panel.querySelector('[data-recording]')).not.toBeNull())
      await act(() => new Promise((r) => setTimeout(r, 650)))
      fireEvent.pointerUp(btn, { pointerId: 9 })
    }
    await hold(within(panel).getByRole('button', { name: 'Hold to record' }))
    const play = await within(panel).findByRole('button', { name: /Play/ })
    fireEvent.click(play)
    await within(panel).findByRole('button', { name: /Stop/ })
    fireEvent.click(within(panel).getByRole('button', { name: /Stop/ }))
    await within(panel).findByRole('button', { name: /Play/ })
    await hold(within(panel).getByRole('button', { name: /Record again/ }))
    await within(panel).findByRole('button', { name: /Play/ })
    // preview chip plays the draft too
    fireEvent.click(screen.getByRole('button', { name: 'English' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Remove recording' }))
    await within(panel).findByRole('button', { name: 'Hold to record' })
  }, 30000)
})

describe('backup', () => {
  test('the settings button downloads a backup file', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    fireEvent.click(await screen.findByRole('button', { name: 'Save backup file' }))
    await waitFor(() => expect(click).toHaveBeenCalled())
    click.mockRestore()
  }, 30000)

  test('persistent storage request never throws', async () => {
    expect(typeof (await repo.requestPersistentStorage())).toBe('boolean')
  })
})
