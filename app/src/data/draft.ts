import { newId } from '../lib/id'
import { sizeOf, type Card, type CardSize, type Lang, type LocalizedContent, type Placeholder } from './types'

/** Edits held in memory until "Save" — cancelling never leaves orphaned photos or recordings. */
export interface LangDraft {
  readonly label: string
  readonly audioId: string | null
  readonly audioDuration: number | null
  readonly newAudio: { readonly blob: Blob; readonly duration: number } | null
}

export interface CardDraft {
  readonly base: Card | null
  readonly boardId: string
  readonly imageId: string | null
  readonly newImage: Blob | null
  readonly placeholder: Placeholder | null
  readonly active: boolean
  readonly size: CardSize
  readonly content: Readonly<Record<Lang, LangDraft>>
}

const langDraft = (c: LocalizedContent | undefined): LangDraft => ({
  label: c?.label ?? '',
  audioId: c?.audioId ?? null,
  audioDuration: c?.audioDuration ?? null,
  newAudio: null,
})

export function draftFromCard(card: Card | null, boardId: string): CardDraft {
  return {
    base: card,
    boardId: card?.boardId ?? boardId,
    imageId: card?.imageId ?? null,
    newImage: null,
    placeholder: card?.placeholder ?? null,
    active: card?.active ?? true,
    size: card ? sizeOf(card) : 1,
    content: { en: langDraft(card?.content.en), fa: langDraft(card?.content.fa) },
  }
}

export const hasPhoto = (d: CardDraft) => d.newImage !== null || d.imageId !== null
export const hasAudio = (l: LangDraft) => l.newAudio !== null || l.audioId !== null
export const hasLabel = (l: LangDraft) => l.label.trim().length > 0

/**
 * A card needs its word in the language the app is using: a Persian parent always gives the Persian
 * word, an English parent the English one. The other language, photo and voices can come later.
 * A card that already has a word in the other language (made before the app language changed) can
 * still be saved, so changing its photo or voice never forces a translation first.
 */
export function isDraftSavable(d: CardDraft, lang: Lang): boolean {
  if (hasLabel(d.content[lang])) return true
  return d.base !== null && (hasLabel(d.content.en) || hasLabel(d.content.fa))
}

export function isDraftDirty(d: CardDraft): boolean {
  const original = draftFromCard(d.base, d.boardId)
  return JSON.stringify({ ...d, newImage: !!d.newImage, content: stripBlobs(d) }) !==
    JSON.stringify({ ...original, newImage: false, content: stripBlobs(original) })
}

function stripBlobs(d: CardDraft) {
  return {
    en: { ...d.content.en, newAudio: !!d.content.en.newAudio },
    fa: { ...d.content.fa, newAudio: !!d.content.fa.newAudio },
  }
}

export interface SavePlan {
  readonly card: Card
  /** New blobs to write, keyed by the media id already referenced from `card`. */
  readonly writes: ReadonlyArray<{ id: string; kind: 'image' | 'audio'; blob: Blob }>
  /** Media no longer referenced by the card. */
  readonly deletes: readonly string[]
}

/** Pure: turns a draft into the card to store plus the media changes required. */
export function planSave(d: CardDraft, order: number, now: number): SavePlan {
  const writes: Array<{ id: string; kind: 'image' | 'audio'; blob: Blob }> = []
  const deletes: string[] = []

  let imageId = d.imageId
  if (d.newImage) {
    imageId = newId()
    writes.push({ id: imageId, kind: 'image', blob: d.newImage })
  }
  if (d.base?.imageId && d.base.imageId !== imageId) deletes.push(d.base.imageId)

  const resolveLang = (lang: Lang): LocalizedContent => {
    const l = d.content[lang]
    let audioId = l.audioId
    let audioDuration = l.audioDuration
    if (l.newAudio) {
      audioId = newId()
      audioDuration = l.newAudio.duration
      writes.push({ id: audioId, kind: 'audio', blob: l.newAudio.blob })
    }
    const previous = d.base?.content[lang].audioId
    if (previous && previous !== audioId) deletes.push(previous)
    return { label: l.label.trim(), audioId, audioDuration: audioId ? audioDuration : null }
  }

  const card: Card = {
    id: d.base?.id ?? newId(),
    boardId: d.boardId,
    order: d.base && d.base.boardId === d.boardId ? d.base.order : order,
    imageId,
    // A real photo replaces the example tile.
    placeholder: imageId ? null : d.placeholder,
    content: { en: resolveLang('en'), fa: resolveLang('fa') },
    active: d.active,
    size: d.size,
    createdAt: d.base?.createdAt ?? now,
    updatedAt: now,
  }
  return { card, writes, deletes }
}
