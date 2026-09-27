import 'fake-indexeddb/auto'
import { afterEach, vi } from 'vitest'

// ---- jsdom gaps: URLs for blobs, matchMedia, image decoding, audio, microphone ----
let urlSeq = 0
URL.createObjectURL = vi.fn(() => `blob:test/${++urlSeq}`)
URL.revokeObjectURL = vi.fn()

window.matchMedia =
  window.matchMedia ??
  ((query: string) =>
    ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, onchange: null }) as unknown as MediaQueryList)

class FakeBufferSource {
  buffer: unknown = null
  onended: (() => void) | null = null
  connect() {}
  disconnect() {}
  start() {
    FakeAudioContext.started.push(this)
  }
  stop() {
    FakeAudioContext.stopped.push(this)
  }
}

export class FakeAudioContext {
  static started: FakeBufferSource[] = []
  static stopped: FakeBufferSource[] = []
  state = 'running'
  destination = {}
  resume() {
    return Promise.resolve()
  }
  decodeAudioData() {
    return Promise.resolve({ duration: 1 })
  }
  createBufferSource() {
    return new FakeBufferSource()
  }
}
;(window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext

class FakeMediaRecorder {
  static isTypeSupported = (m: string) => m === 'audio/webm'
  state = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((e: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  constructor(public stream: unknown) {}
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/webm' }) })
    this.onstop?.()
  }
}
;(globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = FakeMediaRecorder
Object.defineProperty(navigator, 'mediaDevices', {
  configurable: true,
  value: {
    getUserMedia: vi.fn(async () => ({ getAudioTracks: () => [{ readyState: 'live' }], getTracks: () => [{ stop: vi.fn() }] })),
  },
})

// Blob.arrayBuffer / text exist in modern jsdom; HTMLMediaElement.play does not.
window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
window.HTMLMediaElement.prototype.pause = vi.fn()

afterEach(() => {
  FakeAudioContext.started = []
  FakeAudioContext.stopped = []
  try {
    localStorage.clear()
  } catch {
    /* ignore */
  }
})
