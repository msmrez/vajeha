import { useState } from 'react'
import { voicePlayer } from '../audio/player'
import { draftFromCard, hasAudio, type CardDraft, type LangDraft } from '../data/draft'
import { displayLabel } from '../data/labels'
import type { Card } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { useStore } from '../state/AppStore'
import { CardFace } from './CardFace'
import { RecordControl } from './RecordControl'

interface StarterVoicesProps {
  readonly boardId: string
  readonly onDone: () => void
}

/**
 * Setup with the example cards: one word at a time, the parent records it in their own voice, so the
 * child's very first taps are heard. Any word can be skipped, and "Finish later" leaves the rest for
 * parent mode (where missing voices are marked).
 */
export function StarterVoices({ boardId, onDone }: StarterVoicesProps) {
  const { t, lang, num } = useI18n()
  const store = useStore()
  // The words still without a voice, fixed when the step opens (reopening the app resumes here).
  const [queue] = useState<readonly string[]>(() =>
    store
      .cardsOf(boardId)
      .filter((c) => c.active && !c.content[lang].audioId)
      .map((c) => c.id),
  )
  const [index, setIndex] = useState(0)
  const [finished, setFinished] = useState(false)
  const card: Card | undefined = store.cards.find((c) => c.id === queue[index])

  // Every word done, skipped or left for later: one last tip, then the board.
  if (finished || !card) return <DoneStep onDone={onDone} />

  return (
    <VoiceStep
      key={card.id}
      card={card}
      position={t('onbVoicesEyebrow', { i: num(index + 1), n: num(queue.length) })}
      isLast={index === queue.length - 1}
      onNext={() => setIndex((i) => i + 1)}
      onLater={() => setFinished(true)}
    />
  )
}

interface VoiceStepProps {
  readonly card: Card
  readonly position: string
  readonly isLast: boolean
  readonly onNext: () => void
  readonly onLater: () => void
}

function VoiceStep({ card, position, isLast, onNext, onLater }: VoiceStepProps) {
  const { t, lang } = useI18n()
  const store = useStore()
  const [draft, setDraft] = useState<CardDraft>(() => draftFromCard(card, card.boardId))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recorded = hasAudio(draft.content[lang])
  const label = displayLabel(card.content, lang)

  const setVoice = (newAudio: LangDraft['newAudio']) =>
    setDraft((d) => ({ ...d, content: { ...d.content, [lang]: { ...d.content[lang], newAudio } } }))

  /** Keeps a new recording (if any), then moves on. */
  const leave = async (then: () => void) => {
    voicePlayer.stop()
    if (!draft.content[lang].newAudio) return then()
    setSaving(true)
    setError(null)
    try {
      await store.saveCardDraft(draft)
      then()
    } catch (err) {
      console.error('[vajeha] could not save a starter voice', err)
      setError(t('somethingWrong'))
      setSaving(false)
    }
  }

  return (
    <div className="onb onb-voices">
      <div className="onb-scroll">
        <p className="onb-step">{position}</p>
        <h1 className="onb-title">{t('onbVoicesTitle')}</h1>
        <p className="onb-body">{t('onbVoicesBody')}</p>
        <div className="card card-static voices-card">
          <CardFace
            imageId={card.imageId}
            placeholder={card.placeholder}
            label={label.text}
            labelLang={label.lang}
            isFallback={label.isFallback}
            showLabel
          />
        </div>
        <RecordControl
          playKey={`starter:${card.id}`}
          value={draft.content[lang]}
          onRecorded={(r) => setVoice({ blob: r.blob, duration: r.duration })}
          onRemove={() => {
            voicePlayer.stop()
            setVoice(null)
          }}
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <div className="voices-actions">
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={saving}
          onClick={() => void leave(isLast ? onLater : onNext)}
        >
          {recorded ? t('onbVoicesNext') : t('onbVoicesSkipWord')}
        </button>
        {isLast ? null : (
          <button type="button" className="btn btn-ghost btn-block" disabled={saving} onClick={() => void leave(onLater)}>
            {t('onbVoicesLater')}
          </button>
        )}
      </div>
    </div>
  )
}

function DoneStep({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  return (
    <div className="onb onb-voices">
      <div className="onb-scroll">
        <h1 className="onb-title">{t('onbVoicesReady')}</h1>
        <p className="onb-body">{t('onbVoicesModel')}</p>
      </div>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onDone}>
        {t('onbVoicesDone')}
      </button>
    </div>
  )
}
