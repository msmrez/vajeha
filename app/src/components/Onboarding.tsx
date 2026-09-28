import { useState } from 'react'
import type { Lang } from '../data/types'
import { useI18n } from '../i18n/I18nProvider'
import { STRINGS } from '../i18n/strings'
import { useStore } from '../state/AppStore'
import { CardFace } from './CardFace'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { ParentCorner } from './ParentCorner'
import { PinPad } from './PinPad'
import { Segmented } from './Segmented'

type Step = 'welcome' | 'things' | 'corner' | 'pin' | 'confirm'

/** Welcome → what to start with → how to open parent mode → parent PIN. Then the first card, then the board. */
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
        <header className="onb-bar">
          <p className="onb-brand" translate="no">
            <Logo size={40} />
            <span lang="fa">واژه‌ها</span>
            <span lang="en" className="onb-brand-latin">Vajeha</span>
          </p>
          <Segmented<Lang>
            label={t('language')}
            value={lang}
            options={[
              { value: 'fa', label: STRINGS.fa.languageName, lang: 'fa' },
              { value: 'en', label: STRINGS.en.languageName, lang: 'en' },
            ]}
            onChange={(language) => void store.updateSettings({ language })}
          />
        </header>

        <main className="onb-welcome-main">
          <BoardPreview />
          <div className="onb-welcome-text">
            <h1 className="onb-title">{t('onbWelcomeTitle')}</h1>
            <p className="onb-body">{t('onbWelcomeBody')}</p>
            <ul className="onb-points">
              <li>
                <span className="onb-point-icon" aria-hidden="true">
                  <Icon name="image" />
                </span>
                <span>
                  <strong>{t('onbPoint1Title')}</strong>
                  <span>{t('onbPoint1Body')}</span>
                </span>
              </li>
              <li>
                <span className="onb-point-icon" aria-hidden="true">
                  <Icon name="mic" />
                </span>
                <span>
                  <strong>{t('onbPoint2Title')}</strong>
                  <span>{t('onbPoint2Body')}</span>
                </span>
              </li>
              <li>
                <span className="onb-point-icon" aria-hidden="true">
                  <Icon name="lock" />
                </span>
                <span>
                  <strong>{t('onbPoint3Title')}</strong>
                  <span>{t('onbPoint3Body')}</span>
                </span>
              </li>
            </ul>
          </div>
        </main>

        <footer className="onb-welcome-foot">
          <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => setStep('things')}>
            {t('onbStart')}
          </button>
          <p className="onb-foot-note">{t('onbTakesMinute')}</p>
        </footer>
      </div>
    )
  }

  if (step === 'things') {
    return (
      <form
        className="onb"
        onSubmit={(e) => {
          e.preventDefault()
          setStep('corner')
        }}
      >
        <div className="onb-scroll">
          <OnbBack onBack={() => setStep('welcome')} />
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

  if (step === 'corner') {
    return <CornerIntro onBack={() => setStep('things')} onContinue={() => setStep('pin')} />
  }

  if (step === 'pin') {
    return (
      <div className="onb onb-pin">
        <OnbBack onBack={() => setStep('corner')} />
        <PinPad
          key="first"
          title={t('onbPinTitle')}
          subtitle={t('onbPinBody')}
          error={pinError}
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
      <OnbBack onBack={() => setStep('pin')} />
      <PinPad
        key="confirm"
        title={t('onbPinConfirm')}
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

/** Shows the parent the small circle on the child's board, and lets them practise the 2-second hold. */
function CornerIntro({ onBack, onContinue }: { onBack: () => void; onContinue: () => void }) {
  const { t } = useI18n()
  const [practised, setPractised] = useState(false)
  return (
    <div className="onb">
      <div className="onb-scroll">
        <OnbBack onBack={onBack} />
        <p className="onb-step">{t('onbCornerEyebrow')}</p>
        <h1 className="onb-title">{t('onbCornerTitle')}</h1>
        <p className="onb-body">{t('onbCornerBody')}</p>
        <div className="corner-demo" data-done={practised || undefined}>
          <div className="corner-demo-top">
            <ParentCorner onUnlockRequest={() => setPractised(true)} />
          </div>
          <div className="corner-demo-grid" aria-hidden="true">
            <i data-tone="sky">💧</i>
            <i data-tone="saffron">🍲</i>
            <i data-tone="rose">👩</i>
            <i data-tone="pistachio">👍</i>
            <i data-tone="lavender">🧸</i>
            <i data-tone="firouzeh">🌳</i>
          </div>
          <p className="corner-demo-hint" role="status">
            {practised ? t('onbCornerDone') : t('onbCornerTry')}
          </p>
        </div>
      </div>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onContinue}>
        {t('onbContinue')}
      </button>
    </div>
  )
}

/** Returns to the previous setup step; what the parent already entered is kept. */
function OnbBack({ onBack }: { onBack: () => void }) {
  const { t } = useI18n()
  return (
    <div className="onb-back">
      <button type="button" className="btn btn-ghost" onClick={onBack}>
        <Icon name="back" />
        <span>{t('back')}</span>
      </button>
    </div>
  )
}

const PREVIEW = [
  { en: 'Water', fa: 'آب', emoji: '💧', tone: 'sky' },
  { en: 'Mom', fa: 'مامان', emoji: '👩', tone: 'rose' },
  { en: 'Play', fa: 'بازی', emoji: '🧸', tone: 'lavender' },
] as const

/** Three real board cards, the middle one "speaking": the product in one picture. */
function BoardPreview() {
  const { lang } = useI18n()
  return (
    <div className="onb-preview" aria-hidden="true">
      {PREVIEW.map((c, i) => (
        <div key={c.en} className="card card-static onb-preview-card" data-playing={i === 1 || undefined}>
          <span className="sound-rings">
            <i />
            <i />
          </span>
          <CardFace
            imageId={null}
            placeholder={{ emoji: c.emoji, tone: c.tone }}
            label={c[lang]}
            labelLang={lang}
            showLabel
          />
        </div>
      ))}
    </div>
  )
}
