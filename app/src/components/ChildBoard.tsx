import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { startPendingPress, type PendingPress } from '../audio/pendingPress'
import { voicePlayer } from '../audio/player'
import { createTapGuard, type TapGuard } from '../audio/tapGuard'
import { getMedia } from '../data/repo'
import { spanOf, type Card } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { useStore } from '../state/AppStore'
import { CardFace } from './CardFace'
import { displayLabel } from '../data/labels'
import { scrolledRecently } from '../lib/scrollGuard'
import { ParentCorner } from './ParentCorner'

/** Preload every recording of the current language so taps never wait. */
function usePreloadedVoices(cards: readonly Card[], lang: 'en' | 'fa') {
  const key = cards
    .map((c) => c.content[lang].audioId)
    .filter((id): id is string => !!id)
    .join(',')
  useEffect(() => {
    let alive = true
    const ids = key ? key.split(',') : []
    void (async () => {
      for (const id of ids) {
        if (!alive) return
        const record = await getMedia(id)
        if (record) await voicePlayer.preload(id, record.blob)
      }
    })()
    return () => {
      alive = false
    }
  }, [key])
}

function usePlayingKey(): string | null {
  return useSyncExternalStore(voicePlayer.subscribe, voicePlayer.playingKey, () => null)
}

