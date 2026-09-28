import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as repo from '../data/repo'
import { move, nextOrder, renumber, sortByOrder } from '../data/order'
import { planSave, type CardDraft } from '../data/draft'
import { createFirstBoard, createStarterCards } from '../data/starter'
import { DEFAULT_CARD_SIZE, DEFAULT_SETTINGS, sizeOf, type Board, type Card, type Lang, type Settings } from '../data/types'
import { newId } from '../lib/id'
import { hashPin, newSalt } from '../lib/pin'
import { voicePlayer } from '../audio/player'
import { releaseAllMedia, releaseMedia } from './media'
import { recoverFromNewerData } from '../pwa'

interface AppState {
  readonly ready: boolean
  readonly settings: Settings
  readonly boards: readonly Board[]
  readonly cards: readonly Card[]
}

export interface OnboardingInput {
  readonly childName: string
  readonly useStarter: boolean
  readonly pin: string
}

interface AppActions {
  updateSettings(patch: Partial<Settings>): Promise<void>
  completeOnboarding(input: OnboardingInput): Promise<string>
  finishOnboarding(): Promise<void>
  setPin(pin: string): Promise<void>
  saveCardDraft(draft: CardDraft): Promise<Card>
  removeCard(card: Card): Promise<void>
  reorderCards(boardId: string, fromId: string, toId: string): Promise<void>
  resetCardSizes(boardId: string): Promise<void>
  logTap(card: Card, lang: Lang): void
  addBoard(): Promise<Board>
  renameBoard(board: Board, name: Record<Lang, string>): Promise<void>
  removeBoard(boardId: string): Promise<void>
  setChildPhoto(blob: Blob | null): Promise<void>
  reloadAll(): Promise<void>
}

type Store = AppState & AppActions & {
  readonly activeBoard: Board | null
  cardsOf(boardId: string | null): Card[]
}

const StoreContext = createContext<Store | null>(null)

