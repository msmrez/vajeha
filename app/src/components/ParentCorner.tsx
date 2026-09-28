import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n/I18nProvider'
import { HALO_SIZE, haloPosition } from '../lib/halo'

const HOLD_MS = 2000
/** The progress ring is drawn just outside the fingertip (radius 50px) so the parent can watch it fill. */
const HALO_C = HALO_SIZE / 2
const HALO_R = 50
const RING = 2 * Math.PI * HALO_R

/** A quiet dot in the corner. Only a deliberate 2-second hold opens the parent PIN. */
export function ParentCorner({ onUnlockRequest }: { onUnlockRequest: () => void }) {
  const { t } = useI18n()
  const [progress, setProgress] = useState(0)
  const [halo, setHalo] = useState<{ left: number; top: number } | null>(null)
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

  /** Starts the hold; the ring is placed around the button wherever it is now (finger or keyboard). */
  const begin = (button: HTMLElement) => {
    if (frame.current !== null) return
    setHalo(haloPosition(button.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight }))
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
        begin(e.currentTarget)
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) begin(e.currentTarget)
      }}
      onKeyUp={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg className="pc-mark" viewBox="0 0 40 40" aria-hidden="true">
        <circle className="pc-dot" cx="20" cy="20" r="8" />
      </svg>
      {progress > 0 ? (
        <svg className="pc-halo" viewBox={`0 0 ${HALO_SIZE} ${HALO_SIZE}`} aria-hidden="true" style={halo ?? undefined}>
          <circle className="pc-track" cx={HALO_C} cy={HALO_C} r={HALO_R} />
          <circle
            className="pc-fill"
            cx={HALO_C}
            cy={HALO_C}
            r={HALO_R}
            strokeDasharray={RING}
            strokeDashoffset={RING * (1 - progress)}
          />
        </svg>
      ) : null}
    </button>
  )
}
