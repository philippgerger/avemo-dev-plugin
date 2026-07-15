import { effectScope, watch } from 'vue'
import type { OverlayContext } from './types'
import type { Guide } from '@/lib/types'
import { useSettingsStore } from '@/stores/settings'

const RULER = 20 // px bar thickness (matches .avemo-ruler in panel.css)

/**
 * Rulers + draggable guides. Driven by store.config.rulers. Drag from a ruler bar
 * to create a guide; drag a guide back onto its ruler (or double-click) to remove
 * it; an optional crosshair + coordinate readout follows the cursor.
 */
export function createRulers(ctx: OverlayContext): { destroy(): void } {
  const { doc, overlayLayer } = ctx
  const win = doc.defaultView ?? window
  const store = useSettingsStore()

  let built = false
  let topBar: HTMLDivElement | null = null
  let leftBar: HTMLDivElement | null = null
  let corner: HTMLDivElement | null = null
  let chX: HTMLDivElement | null = null
  let chY: HTMLDivElement | null = null
  let coord: HTMLDivElement | null = null
  const guideEls = new Map<string, { el: HTMLDivElement; label: HTMLDivElement }>()
  let drag: { id: string; axis: 'x' | 'y' } | null = null

  const el = (cls: string): HTMLDivElement => {
    const d = doc.createElement('div')
    d.className = cls
    overlayLayer.appendChild(d)
    return d
  }

  function applyColor(): void {
    overlayLayer.style.setProperty('--ruler-accent', store.config.rulers.color)
  }

  function drawTicks(): void {
    if (!topBar || !leftBar) return
    topBar.textContent = ''
    leftBar.textContent = ''
    const w = win.innerWidth
    const h = win.innerHeight
    for (let x = 0; x <= w; x += 10) {
      const major = x % 100 === 0
      const t = doc.createElement('div')
      t.className = 'avemo-ruler__tick'
      t.style.left = `${x}px`
      t.style.bottom = '0'
      t.style.width = '1px'
      t.style.height = major ? '8px' : '4px'
      topBar.appendChild(t)
      if (major && x > 0) {
        const l = doc.createElement('div')
        l.className = 'avemo-ruler__label'
        l.textContent = `${x}`
        l.style.left = `${x + 2}px`
        l.style.top = '2px'
        topBar.appendChild(l)
      }
    }
    for (let y = 0; y <= h; y += 10) {
      const major = y % 100 === 0
      const t = doc.createElement('div')
      t.className = 'avemo-ruler__tick'
      t.style.top = `${y}px`
      t.style.right = '0'
      t.style.height = '1px'
      t.style.width = major ? '8px' : '4px'
      leftBar.appendChild(t)
      if (major && y > 0) {
        const l = doc.createElement('div')
        l.className = 'avemo-ruler__label'
        l.textContent = `${y}`
        l.style.top = `${y + 2}px`
        l.style.left = '2px'
        leftBar.appendChild(l)
      }
    }
  }

  const onResize = (): void => drawTicks()

  const onCrosshair = (e: MouseEvent): void => {
    if (!chX || !chY || !coord) return
    if (!store.config.rulers.showCrosshair) {
      chX.style.display = 'none'
      chY.style.display = 'none'
      coord.style.display = 'none'
      return
    }
    chX.style.display = 'block'
    chX.style.left = `${e.clientX}px`
    chY.style.display = 'block'
    chY.style.top = `${e.clientY}px`
    coord.style.display = 'block'
    coord.textContent = `${e.clientX}  ${e.clientY}`
    coord.style.left = `${Math.min(e.clientX + 12, win.innerWidth - coord.offsetWidth - 4)}px`
    coord.style.top = `${Math.min(e.clientY + 12, win.innerHeight - coord.offsetHeight - 4)}px`
  }

  function positionGuide(rec: { el: HTMLDivElement; label: HTMLDivElement }, g: Guide): void {
    if (g.axis === 'x') {
      rec.el.style.left = `${g.pos}px`
      rec.label.style.left = `${g.pos + 3}px`
      rec.label.style.top = `${RULER + 2}px`
    } else {
      rec.el.style.top = `${g.pos}px`
      rec.label.style.top = `${g.pos + 2}px`
      rec.label.style.left = `${RULER + 3}px`
    }
    rec.label.textContent = `${g.pos}`
  }

  function renderGuides(): void {
    const guides = store.config.rulers.guides
    const ids = new Set(guides.map((g) => g.id))
    for (const [id, rec] of guideEls) {
      if (!ids.has(id)) {
        rec.el.remove()
        rec.label.remove()
        guideEls.delete(id)
      }
    }
    for (const g of guides) {
      let rec = guideEls.get(g.id)
      if (!rec) {
        const gEl = el(`avemo-guide avemo-guide--${g.axis}`)
        gEl.addEventListener('pointerdown', (e) => startDrag(g.id, g.axis, e))
        gEl.addEventListener('dblclick', () => store.removeGuide(g.id))
        rec = { el: gEl, label: el('avemo-guide__label') }
        guideEls.set(g.id, rec)
      }
      positionGuide(rec, g)
    }
  }

  function startCreate(axis: 'x' | 'y', e: PointerEvent): void {
    e.preventDefault()
    const id = store.addGuide(axis, axis === 'x' ? e.clientX : e.clientY)
    startDrag(id, axis, e)
  }

  function startDrag(id: string, axis: 'x' | 'y', e: PointerEvent): void {
    e.preventDefault()
    drag = { id, axis }
    win.addEventListener('pointermove', onDrag, { passive: true })
    win.addEventListener('pointerup', onDrop, { passive: true })
  }
  const onDrag = (e: PointerEvent): void => {
    if (!drag) return
    // Position the dragged guide's element directly during the drag. Going through
    // store.updateGuide on every pointermove would mutate the deep-watched guides
    // array and re-run renderGuides() (rebuilding *every* guide) plus a debounced
    // persist on each frame — visibly janky with several guides on the page. We
    // commit the final position to the store once, on drop.
    const rec = guideEls.get(drag.id)
    if (rec) positionGuide(rec, { id: drag.id, axis: drag.axis, pos: Math.round(drag.axis === 'x' ? e.clientX : e.clientY) })
  }
  const onDrop = (e: PointerEvent): void => {
    if (!drag) return
    const { id, axis } = drag
    endDrag()
    const pos = axis === 'x' ? e.clientX : e.clientY
    if (pos < RULER) store.removeGuide(id) // dropped back on the ruler → delete
    else store.updateGuide(id, pos) // single persist for the whole drag
  }
  function endDrag(): void {
    if (!drag) return
    win.removeEventListener('pointermove', onDrag)
    win.removeEventListener('pointerup', onDrop)
    drag = null
  }

  function build(): void {
    if (built) return
    built = true
    topBar = el('avemo-ruler avemo-ruler--top')
    leftBar = el('avemo-ruler avemo-ruler--left')
    corner = el('avemo-ruler-corner')
    topBar.style.pointerEvents = 'auto'
    leftBar.style.pointerEvents = 'auto'
    // Dragging DOWN from the top ruler pulls a horizontal guide (varies in y);
    // dragging RIGHT from the left ruler pulls a vertical guide (varies in x).
    topBar.addEventListener('pointerdown', (e) => startCreate('y', e))
    leftBar.addEventListener('pointerdown', (e) => startCreate('x', e))
    chX = el('avemo-crosshair-x')
    chY = el('avemo-crosshair-y')
    coord = el('avemo-coord')
    chX.style.display = 'none'
    chY.style.display = 'none'
    coord.style.display = 'none'
    doc.addEventListener('mousemove', onCrosshair, { passive: true })
    win.addEventListener('resize', onResize, { passive: true })
    applyColor()
    drawTicks()
    renderGuides()
  }

  function teardown(): void {
    if (!built) return
    built = false
    doc.removeEventListener('mousemove', onCrosshair)
    win.removeEventListener('resize', onResize)
    endDrag()
    for (const { el: g, label } of guideEls.values()) {
      g.remove()
      label.remove()
    }
    guideEls.clear()
    for (const n of [topBar, leftBar, corner, chX, chY, coord]) n?.remove()
    topBar = leftBar = corner = chX = chY = coord = null
  }

  const scope = effectScope(true)
  scope.run(() => {
    watch(
      () => store.config.rulers.enabled,
      (on) => (on ? build() : teardown()),
      { immediate: true },
    )
    watch(() => store.config.rulers.color, () => built && applyColor())
    watch(() => store.config.rulers.guides, () => built && renderGuides(), { deep: true })
  })

  return {
    destroy() {
      scope.stop()
      teardown()
    },
  }
}
