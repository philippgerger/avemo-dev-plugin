import type { InspectorConfig } from '@/lib/types'
import { rgbToHex } from '@/lib/color'
import type { Overlay, OverlayContext } from './types'

// Kept in sync with overlay-root.ts's HOST_ID. Points hit-tested inside our own
// panel resolve to this host element, so we treat it (and anything under it) as
// non-inspectable — which conveniently stops us inspecting "through" the panel.
const HOST_ID = 'avemo-dev-root'

// Box-model band tints (fixed, independent of the accent color).
const MARGIN_COLOR = 'rgba(246, 178, 107, 0.38)' // orange
const PADDING_COLOR = 'rgba(120, 224, 196, 0.42)' // teal

interface Bands {
  mt: number; mr: number; mb: number; ml: number
  pt: number; pr: number; pb: number; pl: number
  bt: number; br: number; bb: number; bl: number
}

// ── pure helpers ──────────────────────────────────────────────────────────

/** First family from a computed `font-family`, with surrounding quotes stripped. */
function familyName(fontFamily: string): string {
  const first = fontFamily.split(',')[0]?.trim() ?? ''
  return first.replace(/^['"]|['"]$/g, '')
}

/** Compact "t r b l" box-side string; collapses to "0" when every side is 0. */
function boxSides(t: number, r: number, b: number, l: number): string {
  const sides = [t, r, b, l].map((n) => Math.round(n))
  return sides.every((n) => n === 0) ? '0' : sides.join(' ')
}

/** True for colors that shouldn't get a swatch row (fully transparent). */
function isTransparent(color: string): boolean {
  const s = color.replace(/\s+/g, '').toLowerCase()
  return s === '' || s === 'transparent' || s === 'rgba(0,0,0,0)'
}

/**
 * VisBug / DevTools-style hover readout. Draws a highlight box, optional
 * margin/padding rings, a dimension pill and a detail tooltip into the shadow
 * overlay layer.
 *
 * Split into two phases for performance: a CONTENT phase (getComputedStyle +
 * tooltip DOM rebuild) runs only when the hovered node or config changes, and a
 * cheap GEOMETRY phase (reposition from a cached box model) runs every frame. So
 * jittering the cursor over one 100-class Tailwind element, or scrolling, no
 * longer rebuilds 100+ chip nodes per frame.
 */
export function createInspector(ctx: OverlayContext): Overlay<InspectorConfig> {
  const { doc, overlayLayer } = ctx
  const win = doc.defaultView ?? window

  let cfg: InspectorConfig | null = null
  let listening = false
  let rafId: number | null = null
  // Latest cursor position (client/viewport coords) — the point we hit-test.
  let mouseX = 0
  let mouseY = 0

  // Content-phase memo: skip the expensive rebuild while node + signature hold.
  let lastNode: Element | null = null
  let lastSig = ''
  let bands: Bands = { mt: 0, mr: 0, mb: 0, ml: 0, pt: 0, pr: 0, pb: 0, pl: 0, bt: 0, br: 0, bb: 0, bl: 0 }

  // Visual nodes: created once on first enable, restyled every frame.
  let box: HTMLDivElement | null = null
  let marginRing: HTMLDivElement | null = null
  let padRing: HTMLDivElement | null = null
  let dim: HTMLDivElement | null = null
  let tip: HTMLDivElement | null = null

  function makeEl(cls: string): HTMLDivElement {
    const el = doc.createElement('div')
    el.className = cls
    el.style.display = 'none'
    overlayLayer.appendChild(el)
    return el
  }

  function ensureDom(): void {
    if (box) return
    box = makeEl('avemo-insp__box')
    marginRing = makeEl('avemo-insp__margin')
    padRing = makeEl('avemo-insp__pad')
    dim = makeEl('avemo-insp__dim')
    tip = makeEl('avemo-insp__tip')
  }

  function hideAll(): void {
    for (const el of [box, marginRing, padRing, dim, tip]) {
      if (el) el.style.display = 'none'
    }
    // Force a content rebuild next time we show something.
    lastNode = null
  }

  // A `.avemo-insp__tip-row` with a label span and an (initially empty) <b>.
  function makeRow(label: string): HTMLDivElement {
    const row = doc.createElement('div')
    row.className = 'avemo-insp__tip-row'
    const l = doc.createElement('span')
    l.textContent = label
    const b = doc.createElement('b')
    row.append(l, b)
    return row
  }

  // A tip row whose value is a color swatch followed by its hex string.
  function makeSwatchRow(label: string, color: string): HTMLDivElement {
    const row = makeRow(label)
    const value = row.lastElementChild as HTMLElement
    const swatch = doc.createElement('span')
    swatch.className = 'avemo-insp__tip-swatch'
    swatch.style.background = color
    value.append(swatch, doc.createTextNode(rgbToHex(color)))
    return row
  }

  function isInspectable(node: Element | null): node is Element {
    if (!node) return false
    const tag = node.tagName
    if (tag === 'HTML' || tag === 'BODY') return false
    if (node.id === HOST_ID) return false
    if (node.closest(`#${HOST_ID}`)) return false
    return true
  }

  // Content signature: everything that changes the tooltip DOM / box model.
  function sigFor(node: Element, c: InspectorConfig): string {
    return [
      c.showSize, c.showBoxModel, c.showTypography, c.showColors, c.showAllClasses, c.accentColor,
      node.tagName, node.id, Array.from(node.classList).join(' '),
    ].join('|')
  }

  // ── CONTENT phase — runs only on node/config change ──
  function renderContent(node: Element, c: InspectorConfig): void {
    const boxEl = box, marginEl = marginRing, padEl = padRing, dimEl = dim, tipEl = tip
    if (!boxEl || !marginEl || !padEl || !dimEl || !tipEl) return

    const cs = win.getComputedStyle(node)
    const rect = node.getBoundingClientRect()
    const accent = c.accentColor

    bands = {
      mt: parseFloat(cs.marginTop) || 0,
      mr: parseFloat(cs.marginRight) || 0,
      mb: parseFloat(cs.marginBottom) || 0,
      ml: parseFloat(cs.marginLeft) || 0,
      pt: parseFloat(cs.paddingTop) || 0,
      pr: parseFloat(cs.paddingRight) || 0,
      pb: parseFloat(cs.paddingBottom) || 0,
      pl: parseFloat(cs.paddingLeft) || 0,
      bt: parseFloat(cs.borderTopWidth) || 0,
      br: parseFloat(cs.borderRightWidth) || 0,
      bb: parseFloat(cs.borderBottomWidth) || 0,
      bl: parseFloat(cs.borderLeftWidth) || 0,
    }

    boxEl.style.setProperty('--insp-accent', accent)
    dimEl.style.setProperty('--insp-accent', accent)
    tipEl.style.setProperty('--insp-accent', accent)

    // Ring border widths + colors are per-node (positions are set every frame).
    marginEl.style.borderStyle = 'solid'
    marginEl.style.borderTopWidth = `${bands.mt}px`
    marginEl.style.borderRightWidth = `${bands.mr}px`
    marginEl.style.borderBottomWidth = `${bands.mb}px`
    marginEl.style.borderLeftWidth = `${bands.ml}px`
    marginEl.style.borderColor = MARGIN_COLOR
    padEl.style.borderStyle = 'solid'
    padEl.style.borderTopWidth = `${bands.pt}px`
    padEl.style.borderRightWidth = `${bands.pr}px`
    padEl.style.borderBottomWidth = `${bands.pb}px`
    padEl.style.borderLeftWidth = `${bands.pl}px`
    padEl.style.borderColor = PADDING_COLOR

    if (c.showSize) dimEl.textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`

    // Tooltip
    tipEl.textContent = ''
    const idSel = node.id ? `#${node.id}` : ''
    const classes = Array.from(node.classList)
    const firstClass = classes.length && !c.showAllClasses ? `.${classes[0]}` : ''
    const tag = doc.createElement('div')
    tag.className = 'avemo-insp__tip-tag'
    tag.textContent = `${node.tagName.toLowerCase()}${idSel}${firstClass}`
    tipEl.appendChild(tag)

    if (c.showAllClasses && classes.length) {
      const wrap = doc.createElement('div')
      wrap.className = 'avemo-insp__tip-classes'
      for (const cls of classes) {
        const chip = doc.createElement('span')
        chip.className = 'avemo-insp__tip-chip'
        chip.textContent = cls
        wrap.appendChild(chip)
      }
      tipEl.appendChild(wrap)
    }

    const rows: HTMLElement[] = []
    if (c.showSize) {
      const row = makeRow('size')
      ;(row.lastElementChild as HTMLElement).textContent = `${Math.round(rect.width)} × ${Math.round(rect.height)}`
      rows.push(row)
    }
    if (c.showBoxModel) {
      const pad = makeRow('padding')
      ;(pad.lastElementChild as HTMLElement).textContent = boxSides(bands.pt, bands.pr, bands.pb, bands.pl)
      rows.push(pad)
      const mar = makeRow('margin')
      ;(mar.lastElementChild as HTMLElement).textContent = boxSides(bands.mt, bands.mr, bands.mb, bands.ml)
      rows.push(mar)
    }
    if (c.showTypography) {
      const font = makeRow('font')
      ;(font.lastElementChild as HTMLElement).textContent =
        `${familyName(cs.fontFamily)} ${cs.fontSize}/${cs.lineHeight}`
      rows.push(font)
      const weight = makeRow('weight')
      ;(weight.lastElementChild as HTMLElement).textContent = cs.fontWeight
      rows.push(weight)
    }
    if (c.showColors) {
      rows.push(makeSwatchRow('color', cs.color))
      if (!isTransparent(cs.backgroundColor)) {
        rows.push(makeSwatchRow('background', cs.backgroundColor))
      }
    }

    if (rows.length) {
      const sep = doc.createElement('div')
      sep.className = 'avemo-insp__tip-sep'
      tipEl.appendChild(sep)
      for (const row of rows) tipEl.appendChild(row)
    }
  }

  // ── GEOMETRY phase — runs every frame (cheap: no getComputedStyle/rebuild) ──
  function renderGeometry(node: Element, c: InspectorConfig): void {
    const boxEl = box, marginEl = marginRing, padEl = padRing, dimEl = dim, tipEl = tip
    if (!boxEl || !marginEl || !padEl || !dimEl || !tipEl) return

    const rect = node.getBoundingClientRect()
    const { mt, mr, mb, ml, bt, br, bb } = bands
    const bl = bands.bl

    // highlight box (border box)
    boxEl.style.display = 'block'
    boxEl.style.left = `${rect.left}px`
    boxEl.style.top = `${rect.top}px`
    boxEl.style.width = `${rect.width}px`
    boxEl.style.height = `${rect.height}px`

    // margin + padding rings (positions only; widths/colors set in content phase)
    if (c.showBoxModel) {
      marginEl.style.display = 'block'
      marginEl.style.left = `${rect.left - ml}px`
      marginEl.style.top = `${rect.top - mt}px`
      marginEl.style.width = `${rect.width + ml + mr}px`
      marginEl.style.height = `${rect.height + mt + mb}px`

      padEl.style.display = 'block'
      padEl.style.left = `${rect.left + bl}px`
      padEl.style.top = `${rect.top + bt}px`
      padEl.style.width = `${rect.width - bl - br}px`
      padEl.style.height = `${rect.height - bt - bb}px`
    } else {
      marginEl.style.display = 'none'
      padEl.style.display = 'none'
    }

    // dimension pill (above the box, flips below when near the top)
    if (c.showSize) {
      dimEl.style.display = 'block'
      const gap = 4
      let dimTop = rect.top - dimEl.offsetHeight - gap
      if (dimTop < 2) dimTop = rect.bottom + gap
      dimEl.style.left = `${rect.left}px`
      dimEl.style.top = `${dimTop}px`
    } else {
      dimEl.style.display = 'none'
    }

    // tooltip near the cursor, flipping at the viewport edges to stay on-screen
    tipEl.style.display = 'block'
    const offset = 14
    const tw = tipEl.offsetWidth
    const th = tipEl.offsetHeight
    let tx = mouseX + offset
    let ty = mouseY + offset
    if (tx + tw > win.innerWidth - 4) tx = mouseX - offset - tw
    if (ty + th > win.innerHeight - 4) ty = mouseY - offset - th
    tipEl.style.left = `${Math.max(4, tx)}px`
    tipEl.style.top = `${Math.max(4, ty)}px`
  }

  function draw(): void {
    if (!cfg || !cfg.enabled) {
      hideAll()
      return
    }
    const node = doc.elementFromPoint(mouseX, mouseY)
    if (!isInspectable(node)) {
      hideAll()
      return
    }
    ensureDom()
    const c = cfg
    const sig = sigFor(node, c)
    if (node !== lastNode || sig !== lastSig) {
      renderContent(node, c)
      lastNode = node
      lastSig = sig
    }
    renderGeometry(node, c)
  }

  function scheduleDraw(): void {
    if (rafId !== null) return
    rafId = win.requestAnimationFrame(() => {
      rafId = null
      draw()
    })
  }

  const onMove = (e: MouseEvent): void => {
    mouseX = e.clientX
    mouseY = e.clientY
    scheduleDraw()
  }
  // Scroll/resize don't move the cursor but do change viewport-relative rects.
  const onReflow = (): void => scheduleDraw()

  function attach(): void {
    if (listening) return
    listening = true
    doc.addEventListener('mousemove', onMove, { passive: true })
    // Capture so we catch scrolls from any nested scroll container, not just root.
    doc.addEventListener('scroll', onReflow, { capture: true, passive: true })
    win.addEventListener('resize', onReflow, { passive: true })
  }

  function detach(): void {
    if (!listening) return
    listening = false
    doc.removeEventListener('mousemove', onMove)
    doc.removeEventListener('scroll', onReflow, { capture: true })
    win.removeEventListener('resize', onReflow)
    if (rafId !== null) {
      win.cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  return {
    update(config) {
      cfg = config
      if (config.enabled) {
        // Config change may alter the tooltip — force a content rebuild next draw.
        lastNode = null
        attach()
        scheduleDraw()
      } else {
        detach()
        hideAll()
      }
    },
    destroy() {
      detach()
      for (const el of [box, marginRing, padRing, dim, tip]) el?.remove()
      box = marginRing = padRing = dim = tip = null
      lastNode = null
    },
  }
}
