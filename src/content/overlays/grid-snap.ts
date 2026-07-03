import { effectScope, watch } from 'vue'
import type { OverlayContext } from './types'
import { useSettingsStore } from '@/stores/settings'

const HOST_ID = 'avemo-dev-root'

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

  function ensureBox(): HTMLDivElement {
    if (!box) {
      box = doc.createElement('div')
      box.className = 'avemo-measure__box'
      box.style.display = 'none'
      overlayLayer.appendChild(box)
    }
    return box
  }

  const onMove = (e: MouseEvent): void => {
    const node = doc.elementFromPoint(e.clientX, e.clientY)
    const b = ensureBox()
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
