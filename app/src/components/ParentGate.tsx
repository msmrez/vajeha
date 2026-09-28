import { useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'
import { useModal } from '../lib/modal'
import { verifyPin } from '../lib/pin'
import { useStore } from '../state/AppStore'
import { PinPad } from './PinPad'

type Stage = 'enter' | 'reset' | 'new'

/** PIN check before parent mode, with a reading-based reset a young child cannot trigger by accident. */
export function ParentGate({ onUnlock, onCancel }: { onUnlock: () => void; onCancel: () => void }) {
  const { t } = useI18n()
  const { settings, setPin } = useStore()
  const [stage, setStage] = useState<Stage>('enter')
  const [error, setError] = useState<string | null>(null)
  const [word, setWord] = useState('')
  const dialog = useModal<HTMLDivElement>()

  if (stage === 'reset') {
    const matches = word.trim().toUpperCase() === t('pinResetWord').toUpperCase()
    return (
      <div ref={dialog} className="overlay" role="dialog" aria-modal="true" aria-labelledby="reset-title">
        <form
          className="panel reset-panel"
          onSubmit={(e) => {
            e.preventDefault()
            if (matches) setStage('new')
          }}
        >
          <h2 id="reset-title">{t('pinResetTitle')}</h2>
          <p>{t('pinResetBody')}</p>
          <input
            className="field"
            aria-labelledby="reset-title"
            spellCheck={false}
            value={word}
            onChange={(e) => setWord(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
          />
          <div className="row-end">
            <button type="button" className="btn btn-ghost" onClick={() => setStage('enter')}>
              {t('cancel')}
            </button>
            <button type="submit" className="btn btn-primary" disabled={!matches}>
              {t('pinResetAction')}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div ref={dialog} className="overlay" role="dialog" aria-modal="true" aria-label={t('pinTitle')}>
      <div className="panel pin-panel">
        {stage === 'enter' ? (
          <PinPad
            title={t('pinTitle')}
            error={error}
            onCancel={onCancel}
            onComplete={async (pin) => {
              const ok = await verifyPin(pin, settings.pinSalt, settings.pinHash)
              if (ok) onUnlock()
              else setError(t('pinWrong'))
              return ok
            }}
            footer={
              <button type="button" className="link-btn" onClick={() => setStage('reset')}>
                {t('pinForgot')}
              </button>
            }
          />
        ) : (
          <PinPad
            title={t('newPin')}
            onCancel={onCancel}
            onComplete={async (pin) => {
              await setPin(pin)
              onUnlock()
              return true
            }}
          />
        )}
      </div>
    </div>
  )
}
