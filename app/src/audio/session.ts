/**
 * iPhone/iPad audio routing (Safari 17+ Audio Session API; ignored elsewhere).
 *  - 'playback': the board speaks even when the ringer switch is on silent, at full volume through
 *    the speaker. For a child whose voice this is, a silenced phone must not silence them.
 *  - 'play-and-record': only while the microphone is open for a take.
 */
type SessionType = 'auto' | 'playback' | 'play-and-record'

interface AudioSessionLike {
  type: string
}

export function setAudioSession(type: SessionType): void {
  try {
    const session = (navigator as Navigator & { audioSession?: AudioSessionLike }).audioSession
    if (session && session.type !== type) session.type = type
  } catch {
    // Not supported or refused: the browser's default routing still works.
  }
}

/** iPhone, iPod, or iPad (iPadOS reports itself as a Mac with touch). */
export function isIos(
  ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  touchPoints: number = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0,
): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && touchPoints > 1)
}

/** Safari on iPhone, iPad and Mac, and every browser on iOS (all use WebKit). Not Chrome/Edge on a Mac. */
export function isAppleWebKit(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /AppleWebKit/.test(ua) && !/Chrome\/|Chromium|Edg\/|Android/.test(ua)
}