/** One guard per board screen, fed by the voice player and by every finger on the screen. */
function useTapGuard(): TapGuard {
  const [guard] = useState(createTapGuard)
  useEffect(() => {
    const off = voicePlayer.subscribe(guard.playingChanged)
    // A tap can land before this effect runs; catch up with a voice that already started.
    guard.playingChanged(voicePlayer.playingKey())
    // Fingers can lift anywhere (even off the board), so listen on the whole window.
    const up = (e: PointerEvent) => guard.fingerUp(e.pointerId)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    // A lift lost while the app was hidden would otherwise make every later tap look like a palm.
    const release = () => guard.releaseFingers()
    const hidden = () => document.visibilityState === 'hidden' && release()
    window.addEventListener('blur', release)
    window.addEventListener('pagehide', release)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      off()
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', release)
      window.removeEventListener('pagehide', release)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [guard])
  return guard
}

interface ChildBoardProps {
  readonly onOpenParent: () => void
  readonly onAddFirstCard: () => void
}

export function ChildBoard({ onOpenParent, onAddFirstCard }: ChildBoardProps) {
  const { t, lang, num } = useI18n()
  const store = useStore()
  const { settings, boards, activeBoard } = store
  // Hidden cards keep their place as an empty slot, so hiding one never moves the others.
  const slots = store.cardsOf(activeBoard?.id ?? null)
  const cards = slots.filter((c) => c.active)
  const playing = usePlayingKey()
  const guard = useTapGuard()
  usePreloadedVoices(cards, lang)

  // Stop any voice when leaving the board, switching boards or switching language.
  useEffect(() => () => voicePlayer.stop(), [lang, activeBoard?.id])

  // A touch that has landed but may still turn into a scroll (see pendingPress).
  const pendingPress = useRef<PendingPress | null>(null)
  useEffect(() => () => pendingPress.current?.abandon(), [])

  // Each tap gets a number; a slow (not yet preloaded) tap must never cut off a newer one.
  const tapSeq = useRef(0)
  // The card that already spoke when the finger landed, so its click (on lift) doesn't count twice.
  const spokeOnPress = useRef<string | null>(null)
  // The card whose touch turned out to be a scroll, so a click that still follows it stays quiet.
  const scrollTouch = useRef<string | null>(null)

  /** PRESS → VOICE: speak as the finger lands, when the voice can start instantly (see canPlayOnPress). */
  const handlePress = (card: Card, e: React.PointerEvent) => {
    // Before accept(), so a second finger (a palm) is seen by the guard.
    guard.fingerDown(e.pointerId)
    pendingPress.current?.abandon()
    pendingPress.current = null
    spokeOnPress.current = null
    scrollTouch.current = null
    const isTouch = e.pointerType === 'touch'
    // A finger landing while the board is still scrolling is "stop", not a press.
    if (isTouch && scrolledRecently()) {
      scrollTouch.current = card.id
      return
    }
    if (settings.speakOn !== 'press') return
    const audioId = card.content[lang].audioId
    if (!audioId || !voicePlayer.canPlayOnPress(audioId)) return
    if (!isTouch) {
      // A mouse or pen is never the start of a scroll: speak at once.
      spokeOnPress.current = card.id
      void handleTap(card)
      return
    }
    // A finger might be about to scroll: speak only if it stays put for a moment.
    pendingPress.current = startPendingPress({
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      onHold: () => {
        spokeOnPress.current = card.id
        void handleTap(card)
      },
      onEnd: (end) => {
        // 'lifted' is a clean tap: its click speaks. 'scrolled' is a scroll or slide: nothing does.
        if (end === 'scrolled') scrollTouch.current = card.id
      },
    })
  }

  const handleClick = (card: Card, e: React.MouseEvent) => {
    // A keyboard or switch "click" has detail 0 and always speaks.
    if (e.detail !== 0 && scrollTouch.current === card.id) {
      scrollTouch.current = null
      return
    }
    if (e.detail !== 0 && spokeOnPress.current === card.id) {
      spokeOnPress.current = null
      return
    }
    void handleTap(card)
  }

  const handleTap = async (card: Card) => {
    voicePlayer.unlock()
    if (!guard.accept(card.id, settings.repeatWait * 1000)) return
    const tap = ++tapSeq.current
    const audioId = card.content[lang].audioId
    if (!audioId) {
      voicePlayer.stop()
      return
    }
    // Counted only once the voice has started (a card without a voice, or a tap overtaken by a
    // newer one, is not counted), and after it starts, so the usage log never delays it.
    if (voicePlayer.isReady(audioId)) {
      void voicePlayer.play(card.id, audioId).then((started) => started && store.logTap(card, lang))
      return
    }
    // Not preloaded yet (e.g. recorded moments ago): read it from the device and play.
    const record = await getMedia(audioId)
    if (record && tap === tapSeq.current) {
      void voicePlayer.play(card.id, audioId, record.blob).then((started) => started && store.logTap(card, lang))
    }
  }

  return (
    <div className="child-screen" translate="no" style={{ '--cols': settings.columns } as CSSProperties}>
      <header className="child-top">
        {boards.length > 1 ? (
          <nav className="board-tabs" aria-label={t('boards')}>
            {boards.map((b) => (
              <button
                key={b.id}
                type="button"
                className="board-tab"
                aria-pressed={b.id === activeBoard?.id}
                onClick={() => void store.updateSettings({ activeBoardId: b.id })}
              >
                {b.name[lang] || b.name[lang === 'fa' ? 'en' : 'fa']}
              </button>
            ))}
          </nav>
        ) : (
          <span />
        )}
        <ParentCorner onUnlockRequest={onOpenParent} />
      </header>

      {cards.length === 0 ? (
        <div className="empty-board">
          <div className="empty-mat" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <h1 className="empty-title">
            {settings.childName ? t('emptyTitleNamed', { name: settings.childName }) : t('emptyTitle')}
          </h1>
          <button type="button" className="btn btn-primary btn-lg" onClick={onAddFirstCard}>
            {t('addCard')}
          </button>
        </div>
      ) : (
        <main
          className="child-grid"
          aria-label={activeBoard?.name[lang]}
          onPointerDown={(e) => guard.fingerDown(e.pointerId)}
        >
          {slots.map((card, index) => {
            const label = displayLabel(card.content, lang)
            if (!card.active) {
              // Drawn but invisible, so the slot is exactly the size the card would be.
              return (
                <div key={card.id} className="card card-slot" data-span={spanOf(card, settings.columns)} aria-hidden="true">
                  <CardFace
                    imageId={card.imageId}
                    placeholder={card.placeholder}
                    label={label.text}
                    labelLang={label.lang}
                    isFallback={label.isFallback}
                    showLabel={settings.showLabels}
                  />
                </div>
              )
            }
            return (
            <button
              key={card.id}
              type="button"
              className="card"
              data-span={spanOf(card, settings.columns)}
              data-playing={playing === card.id || undefined}
              aria-label={label.text || t('cardNumber', { n: num(index + 1) })}
              onPointerDown={(e) => handlePress(card, e)}
              onClick={(e) => handleClick(card, e)}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span className="sound-rings" aria-hidden="true">
                <i />
                <i />
              </span>
              <CardFace
                imageId={card.imageId}
                placeholder={card.placeholder}
                label={label.text}
                labelLang={label.lang}
                isFallback={label.isFallback}
                showLabel={settings.showLabels}
              />
            </button>
            )
          })}
        </main>
      )}
    </div>
  )
}
