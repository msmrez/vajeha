import { useState, useSyncExternalStore } from 'react'
import { useI18n } from '../i18n/I18nProvider'
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from '../pwa'
import { Icon } from './Icon'

const DISMISS_KEY = 'vajeha.installDismissedAt'
const REMIND_AFTER_MS = 7 * 24 * 60 * 60 * 1000

function recentlyDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    return Date.now() - at < REMIND_AFTER_MS
  } catch {
    return false
  }
}

/** Parent-mode banner: installing keeps Safari from clearing the board and opens it full screen. */
export function InstallPrompt() {
  const { t } = useI18n()
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false)
  const [hidden, setHidden] = useState(recentlyDismissed)
  const ios = isIos()

  if (hidden || isStandalone() || (!ios && !canPrompt)) return null

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    } catch {
      /* private mode: just hide for now */
    }
    setHidden(true)
  }

  return (
    <aside className="install" aria-labelledby="install-title">
      <div className="install-text">
        <h2 id="install-title">{t('installTitle')}</h2>
        <p>{t('installBody')}</p>
        {ios && !canPrompt ? (
          <p className="install-steps">
            <ShareGlyph />
            <span>{t('installIos')}</span>
          </p>
        ) : null}
      </div>
      <div className="install-actions">
        {canPrompt ? (
          <button type="button" className="btn btn-primary" onClick={() => void promptInstall()}>
            <Icon name="plus" />
            <span>{t('installAction')}</span>
          </button>
        ) : null}
        <button type="button" className="btn btn-ghost" onClick={dismiss}>
          {t('installLater')}
        </button>
      </div>
    </aside>
  )
}

/** The iOS share icon, drawn so parents recognise the button they need. */
function ShareGlyph() {
  return (
    <svg className="share-glyph" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
    </svg>
  )
}
