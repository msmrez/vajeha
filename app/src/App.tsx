import { useCallback, useEffect, useState } from 'react'
import type { Card } from './data/types'
import { I18nProvider, useI18n } from './i18n/I18nProvider'
import { AppStoreProvider, useStore } from './state/AppStore'
import { voicePlayer } from './audio/player'
import { setUpdateSafe } from './pwa'
import { requestPersistentStorage } from './data/repo'
import { CardEditor } from './components/CardEditor'
import { ChildBoard } from './components/ChildBoard'
import { Onboarding } from './components/Onboarding'
import { ParentGate } from './components/ParentGate'
import { ParentHome } from './components/ParentHome'
import { SettingsScreen } from './components/SettingsScreen'
import { StarterVoices } from './components/StarterVoices'
import { UsageScreen } from './components/UsageScreen'

type View =
  | { name: 'child' }
  | { name: 'gate'; then: 'parent' | 'addCard' }
  | { name: 'parent' }
  | { name: 'settings' }
  | { name: 'usage' }
  | { name: 'editor'; card: Card | null; from: 'parent' | 'onboarding' }

/** Parent mode locks itself again after a few quiet minutes. */
const PARENT_IDLE_MS = 5 * 60 * 1000

function useIdleLock(active: boolean, onIdle: () => void) {
  useEffect(() => {
    if (!active) return
    let timer = window.setTimeout(onIdle, PARENT_IDLE_MS)
    const reset = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(onIdle, PARENT_IDLE_MS)
    }
    const events = ['pointerdown', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, reset))
    return () => {
      window.clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, reset))
    }
  }, [active, onIdle])
}

function HowToOpenTip({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  return (
    <div className="tip" role="status">
      <span className="tip-arrow" aria-hidden="true" />
      <p>{t('onbHowToOpen')}</p>
      <button type="button" className="btn btn-primary" onClick={onClose}>
        {t('gotIt')}
      </button>
    </div>
  )
}

function Shell() {
  const { t } = useI18n()
  const store = useStore()
  const [view, setView] = useState<View>({ name: 'child' })
  const [showTip, setShowTip] = useState(false)
  const inParent = view.name === 'parent' || view.name === 'settings' || view.name === 'usage' || view.name === 'editor'
  const lock = useCallback(() => setView({ name: 'child' }), [])
  // An unsaved card would be lost by locking, so the lock waits until it is saved or discarded.
  const [editorDirty, setEditorDirty] = useState(false)
  useIdleLock(inParent && store.settings.onboarded && !(view.name === 'editor' && editorDirty), lock)
  // A new version may take over only while the child's board is showing (never mid-edit or during setup).
  const updateSafe = store.ready && store.settings.onboarded && view.name === 'child'
  useEffect(() => setUpdateSafe(updateSafe), [updateSafe])
  // Asked again each time Parent Mode opens: browsers often refuse until the app is installed or used a
  // lot, and Firefox may show a prompt, which the parent should see, never the child.
  useEffect(() => {
    if (view.name === 'parent') void requestPersistentStorage()
  }, [view.name])

  if (!store.ready) return <div className="boot" aria-busy="true" />

  const boardId = store.activeBoard?.id ?? null

  // Onboarding: welcome → start → PIN → first card → board. Every new board starts empty.
  if (!store.settings.onboarded) {
    // A board already exists if the app was closed right after the PIN step.
    if ((view.name === 'editor' || store.boards.length > 0) && boardId) {
      const finish = () => {
        void store.finishOnboarding()
        setShowTip(true)
        setView({ name: 'child' })
      }
      // Only a setup from before example words were removed can resume here with cards: let it record them.
      if (store.cardsOf(boardId).length > 0) return <StarterVoices boardId={boardId} onDone={finish} />
      return (
        <CardEditor
          card={null}
          boardId={boardId}
          title={t('onbFirstCardTitle')}
          closeLabel={t('onbSkip')}
          onClose={finish}
        />
      )
    }
    return <Onboarding onBoardReady={() => setView({ name: 'editor', card: null, from: 'onboarding' })} />
  }

  const exitToChild = () => {
    voicePlayer.stop()
    setView({ name: 'child' })
  }

  return (
    <>
      {view.name === 'child' || view.name === 'gate' ? (
        <ChildBoard
          onOpenParent={() => setView({ name: 'gate', then: 'parent' })}
          onAddFirstCard={() => setView({ name: 'gate', then: 'addCard' })}
        />
      ) : null}

      {view.name === 'gate' ? (
        <ParentGate
          onCancel={() => setView({ name: 'child' })}
          onUnlock={() =>
            setView(view.then === 'addCard' ? { name: 'editor', card: null, from: 'parent' } : { name: 'parent' })
          }
        />
      ) : null}

      {view.name === 'parent' ? (
        <ParentHome
          onExit={exitToChild}
          onSettings={() => setView({ name: 'settings' })}
          onUsage={() => setView({ name: 'usage' })}
          onAdd={() => setView({ name: 'editor', card: null, from: 'parent' })}
          onEdit={(card) => setView({ name: 'editor', card, from: 'parent' })}
        />
      ) : null}

      {view.name === 'settings' ? <SettingsScreen onBack={() => setView({ name: 'parent' })} /> : null}

      {view.name === 'usage' ? <UsageScreen onBack={() => setView({ name: 'parent' })} /> : null}

      {view.name === 'editor' && boardId ? (
        <CardEditor
          key={view.card?.id ?? 'new'}
          card={view.card}
          boardId={boardId}
          onClose={() => setView({ name: 'parent' })}
          onDirtyChange={setEditorDirty}
        />
      ) : null}

      {showTip && view.name === 'child' ? <HowToOpenTip onClose={() => setShowTip(false)} /> : null}
    </>
  )
}

function WithLanguage() {
  const { settings } = useStore()
  return (
    <I18nProvider lang={settings.language}>
      <Shell />
    </I18nProvider>
  )
}

export default function App() {
  return (
    <AppStoreProvider>
      <WithLanguage />
    </AppStoreProvider>
  )
}
