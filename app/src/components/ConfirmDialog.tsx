import { useEffect, useRef } from 'react'
import { useModal } from '../lib/modal'

export interface ConfirmAction {
  readonly label: string
  readonly onClick: () => void
  readonly tone?: 'primary' | 'danger' | 'ghost'
}

interface ConfirmDialogProps {
  readonly title: string
  readonly body?: string
  readonly actions: readonly ConfirmAction[]
  readonly onDismiss: () => void
}

/** In-app replacement for window.confirm: follows the app language, direction and design. */
export function ConfirmDialog({ title, body, actions, onDismiss }: ConfirmDialogProps) {
  const dialog = useModal<HTMLDivElement>()
  const firstButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    firstButton.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  return (
    <div
      ref={dialog}
      className="overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => e.target === e.currentTarget && onDismiss()}
    >
      <div className="panel confirm-panel">
        <h2 id="confirm-title">{title}</h2>
        {body ? <p className="hint">{body}</p> : null}
        <div className="confirm-actions">
          {actions.map((a, i) => (
            <button
              key={a.label}
              ref={i === 0 ? firstButton : undefined}
              type="button"
              className={`btn ${a.tone === 'danger' ? 'btn-danger' : a.tone === 'ghost' ? 'btn-ghost' : 'btn-primary'}`}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
