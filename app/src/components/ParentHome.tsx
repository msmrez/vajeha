import { useState, type CSSProperties } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { sizeOf, spanOf, type Card } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { useStore } from '../state/AppStore'
import { CardFace } from './CardFace'
import { displayLabel, otherLang } from '../data/labels'
import { Icon } from './Icon'
import { InstallPrompt } from './InstallPrompt'
import { useMediaUrl } from '../state/media'
import { verifyPin } from '../lib/pin'
import { PinPad } from './PinPad'

interface ParentHomeProps {
  readonly onEdit: (card: Card) => void
  readonly onAdd: () => void
  readonly onSettings: () => void
  readonly onUsage: () => void
  readonly onExit: () => void
}

/** One quiet line saying which voice is still missing; nothing once both languages are recorded. */
function AudioStatus({ card }: { card: Card }) {
  const { t } = useI18n()
  const hasEn = card.content.en.audioId !== null
  const hasFa = card.content.fa.audioId !== null
  if (hasEn && hasFa) return null
  const text = !hasEn && !hasFa ? t('noVoice') : hasEn ? t('noVoiceFa') : t('noVoiceEn')
  return (
    <p className="audio-status">
      <Icon name="mic" size={15} />
      <span>{text}</span>
    </p>
  )
}

function ManageTile({ card, onEdit }: { card: Card; onEdit: (card: Card) => void }) {
  const { t, lang } = useI18n()
  const { settings } = useStore()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id })
  const label = displayLabel(card.content, lang)
  const other = otherLang(lang)

  return (
    <div
      ref={setNodeRef}
      className="manage-tile"
      data-span={spanOf(card, settings.columns)}
      data-dragging={isDragging || undefined}
      data-hidden={!card.active || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button type="button" className="card card-manage" onClick={() => onEdit(card)} {...attributes} {...listeners}>
        <CardFace
          imageId={card.imageId}
          placeholder={card.placeholder}
          label={label.text}
          labelLang={label.lang}
          isFallback={label.isFallback}
          secondary={label.isFallback ? null : { text: card.content[other].label, lang: other }}
          showLabel
        />
        {card.placeholder && !card.imageId ? <span className="badge">{t('sampleBadge')}</span> : null}
        {!card.active ? (
          <span className="badge badge-muted">
            <Icon name="eyeOff" size={14} />
            {t('hidden')}
          </span>
        ) : null}
      </button>
      <AudioStatus card={card} />
    </div>
  )
}

function ChildAvatar() {
  const { settings } = useStore()
  const url = useMediaUrl(settings.childPhotoId)
  if (!url) return null
  return <img className="parent-avatar" src={url} alt="" />
}

/** "Reset card sizes" asks for the PIN again, so a curious child can't undo the parent's layout. */
function ResetSizes({ boardId, show }: { boardId: string; show: boolean }) {
  const { t } = useI18n()
  const { settings, resetCardSizes } = useStore()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  return (
    <>
      {show ? (
        <div className="parent-sizes">
          <span>{t('sizesBigNote')}</span>
          <button type="button" className="btn btn-soft" onClick={() => setAsking(true)}>
            <Icon name="resize" />
            <span>{t('resetSizes')}</span>
          </button>
        </div>
      ) : null}
      {asking ? (
        <div className="overlay" role="dialog" aria-modal="true">
          <div className="panel pin-panel">
            <PinPad
              title={t('resetSizes')}
              subtitle={t('resetSizesPin')}
              error={error}
              onCancel={() => {
                setAsking(false)
                setError(null)
              }}
              onComplete={async (pin) => {
                const ok = await verifyPin(pin, settings.pinSalt, settings.pinHash)
                if (!ok) {
                  setError(t('pinWrong'))
                  return false
                }
                await resetCardSizes(boardId)
                setAsking(false)
                setError(null)
                setDone(true)
                window.setTimeout(() => setDone(false), 2600)
                return true
              }}
            />
          </div>
        </div>
      ) : null}
      {done ? (
        <div className="toast" role="status">
          {t('sizesReset')}
        </div>
      ) : null}
    </>
  )
}

export function ParentHome({ onEdit, onAdd, onSettings, onUsage, onExit }: ParentHomeProps) {
  const { t, lang } = useI18n()
  const store = useStore()
  const board = store.activeBoard
  const cards = store.cardsOf(board?.id ?? null)
  const hasBigCards = cards.some((c) => sizeOf(c) > 1)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const onDragEnd = (e: DragEndEvent) => {
    if (!board || !e.over || e.active.id === e.over.id) return
    void store.reorderCards(board.id, String(e.active.id), String(e.over.id))
  }

  return (
    <div className="parent-screen">
      <header className="parent-top">
        <button type="button" className="btn btn-ghost" onClick={onExit}>
          <Icon name="back" />
          <span>{t('backToChild')}</span>
        </button>
        <button type="button" className="icon-btn" onClick={onSettings} aria-label={t('settings')}>
          <Icon name="gear" />
        </button>
      </header>

      <div className="parent-head">
        <div className="parent-id">
          <ChildAvatar />
          <div>
          <p className="eyebrow">{store.settings.childName || t('appName')}</p>
          <h1 className="parent-title">{board?.name[lang] ?? t('parentTitle')}</h1>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Icon name="plus" />
          <span>{t('addCard')}</span>
        </button>
      </div>

      {store.boards.length > 1 ? (
        <nav className="board-tabs board-tabs-parent" aria-label={t('boards')}>
          {store.boards.map((b) => (
            <button
              key={b.id}
              type="button"
              className="board-tab"
              aria-pressed={b.id === board?.id}
              onClick={() => void store.updateSettings({ activeBoardId: b.id })}
            >
              {b.name[lang]}
            </button>
          ))}
        </nav>
      ) : null}

      <InstallPrompt />

      <button type="button" className="report-link" onClick={onUsage}>
        <span className="report-icon" aria-hidden="true">
          <Icon name="chart" size={24} />
        </span>
        <span className="report-text">
          <strong>{t('usage')}</strong>
          <span>{t('usageLinkBody')}</span>
        </span>
        <Icon name="chevron" />
      </button>

      <p className="hint parent-hint">{t('manageHint')}</p>

      {board ? <ResetSizes key={board.id} boardId={board.id} show={hasBigCards} /> : null}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={cards.map((c) => c.id)} strategy={rectSortingStrategy}>
          <div className="manage-grid" style={{ '--cols': store.settings.columns } as CSSProperties}>
            {cards.map((card) => (
              <ManageTile key={card.id} card={card} onEdit={onEdit} />
            ))}
            <button type="button" className="add-tile" onClick={onAdd}>
              <Icon name="plus" size={34} />
              <span>{t('addCard')}</span>
            </button>
          </div>
        </SortableContext>
      </DndContext>
    </div>
  )
}
