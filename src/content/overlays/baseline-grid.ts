import type { Overlay, OverlayContext } from './types'
import type { BaselineGridConfig } from '@/lib/types'
import { toRgba } from '@/lib/color'
import { resolveScrollTop } from './scroll-util'

/**
 * Baseline grid: horizontal rhythm lines painted every `step` px via a repeating
 * linear gradient. The root is viewport-fixed; when `scrolls` is on we shift the
 * gradient by the active scroller's offset so the lines track page content. A
 * capture-phase document listener catches nested app-shell scrollers too (their
 * scroll events don't bubble to window).
 */
export function createBaselineGrid(ctx: OverlayContext): Overlay<BaselineGridConfig> {
  const root = ctx.doc.createElement('div')
  root.className = 'avemo-baseline'
  ctx.overlayLayer.appendChild(root)

  const win = ctx.doc.defaultView ?? window
  let cfg: BaselineGridConfig | null = null
  let scrollBound = false

  const onScroll = (e: Event): void => {
    if (!cfg?.scrolls) return
    const y = resolveScrollTop(ctx.doc, win, e.target)
    if (y != null) root.style.backgroundPositionY = `${-y}px`
  }

  function bindScroll(on: boolean): void {
    if (on && !scrollBound) {
      ctx.doc.addEventListener('scroll', onScroll, { capture: true, passive: true })
      scrollBound = true
    } else if (!on && scrollBound) {
      ctx.doc.removeEventListener('scroll', onScroll, { capture: true })
      scrollBound = false
    }
  }

  function update(next: BaselineGridConfig): void {
    cfg = next
    if (!next.enabled) {
      root.style.display = 'none'
      bindScroll(false)
      return
    }
    root.style.display = 'block'

    // Guard against a zero/negative period (would collapse the gradient).
    const step = Math.max(1, next.step)
    const line = toRgba(next.color, next.opacity)

    // A `thickness`-px line, then transparent up to the next `step` boundary.
    root.style.background =
      `repeating-linear-gradient(to bottom, ${line} 0, ${line} ${next.thickness}px, ` +
      `transparent ${next.thickness}px, transparent ${step}px)`

    if (next.scrolls) {
      const y = resolveScrollTop(ctx.doc, win, null) ?? 0
      root.style.backgroundPositionY = `${-y}px`
    } else {
      root.style.backgroundPositionY = '0px'
    }
    bindScroll(next.scrolls)
  }

  function destroy(): void {
    bindScroll(false)
    root.remove()
  }

  return { update, destroy }
}
