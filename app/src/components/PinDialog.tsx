import type { ReactNode } from 'react'
import { useModal } from '../lib/modal'

/** The PIN pad as a dialog over the current screen; keyboard focus stays inside until it closes. */
export function PinDialog({ label, children }: { label: string; children: ReactNode }) {
  const dialog = useModal<HTMLDivElement>()
  return (
    <div ref={dialog} className="overlay" role="dialog" aria-modal="true" aria-label={label}>
      <div className="panel pin-panel">{children}</div>
    </div>
  )
}
