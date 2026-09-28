import { readArrayBuffer } from '../lib/blob'
import { setAudioSession } from './session'

/**
 * One voice at a time. Recordings are decoded ahead of time into memory so a tap
 * starts sound instantly — no loading, no buffering. A new tap always cuts off the previous voice.
 */

type Listener = (playingKey: string | null) => void

interface Playing {
  readonly key: string
  readonly stop: () => void
}

class VoicePlayer {
  private ctx: AudioContext | null = null
  private readonly buffers = new Map<string, AudioBuffer>()
  private readonly pending = new Map<string, Promise<AudioBuffer | null>>()
  private readonly blobs = new Map<string, Blob>()
  private current: Playing | null = null
  private readonly listeners = new Set<Listener>()
  private requests = 0

  // Arrow properties: passed straight to useSyncExternalStore.
  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Who is speaking right now, so a newly mounted screen never misses a voice that already started. */
  playingKey = (): string | null => this.current?.key ?? null

  private emit(key: string | null) {
    this.listeners.forEach((l) => l(key))
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    this.ctx = new Ctor()
    return this.ctx
  }

  /** Decode a recording in advance. Safe to call repeatedly. */
  preload(audioId: string, blob: Blob): Promise<AudioBuffer | null> {
    this.blobs.set(audioId, blob)
    const ready = this.buffers.get(audioId)
    if (ready) return Promise.resolve(ready)
    const inFlight = this.pending.get(audioId)
    if (inFlight) return inFlight
    const ctx = this.context()
    if (!ctx) return Promise.resolve(null)
    const job = readArrayBuffer(blob)
      .then((data) => ctx.decodeAudioData(data))
      .then((buffer) => {
        this.buffers.set(audioId, buffer)
        return buffer
      })
      .catch((error: unknown) => {
        console.warn('[vajeha] could not decode recording, will use media element', error)
        return null
      })
      .finally(() => this.pending.delete(audioId))
    this.pending.set(audioId, job)
    return job
  }

  isReady(audioId: string): boolean {
    return this.buffers.has(audioId) || this.blobs.has(audioId)
  }

  /**
   * Can this voice start the instant a finger lands? Only when sound is already unlocked and the
   * recording is decoded: a finger landing is not a "user gesture" on iPhone (lifting it is), so the
   * very first tap, or a voice that isn't decoded yet, has to wait for the finger to lift.
   */
  canPlayOnPress(audioId: string): boolean {
    return this.ctx?.state === 'running' && this.buffers.has(audioId)
  }

  /** Call synchronously inside a tap handler so iOS allows sound. */
  unlock(): void {
    // iPhone: speak through the speaker even with the ringer switch on silent.
    setAudioSession('playback')
    const ctx = this.context()
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined)
  }

  /**
   * For a voice that must be read from the device first: take a ticket before reading, and play only
   * if `isLatest(ticket)` afterwards. Any newer request or any `stop()` (a new take, closing a screen)
   * makes older tickets stale, so a slow read never starts talking after the parent has moved on.
   */
  request(): number {
    this.requests += 1
    return this.requests
  }

  isLatest(ticket: number): boolean {
    return ticket === this.requests
  }

  forget(audioId: string) {
    this.buffers.delete(audioId)
    this.blobs.delete(audioId)
  }

  /** Must be called from a user gesture (tap). `key` identifies who is speaking, e.g. a card id. */
  play(key: string, audioId: string, blob?: Blob): void {
    this.stop()
    if (blob) this.blobs.set(audioId, blob)
    const ctx = this.context()
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined)

    const buffer = this.buffers.get(audioId)
    if (ctx && buffer) {
      this.playBuffer(ctx, key, buffer)
      return
    }
    const source = this.blobs.get(audioId)
    if (source) {
      this.playElement(key, source)
      void this.preload(audioId, source)
    }
  }

  private playBuffer(ctx: AudioContext, key: string, buffer: AudioBuffer) {
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.connect(ctx.destination)
    const playing: Playing = {
      key,
      stop: () => {
        node.onended = null
        try {
          node.stop()
        } catch {
          /* already stopped */
        }
        node.disconnect()
      },
    }
    node.onended = () => this.finish(playing)
    this.current = playing
    node.start()
    this.emit(key)
  }

  private playElement(key: string, blob: Blob) {
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    const cleanup = () => {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      URL.revokeObjectURL(url)
    }
    const playing: Playing = { key, stop: cleanup }
    audio.onended = () => this.finish(playing)
    audio.onerror = () => this.finish(playing)
    this.current = playing
    audio.play().catch((error: unknown) => {
      console.warn('[vajeha] playback failed', error)
      this.finish(playing)
    })
    this.emit(key)
  }

  private finish(playing: Playing) {
    if (this.current !== playing) return
    playing.stop()
    this.current = null
    this.emit(null)
  }

  stop(): void {
    this.requests += 1
    if (!this.current) return
    const playing = this.current
    this.current = null
    playing.stop()
    this.emit(null)
  }
}

export const voicePlayer = new VoicePlayer()
