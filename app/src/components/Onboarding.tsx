import { useState } from 'react'
import type { Lang } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { STRINGS } from '../i18n/strings'
import { useStore } from '../state/AppStore'
import { Logo } from './Logo'
import { PinPad } from './PinPad'
import { Segmented } from './Segmented'

type Step = 'welcome' | 'things' | 'pin' | 'confirm'

/** Welcome → what to start with → parent PIN. Then the first card, then the board. */
export function Onboarding({ onBoardReady }: { onBoardReady: (useStarter: boolean) => void }) {
  const { t, lang } = useI18n()
  const store = useStore()
  const [step, setStep] = useState<Step>('welcome')
  const [childName, setChildName] = useState('')
  const [useStarter, setUseStarter] = useState(true)
  const [firstPin, setFirstPin] = useState('')
  const [pinError, setPinError] = useState<string | null>(null)

  if (step === 'welcome') {
    return (
      <div className="onb onb-welcome">
        <div className="onb-lang">
          <Segmented<Lang>
            label={t('language')}
            value={lang}
            options={[
              { value: 'en', label: STRINGS.en.languageName, lang: 'en' },
              { value: 'fa', label: STRINGS.fa.languageName, lang: 'fa' },
            ]}
            onChange={(language) => void store.updateSettings({ language })}
          />
        </div>
        <div className="onb-hero">
          <Logo size={88} />
          <p className="wordmark" translate="no">
            <span lang="fa">واژه‌ها</span>
            <span lang="en">Vajeha</span>
          </p>
          <h1 className="onb-title">{t('onbWelcomeTitle')}</h1>
          <p className="onb-body">{t('onbWelcomeBody')}</p>
        </div>
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setStep('things')}>
          {t('onbStart')}
        </button>
      </div>
    )
  }

  if (step === 'things') {
    return (
      <form
        className="onb"
        onSubmit={(e) => {
          e.preventDefault()
          setStep('pin')
        }}
      >
        <div className="onb-scroll">
          <h1 className="onb-title">{t('onbThingsTitle')}</h1>
          <p className="onb-body">{t('onbThingsBody')}</p>
          <label className="field-label">
            <span>
              {t('onbChildName')} <em className="optional">{t('onbChildNameHint')}</em>
            </span>
            <input
              className="field"
              dir="auto"
              value={childName}
              maxLength={40}
              onChange={(e) => setChildName(e.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="choice-list" role="radiogroup">
            <button
              type="button"
              role="radio"
              aria-checked={useStarter}
              className="choice"
              onClick={() => setUseStarter(true)}
            >
              <span className="choice-art" aria-hidden="true">
                <i data-tone="sky">💧</i>
                <i data-tone="rose">👩</i>
                <i data-tone="firouzeh">🙋</i>
              </span>
              <span className="choice-text">
                <strong>{t('onbStarterTitle')}</strong>
                <span>{t('onbStarterBody')}</span>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!useStarter}
              className="choice"
              onClick={() => setUseStarter(false)}
            >
              <span className="choice-art choice-art-empty" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="choice-text">
                <strong>{t('onbEmptyTitle')}</strong>
                <span>{t('onbEmptyBody')}</span>
              </span>
            </button>
          </div>
        </div>
        <button type="submit" className="btn btn-primary btn-lg btn-block">
          {t('onbContinue')}
        </button>
      </form>
    )
  }

  if (step === 'pin') {
    return (
      <div className="onb onb-pin">
        <PinPad
          key="first"
          title={t('onbPinTitle')}
          subtitle={t('onbPinBody')}
          error={pinError}
          onCancel={() => setStep('things')}
          onComplete={(pin) => {
            setFirstPin(pin)
            setPinError(null)
            setStep('confirm')
            return true
          }}
        />
      </div>
    )
  }

  return (
    <div className="onb onb-pin">
      <PinPad
        key="confirm"
        title={t('onbPinConfirm')}
        onCancel={() => setStep('pin')}
        onComplete={async (pin) => {
          if (pin !== firstPin) {
            setPinError(t('onbPinMismatch'))
            setStep('pin')
            return false
          }
          await store.completeOnboarding({ childName, useStarter, pin })
          onBoardReady(useStarter)
          return true
        }}
      />
    </div>
  )
}
