import { afterEach, describe, expect, test } from 'vitest'
import { inertOutside } from '../src/lib/modal'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('dialogs keep focus inside', () => {
  test('everything outside the dialog becomes inert, and is restored when it closes', () => {
    document.body.innerHTML = `
      <div id="root">
        <main id="board"><button>Water</button></main>
        <div id="dialog"><button>1</button></div>
      </div>
      <aside id="other"></aside>`
    const dialog = document.getElementById('dialog')!
    const restore = inertOutside(dialog)
    expect(document.getElementById('board')!.inert).toBe(true)
    expect(document.getElementById('other')!.inert).toBe(true)
    expect(dialog.inert).toBeFalsy()
    expect(document.getElementById('root')!.inert).toBeFalsy()
    restore()
    expect(document.getElementById('board')!.inert).toBe(false)
    expect(document.getElementById('other')!.inert).toBe(false)
  })

  test('a dialog inside a dialog leaves what the outer one made inert alone', () => {
    document.body.innerHTML = `
      <div id="root">
        <main id="board"></main>
        <div id="outer"><section id="form"></section><div id="inner"></div></div>
      </div>`
    const restoreOuter = inertOutside(document.getElementById('outer')!)
    const restoreInner = inertOutside(document.getElementById('inner')!)
    expect(document.getElementById('form')!.inert).toBe(true)
    restoreInner()
    expect(document.getElementById('form')!.inert).toBe(false)
    expect(document.getElementById('board')!.inert).toBe(true)
    restoreOuter()
    expect(document.getElementById('board')!.inert).toBe(false)
  })
})
