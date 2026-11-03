import { useEffect, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'
import { PIN_LENGTH } from '../lib/pin'
import { Icon } from './Icon'

interface PinPadProps {
  readonly title: string
  readonly subtitle?: string
  readonly error?: string | null
  /** Called with the full PIN. Return false to shake and clear. */
  readonly onComplete: (pin: string) => Promise<boolean> | boolean
  readonly onCancel?: () => void
  readonly footer?: React.ReactNode
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

export function PinPad({ title, subtitle, error, onComplete, onCancel, footer }: PinPadProps) {
  const { t, num } = useI18n()
  const [pin, setPin] = useState('')
  const [shake, setShake] = useState(false)
  const [busy, setBusy] = useState(false)

  const press = (digit: string) => {
    if (busy || pin.length >= PIN_LENGTH) return
    const next = pin + digit
    setPin(next)
    if (next.length === PIN_LENGTH) {
      setBusy(true)
      // A check that throws counts as a wrong PIN, so the pad never stays frozen. (The executor runs now.)
      void new Promise<boolean>((resolve) => resolve(onComplete(next)))
        .catch((error: unknown) => {
          console.warn('[vajeha] PIN check failed', error)
          return false
        })
        .then((ok) => {
          setBusy(false)
          if (!ok) {
            setShake(true)
            window.setTimeout(() => setShake(false), 420)
          }
          setPin('')
        })
    }
  }

  const erase = () => setPin((p) => p.slice(0, -1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9۰-۹]$/.test(e.key)) {
        const code = e.key.charCodeAt(0)
        press(code >= 0x06f0 ? String(code - 0x06f0) : e.key)
      } else if (e.key === 'Backspace') erase()
      else if (e.key === 'Escape') onCancel?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="pin">
      {onCancel ? (
        <button type="button" className="icon-btn pin-close" onClick={onCancel} aria-label={t('cancel')}>
          <Icon name="close" />
        </button>
      ) : null}
      <h2 className="pin-title">{title}</h2>
      {subtitle ? <p className="pin-sub">{subtitle}</p> : null}
      {/* Dots fill left to right in both languages, like the keypad and the digits themselves. */}
      <div className="pin-dots" dir="ltr" data-shake={shake || undefined} aria-hidden="true">
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span key={i} data-on={i < pin.length || undefined} />
        ))}
      </div>
      {/* The dots say nothing to a screen reader, so it hears how many digits are in instead. */}
      <p className="sr-only" aria-live="polite">
        {t('pinProgress', { n: num(pin.length), total: num(PIN_LENGTH) })}
      </p>
      <p className="pin-error" role="alert">
        {error ?? ' '}
      </p>
      {/* Keypads keep phone order in both directions. */}
      <div className="pin-keys" dir="ltr">
        {KEYS.map((k) => (
          <button key={k} type="button" className="pin-key" onClick={() => press(k)}>
            {num(k)}
          </button>
        ))}
        <span />
        <button type="button" className="pin-key" onClick={() => press('0')}>
          {num('0')}
        </button>
        <button type="button" className="pin-key pin-key-muted" onClick={erase} aria-label={t('deleteDigit')}>
          <Icon name="backspace" />
        </button>
      </div>
      {footer}
    </div>
  )
}