const INITIAL: AppState = { ready: false, settings: DEFAULT_SETTINGS, boards: [], cards: [] }

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL)
  // Latest settings, readable from async actions without waiting for a re-render.
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS)
  useLayoutEffect(() => {
    settingsRef.current = state.settings
  }, [state.settings])

  const reloadAll = useCallback(async () => {
    const [settings, boards, cards] = await Promise.all([repo.loadSettings(), repo.listBoards(), repo.listCards()])
    releaseAllMedia()
    setState({ ready: true, settings, boards, cards })
  }, [])

  useEffect(() => {
    reloadAll().then(
      // Tidying the usage log waits until the board is showing, so it never slows the first load.
      () => repo.pruneTaps().catch((error: unknown) => console.warn('[vajeha] could not prune the usage log', error)),
      (error: unknown) => {
        console.error('[vajeha] could not open local storage', error)
        // Older app, newer data: keep the loading screen and fetch the new version. Never show setup
        // over a family's existing cards.
        if (error instanceof DOMException && error.name === 'VersionError') {
          void recoverFromNewerData()
          return
        }
        setState((s) => ({ ...s, ready: true }))
      },
    )
  }, [reloadAll])

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    const next: Settings = { ...settingsRef.current, ...patch }
    settingsRef.current = next
    setState((s) => ({ ...s, settings: next }))
    await repo.saveSettings(next)
  }, [])

  const setPin = useCallback(
    async (pin: string) => {
      const salt = newSalt()
      await updateSettings({ pinSalt: salt, pinHash: await hashPin(pin, salt) })
    },
    [updateSettings],
  )

  const completeOnboarding = useCallback(
    async ({ childName, useStarter, pin }: OnboardingInput) => {
      const now = Date.now()
      const board = createFirstBoard(now)
      const cards = useStarter ? createStarterCards(board.id, now) : []
      await repo.saveBoard(board)
      await repo.saveCards(cards)
      const salt = newSalt()
      const settings: Settings = {
        ...settingsRef.current,
        childName: childName.trim(),
        activeBoardId: board.id,
        pinSalt: salt,
        pinHash: await hashPin(pin, salt),
      }
      await repo.saveSettings(settings)
      settingsRef.current = settings
      setState((s) => ({ ...s, settings, boards: [board], cards }))
      void repo.requestPersistentStorage()
      return board.id
    },
    [],
  )

  const finishOnboarding = useCallback(() => updateSettings({ onboarded: true }), [updateSettings])

  const saveCardDraft = useCallback(
    async (input: CardDraft) => {
      // The card may have been moved while the editor was open: keep its latest position.
      const latest = input.base ? state.cards.find((c) => c.id === input.base?.id) : undefined
      const draft = latest ? { ...input, base: latest } : input
      const siblings = state.cards.filter((c) => c.boardId === draft.boardId && c.id !== draft.base?.id)
      const plan = planSave(draft, nextOrder(siblings), Date.now())
      try {
        for (const w of plan.writes) await repo.putMedia(w.kind, w.blob, w.id)
        await repo.saveCards([plan.card])
      } catch (error) {
        // Nothing points at the new photo or recordings yet: remove them so a failed save (e.g. a
        // full device) leaves no orphans behind, then let the editor show the error.
        await repo.deleteMedia(plan.writes.map((w) => w.id)).catch((cleanup: unknown) =>
          console.warn('[vajeha] could not tidy up after a failed save', cleanup),
        )
        throw error
      }
      await repo.deleteMedia(plan.deletes)
      plan.deletes.forEach((id) => voicePlayer.forget(id))
      releaseMedia(plan.deletes)
      setState((s) => {
        const exists = s.cards.some((c) => c.id === plan.card.id)
        return {
          ...s,
          cards: exists ? s.cards.map((c) => (c.id === plan.card.id ? plan.card : c)) : [...s.cards, plan.card],
        }
      })
      return plan.card
    },
    [state.cards],
  )

  const removeCard = useCallback(async (card: Card) => {
    await repo.deleteCard(card)
    const ids = repo.mediaIdsOf(card)
    ids.forEach((id) => voicePlayer.forget(id))
    releaseMedia(ids)
    setState((s) => ({ ...s, cards: s.cards.filter((c) => c.id !== card.id) }))
  }, [])

  const reorderCards = useCallback(
    async (boardId: string, fromId: string, toId: string) => {
      const boardCards = sortByOrder(state.cards.filter((c) => c.boardId === boardId))
      const from = boardCards.findIndex((c) => c.id === fromId)
      const to = boardCards.findIndex((c) => c.id === toId)
      if (from < 0 || to < 0 || from === to) return
      const { all, changed } = renumber(move(boardCards, from, to), Date.now())
      const byId = new Map(all.map((c) => [c.id, c]))
      setState((s) => ({ ...s, cards: s.cards.map((c) => byId.get(c.id) ?? c) }))
      await repo.saveCards(changed)
    },
    [state.cards],
  )

  const resetCardSizes = useCallback(
    async (boardId: string) => {
      const now = Date.now()
      const changed = state.cards
        .filter((c) => c.boardId === boardId && sizeOf(c) !== DEFAULT_CARD_SIZE)
        .map((c) => ({ ...c, size: DEFAULT_CARD_SIZE, updatedAt: now }))
      if (changed.length === 0) return
      const byId = new Map(changed.map((c) => [c.id, c]))
      setState((s) => ({ ...s, cards: s.cards.map((c) => byId.get(c.id) ?? c) }))
      await repo.saveCards(changed)
    },
    [state.cards],
  )

  // Fire and forget: the child's tap must never wait on (or fail because of) the log.
  const logTap = useCallback((card: Card, lang: Lang) => {
    if (!settingsRef.current.usageLog) return
    repo
      .logTap({ cardId: card.id, boardId: card.boardId, lang, at: Date.now() })
      .catch((error: unknown) => console.warn('[vajeha] could not log a tap', error))
  }, [])

  const addBoard = useCallback(async () => {
    const board: Board = {
      id: newId(),
      name: { en: 'New board', fa: 'تابلوی جدید' },
      order: state.boards.reduce((m, b) => Math.max(m, b.order), -1) + 1,
      createdAt: Date.now(),
    }
    await repo.saveBoard(board)
    setState((s) => ({ ...s, boards: [...s.boards, board] }))
    return board
  }, [state.boards])

  const renameBoard = useCallback(async (board: Board, name: Record<Lang, string>) => {
    const next: Board = { ...board, name }
    await repo.saveBoard(next)
    setState((s) => ({ ...s, boards: s.boards.map((b) => (b.id === board.id ? next : b)) }))
  }, [])

  const removeBoard = useCallback(
    async (boardId: string) => {
      if (state.boards.length <= 1) return
      const owned = state.cards.filter((c) => c.boardId === boardId)
      await repo.deleteBoard(boardId)
      releaseMedia(owned.flatMap(repo.mediaIdsOf))
      const remaining = state.boards.filter((b) => b.id !== boardId)
      setState((s) => ({
        ...s,
        boards: remaining,
        cards: s.cards.filter((c) => c.boardId !== boardId),
      }))
      if (state.settings.activeBoardId === boardId) await updateSettings({ activeBoardId: remaining[0]?.id ?? null })
    },
    [state.boards, state.cards, state.settings.activeBoardId, updateSettings],
  )

  const setChildPhoto = useCallback(
    async (blob: Blob | null) => {
      const previous = state.settings.childPhotoId
      const record = blob ? await repo.putMedia('image', blob) : null
      await updateSettings({ childPhotoId: record?.id ?? null })
      if (previous) {
        await repo.deleteMedia([previous])
        releaseMedia([previous])
      }
    },
    [state.settings.childPhotoId, updateSettings],
  )

  const value = useMemo<Store>(() => {
    const activeBoard =
      state.boards.find((b) => b.id === state.settings.activeBoardId) ?? state.boards[0] ?? null
    return {
      ...state,
      activeBoard,
      cardsOf: (boardId) => sortByOrder(state.cards.filter((c) => c.boardId === boardId)),
      updateSettings,
      completeOnboarding,
      finishOnboarding,
      setPin,
      saveCardDraft,
      removeCard,
      reorderCards,
      resetCardSizes,
      logTap,
      addBoard,
      renameBoard,
      removeBoard,
      setChildPhoto,
      reloadAll,
    }
  }, [
    state,
    updateSettings,
    completeOnboarding,
    finishOnboarding,
    setPin,
    saveCardDraft,
    removeCard,
    reorderCards,
    resetCardSizes,
    logTap,
    addBoard,
    renameBoard,
    removeBoard,
    setChildPhoto,
    reloadAll,
  ])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside AppStoreProvider')
  return ctx
}
