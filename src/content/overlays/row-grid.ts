import type { Overlay, OverlayContext } from './types'
import type { RowGridConfig } from '@/lib/types'
import { toRgba } from '@/lib/color'
import { resolveScrollTop } from './scroll-util'

/**
 * Row grid: horizontal bands (`height` tall) separated by `gutter`, shifted down
 * by `offset`. Painted with a repeating linear gradient. The root is viewport-
 * fixed; when `scrolls` is on the bands track the active scroller (window OR a
 * nested app-shell scroller, via a capture-phase document listener).
 */
export function createRowGrid(ctx: OverlayContext): Overlay<RowGridConfig> {
  const root = ctx.doc.createElement('div')
  root.className = 'avemo-rows'
  ctx.overlayLayer.appendChild(root)

  const win = ctx.doc.defaultView ?? window
  let cfg: RowGridConfig | null = null
  let scrollBound = false

  const positionFor = (c: RowGridConfig, scrollY: number): number => c.offset - scrollY

  const onScroll = (e: Event): void => {
    if (!cfg?.scrolls) return
    const y = resolveScrollTop(ctx.doc, win, e.target)
    if (y != null) root.style.backgroundPositionY = `${positionFor(cfg, y)}px`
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

  function update(next: RowGridConfig): void {
    cfg = next
    if (!next.enabled) {
      root.style.display = 'none'
      bindScroll(false)
      return
    }
    root.style.display = 'block'

    // Guard against a zero/negative band height (would collapse the gradient).
    const height = Math.max(1, next.height)
    const period = height + Math.max(0, next.gutter)
    const band = toRgba(next.color, next.opacity)

    // A `height`-px band, then transparent gutter up to the next band boundary.
    root.style.background =
      `repeating-linear-gradient(to bottom, ${band} 0, ${band} ${height}px, ` +
      `transparent ${height}px, transparent ${period}px)`

    const y = next.scrolls ? resolveScrollTop(ctx.doc, win, null) ?? 0 : 0
    root.style.backgroundPositionY = `${positionFor(next, y)}px`
    bindScroll(next.scrolls)
  }

  function destroy(): void {
    bindScroll(false)
    root.remove()
  }

  return { update, destroy }
}
