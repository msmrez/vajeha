import { useEffect, useRef, useState } from 'react'
import { voicePlayer } from '../audio/player'
import {
  draftFromCard,
  hasAudio,
  isDraftDirty,
  isDraftSavable,
  type CardDraft,
  type LangDraft,
} from '../data/draft'
import { getMedia } from '../data/repo'
import { CARD_SIZES, type Card, type CardSize, type Lang } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { STRINGS } from '../i18n/strings'
import { useStore } from '../state/AppStore'
import { CardFace } from './CardFace'
import { ConfirmDialog } from './ConfirmDialog'
import { displayLabel, otherLang } from '../data/labels'
import { Icon } from './Icon'
import { PhotoCropper } from './PhotoCropper'
import { RecordControl } from './RecordControl'

interface CardEditorProps {
  readonly card: Card | null
  readonly boardId: string
  readonly title?: string
  readonly onClose: () => void
  readonly onSaved?: (card: Card) => void
  readonly closeLabel?: string
  /** Told whether there are unsaved changes, so the parent-mode idle lock never throws them away. */
  readonly onDirtyChange?: (dirty: boolean) => void
}

const SIZE_NAMES = { 1: 'size1', 2: 'size2', 3: 'size3' } as const

/** Smaller / bigger stepper. Normal is the smallest step: a card never shrinks below one grid cell. */
function SizeControl({ value, onChange }: { value: CardSize; onChange: (size: CardSize) => void }) {
  const { t, num } = useI18n()
  const { settings } = useStore()
  const index = CARD_SIZES.indexOf(value)
  const clamped = value > settings.columns
  return (
    <section className="editor-size" aria-labelledby="size-title">
      <div className="size-row">
        <div>
          <h2 id="size-title" className="size-title">
            {t('cardSize')}
          </h2>
          <p className="size-value" aria-live="polite">
            {t(SIZE_NAMES[value])}
            {value > 1 ? <span className="size-cells">{num(`${value}×${value}`)}</span> : null}
          </p>
        </div>
        <div className="size-steps">
          <button
            type="button"
            className="btn btn-soft size-step"
            disabled={index <= 0}
            onClick={() => onChange(CARD_SIZES[index - 1])}
          >
            <Icon name="minus" />
            <span>{t('sizeSmaller')}</span>
          </button>
          <button
            type="button"
            className="btn btn-soft size-step"
            disabled={index >= CARD_SIZES.length - 1}
            onClick={() => onChange(CARD_SIZES[index + 1])}
          >
            <Icon name="plus" />
            <span>{t('sizeBigger')}</span>
          </button>
        </div>
      </div>
      <p className="hint">{clamped ? t('sizeClamped', { n: num(settings.columns) }) : t('sizeHint')}</p>
    </section>
  )
}

