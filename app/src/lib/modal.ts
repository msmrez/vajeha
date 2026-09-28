import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

/**
 * Makes everything outside `dialog` inert (not focusable, not clickable, hidden from screen readers),
 * so keyboard and switch users stay inside the dialog, and the covered board can't be reached behind
 * it. Returns a function that undoes exactly what it changed, so dialogs can nest.
 */
export function inertOutside(dialog: HTMLElement): () => void {
  const changed: HTMLElement[] = []
  let node: HTMLElement = dialog
  while (node.parentElement && node !== document.body) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue
      if (sibling.tagName === 'SCRIPT' || sibling.tagName === 'STYLE') continue
      sibling.inert = true
      changed.push(sibling)
    }
    node = node.parentElement
  }
  return () => changed.forEach((el) => (el.inert = false))
}

/**
 * For an overlay dialog: moves focus into it, keeps focus inside while it is open, and gives focus
 * back to whatever had it (e.g. the button that opened it) when it closes.
 */
export function useModal<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const restore = inertOutside(dialog)
    if (!dialog.contains(document.activeElement)) dialog.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => {
      restore()
      if (previous?.isConnected) previous.focus()
    }
  }, [])
  return ref
}
