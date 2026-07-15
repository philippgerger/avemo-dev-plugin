import { effectScope, watch } from 'vue'
import type { OverlayContext } from './types'
import { useSettingsStore } from '@/stores/settings'
import { HOST_ID } from '@/lib/host'

function inspectable(node: Element | null): node is Element {
  if (!node) return false
  const t = node.tagName
  if (t === 'HTML' || t === 'BODY') return false
  if (node.id === HOST_ID || node.closest(`#${HOST_ID}`)) return false
  return true
}

/**
 * Grid "pick a container" mode. While store.tools.gridSnap is on, hovering
 * highlights the element under the cursor and a click snaps the column grid to
 * its box (store.snapColumnsToRect, which also exits the mode).
 */
export function createGridSnap(ctx: OverlayContext): { destroy(): void } {
  const { doc, overlayLayer } = ctx
  const store = useSettingsStore()

  let listening = false
  let prevCursor = ''
  let box: HTMLDivElement | null = null
  let mx = 0
  let my = 0
  let raf = 0

  function ensureBox(): HTMLDivElement {
    if (!box) {
      box = doc.createElement('div')
      box.className = 'avemo-measure__box'
      box.style.display = 'none'
      overlayLayer.appendChild(box)
    }
    return box
  }

  // Batch the getBoundingClientRect read + style writes into one rAF frame, the
  // same way measure/inspector do — a raw mousemove can fire >100×/sec, and
  // reading layout then writing on each event stutters on heavy DOMs.
  const onMove = (e: MouseEvent): void => {
    mx = e.clientX
    my = e.clientY
    if (!raf) raf = requestAnimationFrame(draw)
  }

  function draw(): void {
    raf = 0
    const b = ensureBox()
    const node = doc.elementFromPoint(mx, my)
    if (!inspectable(node)) {
      b.style.display = 'none'
      return
    }
    const r = node.getBoundingClientRect()
    b.style.display = 'block'
    b.style.left = `${r.left}px`
    b.style.top = `${r.top}px`
    b.style.width = `${r.width}px`
    b.style.height = `${r.height}px`
  }

  const onClick = (e: MouseEvent): void => {
    const node = doc.elementFromPoint(e.clientX, e.clientY)
    if (!inspectable(node)) return
    e.preventDefault()
    e.stopPropagation()
    store.snapColumnsToRect(node.getBoundingClientRect())
  }

  function attach(): void {
    if (listening) return
    listening = true
    prevCursor = doc.documentElement.style.cursor
    doc.documentElement.style.cursor = 'crosshair'
    doc.addEventListener('mousemove', onMove, { passive: true })
    doc.addEventListener('click', onClick, { capture: true })
  }

  function detach(): void {
    if (!listening) return
    listening = false
    doc.documentElement.style.cursor = prevCursor
    doc.removeEventListener('mousemove', onMove)
    doc.removeEventListener('click', onClick, { capture: true })
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    if (box) box.style.display = 'none'
  }

  const scope = effectScope(true)
  scope.run(() => {
    watch(
      () => store.tools.gridSnap,
      (on) => (on ? attach() : detach()),
      { immediate: true },
    )
  })

  return {
    destroy() {
      scope.stop()
      detach()
      box?.remove()
      box = null
    },
  }
}