export function CardEditor({ card, boardId, title, onClose, onSaved, closeLabel, onDirtyChange }: CardEditorProps) {
  const { t, lang } = useI18n()
  const store = useStore()
  const [draft, setDraft] = useState<CardDraft>(() => draftFromCard(card, boardId))
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [askSave, setAskSave] = useState(false)
  const [missingLabel, setMissingLabel] = useState(false)
  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  // Bumped to move focus to the empty word, after any open dialog has closed and let go of focus.
  const [focusWord, setFocusWord] = useState(0)
  const dirty = isDraftDirty(draft)

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])
  useEffect(() => {
    if (focusWord) document.querySelector<HTMLInputElement>(`.lang-panel[data-lang="${lang}"] input`)?.focus()
  }, [focusWord, lang])

  // The parent's own language first; the other follows.
  const order: Lang[] = lang === 'fa' ? ['fa', 'en'] : ['en', 'fa']
  const editorKey = card?.id ?? 'new'

  const setLang = (l: Lang, patch: Partial<LangDraft>) =>
    setDraft((d) => ({ ...d, content: { ...d.content, [l]: { ...d.content[l], ...patch } } }))

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setCropFile(file)
  }

  const save = async () => {
    if (!isDraftSavable(draft, lang)) {
      setError(t('needLabel'))
      setMissingLabel(true)
      setFocusWord((n) => n + 1)
      return
    }
    setSaving(true)
    setError(null)
    try {
      voicePlayer.stop()
      const saved = await store.saveCardDraft(draft)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      console.error('[vajeha] save failed', err)
      setError(t('somethingWrong'))
      setSaving(false)
    }
  }

  const close = () => {
    voicePlayer.stop()
    // Ask even when the word is still missing: "Save" then points to the empty word instead of
    // letting a photo or recording vanish without a word.
    if (isDraftDirty(draft)) {
      setAskSave(true)
      return
    }
    onClose()
  }

  const previewPlay = async (l: Lang) => {
    voicePlayer.unlock()
    const c = draft.content[l]
    const key = `${editorKey}:preview:${l}`
    if (c.newAudio) return voicePlayer.play(key, `draft:${editorKey}:${l}`, c.newAudio.blob)
    if (!c.audioId) return
    const ticket = voicePlayer.request()
    const record = await getMedia(c.audioId)
    if (record && voicePlayer.isLatest(ticket)) voicePlayer.play(key, c.audioId, record.blob)
  }

  const previewLabel = displayLabel(draft.content, lang)
  const hasPhotoNow = draft.newImage !== null || draft.imageId !== null
  const siblings = card ? store.cardsOf(card.boardId) : []
  const index = card ? siblings.findIndex((c) => c.id === card.id) : -1

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <header className="editor-top">
        {/* During setup, leaving is "Skip for now", shown in words below Save: an arrow here looked like "back to the PIN". */}
        {closeLabel ? (
          <span />
        ) : (
          <button type="button" className="icon-btn" onClick={close} aria-label={t('back')}>
            <Icon name="back" />
          </button>
        )}
        <h1 id="editor-title">{title ?? (card ? t('editCard') : t('newCard'))}</h1>
        <span />
      </header>

      <div className="editor-body">
        <section className="editor-photo" aria-label={t('photo')}>
          <div className="card card-static card-preview">
            <CardFace
              imageId={draft.imageId}
              imageBlob={draft.newImage}
              placeholder={draft.placeholder}
              label={previewLabel.text}
              labelLang={previewLabel.lang}
              isFallback={previewLabel.isFallback}
              secondary={previewLabel.isFallback ? null : { text: draft.content[otherLang(lang)].label, lang: otherLang(lang) }}
              showLabel
            />
          </div>
          <div className="photo-actions">
            <button type="button" className="btn btn-soft" onClick={() => cameraInput.current?.click()}>
              <Icon name="camera" />
              <span>{t('takePhoto')}</span>
            </button>
            <button type="button" className="btn btn-soft" onClick={() => libraryInput.current?.click()}>
              <Icon name="image" />
              <span>{hasPhotoNow ? t('replacePhoto') : t('choosePhoto')}</span>
            </button>
          </div>
          <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={pickFile} />
          <input ref={libraryInput} type="file" accept="image/*" hidden onChange={pickFile} />
          <div className="preview-row">
            <span className="preview-label">{t('preview')}</span>
            {order.map((l) => (
              <button
                key={l}
                type="button"
                className="chip"
                disabled={!hasAudio(draft.content[l])}
                onClick={() => void previewPlay(l)}
              >
                <Icon name="play" size={16} filled />
                <span lang={l}>{STRINGS[l].languageName}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="editor-langs">
          {order.map((l) => (
            <section key={l} className="lang-panel" data-lang={l} aria-labelledby={`lang-${l}`}>
              <h2 id={`lang-${l}`} lang={l} className="lang-name">
                {STRINGS[l].languageName}
              </h2>
              <label className="field-label">
                <span>
                  {t('label')} {l === lang ? <em className="required">{t('required')}</em> : <em className="optional">{t('onbChildNameHint')}</em>}
                </span>
                <input
                  className="field"
                  lang={l}
                  dir={l === 'fa' ? 'rtl' : 'ltr'}
                  value={draft.content[l].label}
                  maxLength={40}
                  required={l === lang}
                  aria-invalid={(l === lang && missingLabel && !draft.content[l].label.trim()) || undefined}
                  placeholder={l === 'fa' ? t('labelPlaceholderFa') : t('labelPlaceholderEn')}
                  onChange={(e) => {
                    setLang(l, { label: e.target.value })
                    if (l === lang && e.target.value.trim()) {
                      setMissingLabel(false)
                      setError(null)
                    }
                  }}
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </label>
              <p className="hint" lang={l} dir={l === 'fa' ? 'rtl' : 'ltr'}>
                {l === 'fa' ? t('recordHintFa') : t('recordHintEn')}
              </p>
              <RecordControl
                playKey={`${editorKey}:${l}`}
                value={draft.content[l]}
                onRecorded={(r) => setLang(l, { newAudio: { blob: r.blob, duration: r.duration } })}
                onRemove={() => {
                  voicePlayer.stop()
                  setLang(l, { newAudio: null, audioId: null, audioDuration: null })
                }}
              />
            </section>
          ))}
        </div>

        <SizeControl value={draft.size} onChange={(size) => setDraft((d) => ({ ...d, size }))} />

        {card ? (
          <section className="editor-more">
            <label className="toggle-row">
              <span>{t('showOnBoard')}</span>
              <input
                type="checkbox"
                className="switch"
                checked={draft.active}
                onChange={(e) => setDraft((d) => ({ ...d, active: e.target.checked }))}
              />
            </label>
            {store.boards.length > 1 ? (
              <label className="toggle-row">
                <span>{t('board')}</span>
                <select
                  className="field field-inline"
                  value={draft.boardId}
                  onChange={(e) => setDraft((d) => ({ ...d, boardId: e.target.value }))}
                >
                  {store.boards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name[lang]}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <div className="move-row">
              <button
                type="button"
                className="btn btn-soft"
                disabled={index <= 0}
                onClick={() => void store.reorderCards(card.boardId, card.id, siblings[index - 1].id)}
              >
                <Icon name="arrowStart" />
                <span>{t('moveEarlier')}</span>
              </button>
              <button
                type="button"
                className="btn btn-soft"
                disabled={index < 0 || index >= siblings.length - 1}
                onClick={() => void store.reorderCards(card.boardId, card.id, siblings[index + 1].id)}
              >
                <span>{t('moveLater')}</span>
                <Icon name="arrowEnd" />
              </button>
            </div>
            {confirmDelete ? (
              <div className="confirm">
                <p>{t('deleteConfirm')}</p>
                <div className="row-end">
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                    {t('cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => {
                      voicePlayer.stop()
                      void store.removeCard(card).then(onClose)
                    }}
                  >
                    {t('delete')}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn-danger-ghost" onClick={() => setConfirmDelete(true)}>
                <Icon name="trash" />
                <span>{t('deleteCard')}</span>
              </button>
            )}
          </section>
        ) : null}
      </div>

      <footer className="editor-foot">
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void save()} disabled={saving}>
          {saving ? t('saving') : t('save')}
        </button>
        {closeLabel ? (
          <button type="button" className="btn btn-ghost" onClick={close}>
            {closeLabel}
          </button>
        ) : null}
      </footer>

      {askSave ? (
        <ConfirmDialog
          title={t('unsavedTitle')}
          body={t('unsavedBody')}
          onDismiss={() => setAskSave(false)}
          actions={[
            { label: t('save'), onClick: () => { setAskSave(false); void save() } },
            { label: t('discard'), tone: 'danger', onClick: onClose },
            { label: t('keepEditing'), tone: 'ghost', onClick: () => setAskSave(false) },
          ]}
        />
      ) : null}

      {cropFile ? (
        <PhotoCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(blob) => {
            setCropFile(null)
            setDraft((d) => ({ ...d, newImage: blob }))
          }}
        />
      ) : null}
    </div>
  )
}
