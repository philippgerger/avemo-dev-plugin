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
 * Measure tool. While store.tools.measure is on: click an element to anchor it
 * (solid box), then hover another element to see the horizontal + vertical gaps
 * to the anchor drawn as redline connectors with px labels. Click the anchor
 * again to clear it.
 */
export function createMeasure(ctx: OverlayContext): { destroy(): void } {
  const { doc, overlayLayer } = ctx
  const win = doc.defaultView ?? window
  const store = useSettingsStore()

  let listening = false
  let rafId: number | null = null
  let mx = 0
  let my = 0
  let anchor: Element | null = null

  const mk = (cls: string): HTMLDivElement => {
    const el = doc.createElement('div')
    el.className = cls
    el.style.display = 'none'
    overlayLayer.appendChild(el)
    return el
  }
  const anchorBox = mk('avemo-measure__box is-anchor')
  const targetBox = mk('avemo-measure__box')
  const lineH = mk('avemo-measure__line')
  const lineV = mk('avemo-measure__line')
  const labelH = mk('avemo-measure__label')
  const labelV = mk('avemo-measure__label')
  const all = [anchorBox, targetBox, lineH, lineV, labelH, labelV]

  const hide = (...els: HTMLElement[]): void => {
    for (const e of els) e.style.display = 'none'
  }
  const posBox = (el: HTMLElement, r: DOMRect): void => {
    el.style.display = 'block'
    el.style.left = `${r.left}px`
    el.style.top = `${r.top}px`
    el.style.width = `${r.width}px`
    el.style.height = `${r.height}px`
  }
  const placeLabel = (el: HTMLElement, cx: number, cy: number, text: string): void => {
    el.textContent = text
    el.style.display = 'block'
    el.style.left = `${cx - el.offsetWidth / 2}px`
    el.style.top = `${cy - el.offsetHeight / 2}px`
  }

  function draw(): void {
    // Anchor box (drop a stale anchor).
    if (anchor && anchor.isConnected) {
      posBox(anchorBox, anchor.getBoundingClientRect())
    } else {
      anchor = null
      hide(anchorBox)
    }

    const hovered = doc.elementFromPoint(mx, my)
    if (!inspectable(hovered) || hovered === anchor) {
      hide(targetBox, lineH, lineV, labelH, labelV)
      return
    }
    const t = hovered.getBoundingClientRect()
    posBox(targetBox, t)

    if (!anchor) {
      hide(lineH, lineV, labelH, labelV)
      return
    }
    const a = anchor.getBoundingClientRect()

    // Horizontal gap between the nearest facing vertical edges.
    if (t.left >= a.right || t.right <= a.left) {
      const x1 = t.left >= a.right ? a.right : t.right
      const x2 = t.left >= a.right ? t.left : a.left
      const y = t.top + t.height / 2
      const w = Math.abs(x2 - x1)
      lineH.style.display = 'block'
      lineH.style.left = `${Math.min(x1, x2)}px`
      lineH.style.top = `${y}px`
      lineH.style.width = `${w}px`
      lineH.style.height = '1px'
      placeLabel(labelH, (x1 + x2) / 2, y - 9, `${Math.round(w)}`)
    } else {
      hide(lineH, labelH)
    }

    // Vertical gap between the nearest facing horizontal edges.
    if (t.top >= a.bottom || t.bottom <= a.top) {
      const y1 = t.top >= a.bottom ? a.bottom : t.bottom
      const y2 = t.top >= a.bottom ? t.top : a.top
      const x = t.left + t.width / 2
      const h = Math.abs(y2 - y1)
      lineV.style.display = 'block'
      lineV.style.left = `${x}px`
      lineV.style.top = `${Math.min(y1, y2)}px`
      lineV.style.width = '1px'
      lineV.style.height = `${h}px`
      placeLabel(labelV, x + 12, (y1 + y2) / 2, `${Math.round(h)}`)
    } else {
      hide(lineV, labelV)
    }
  }

  function schedule(): void {
    if (rafId !== null) return
    rafId = win.requestAnimationFrame(() => {
      rafId = null
      draw()
    })
  }

  const onMove = (e: MouseEvent): void => {
    mx = e.clientX
    my = e.clientY
    schedule()
  }
  const onReflow = (): void => schedule()
  const onClick = (e: MouseEvent): void => {
    const node = doc.elementFromPoint(e.clientX, e.clientY)
    if (!inspectable(node)) return
    e.preventDefault()
    e.stopPropagation()
    anchor = anchor === node ? null : node
    schedule()
  }

  function attach(): void {
    if (listening) return
    listening = true
    doc.addEventListener('mousemove', onMove, { passive: true })
    doc.addEventListener('click', onClick, { capture: true })
    doc.addEventListener('scroll', onReflow, { capture: true, passive: true })
    win.addEventListener('resize', onReflow, { passive: true })
  }
  function detach(): void {
    if (!listening) return
    listening = false
    doc.removeEventListener('mousemove', onMove)
    doc.removeEventListener('click', onClick, { capture: true })
    doc.removeEventListener('scroll', onReflow, { capture: true })
    win.removeEventListener('resize', onReflow)
    if (rafId !== null) {
      win.cancelAnimationFrame(rafId)
      rafId = null
    }
    anchor = null
    hide(...all)
  }

  const scope = effectScope(true)
  scope.run(() => {
    watch(
      () => store.tools.measure,
      (on) => (on ? attach() : detach()),
      { immediate: true },
    )
  })

  return {
    destroy() {
      scope.stop()
      detach()
      for (const el of all) el.remove()
    },
  }
}
