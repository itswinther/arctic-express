// Forest -> /wow seam: the forest's last frame, held on screen across the route change until /wow has drawn its tree,
// then crossfaded away. Module-owned (appended to document.body), so it outlives the forest route's unmount.
import { addAfterEffect } from '@react-three/fiber'

const FADE_MS = 350
/** Whatever happens on /wow, the freeze frame never stays longer than this. */
const SAFETY_MS = 3000

let overlay: HTMLCanvasElement | null = null
let safety = 0
let pending: { canvas: HTMLCanvasElement; done: (ok: boolean) => void } | null = null
let hooked = false

function remove(el: HTMLCanvasElement) {
  el.remove()
  if (overlay === el) overlay = null
}

/** Copy `canvas` right after its next render (same task, so the drawing buffer is still intact) into a fixed
 *  full-screen overlay. Resolves false if the copy could not be made. */
export function freezeCanvas(canvas: HTMLCanvasElement): Promise<boolean> {
  if (!hooked) {
    hooked = true
    addAfterEffect(() => {
      const p = pending
      if (!p) return
      pending = null
      p.done(copy(p.canvas))
    })
  }
  return new Promise((done) => {
    pending?.done(false)
    pending = { canvas, done }
    // No frame within 200 ms (tab hidden, loop stopped): go without the freeze.
    window.setTimeout(() => pending?.canvas === canvas && (pending.done(false), (pending = null)), 200)
  })
}

function copy(src: HTMLCanvasElement): boolean {
  try {
    if (overlay) remove(overlay)
    const el = document.createElement('canvas')
    el.width = src.width
    el.height = src.height
    const ctx = el.getContext('2d')
    if (!ctx) return false
    ctx.drawImage(src, 0, 0)
    const r = src.getBoundingClientRect()
    Object.assign(el.style, {
      position: 'fixed',
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      zIndex: '1000',
      pointerEvents: 'none',
      opacity: '1',
      transition: `opacity ${FADE_MS}ms ease`,
    })
    el.setAttribute('aria-hidden', 'true')
    el.dataset.seamFreeze = ''
    document.body.appendChild(el)
    overlay = el
    clearTimeout(safety)
    safety = window.setTimeout(() => releaseFreeze(true), SAFETY_MS)
    return true
  } catch {
    return false
  }
}

export const hasFreeze = () => !!overlay

/** /wow drew its first tree frame: crossfade the freeze frame away (or drop it at once). */
export function releaseFreeze(instant = false) {
  const el = overlay
  if (!el) return
  overlay = null
  clearTimeout(safety)
  if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) return remove(el)
  el.style.opacity = '0'
  window.setTimeout(() => remove(el), FADE_MS + 50)
}
