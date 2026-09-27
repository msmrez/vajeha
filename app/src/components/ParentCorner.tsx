import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'

const HOLD_MS = 2000
const RING = 2 * Math.PI * 17

/** A quiet dot in the corner. Only a deliberate 2-second hold opens the parent PIN. */
export function ParentCorner({ onUnlockRequest }: { onUnlockRequest: () => void }) {
  const { t } = useI18n()
  const [progress, setProgress] = useState(0)
  const frame = useRef<number | null>(null)
  const startedAt = useRef(0)

  const cancel = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    frame.current = null
    setProgress(0)
  }

  const tick = () => {
    const p = Math.min(1, (performance.now() - startedAt.current) / HOLD_MS)
    setProgress(p)
    if (p >= 1) {
      frame.current = null
      setProgress(0)
      onUnlockRequest()
      return
    }
    frame.current = requestAnimationFrame(tick)
  }

  const begin = () => {
    if (frame.current !== null) return
    startedAt.current = performance.now()
    frame.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => cancel(), [])

  return (
    <button
      type="button"
      className="parent-corner"
      aria-label={t('parentCornerLabel')}
      data-holding={progress > 0 || undefined}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        begin()
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) begin()
      }}
      onKeyUp={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle className="pc-track" cx="20" cy="20" r="17" />
        <circle
          className="pc-fill"
          cx="20"
          cy="20"
          r="17"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - progress)}
        />
        <circle className="pc-dot" cx="20" cy="20" r="5" />
      </svg>
    </button>
  )
}
