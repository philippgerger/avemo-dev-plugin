import type { Overlay, OverlayContext } from './types'
import type { ColumnGridConfig } from '@/lib/types'
import { gridBlockStyle, resolveColumns } from '@/lib/grid-math'
import { toRgba } from '@/lib/color'

/**
 * Figma-style column grid, anchored to the viewport. Tinted column tracks are
 * laid out with CSS grid; the grid's column-gap forms the transparent gutters
 * (mirrors avemostudio's DebugGrid). Column divs are only rebuilt when the
 * resolved count changes — otherwise we just restyle the existing tracks.
 */
export function createColumnGrid(ctx: OverlayContext): Overlay<ColumnGridConfig> {
  const root = ctx.doc.createElement('div')
  root.className = 'avemo-grid'

  const cols = ctx.doc.createElement('div')
  cols.className = 'avemo-grid__cols'
  root.appendChild(cols)
  ctx.overlayLayer.appendChild(root)

  // Number of column divs currently in the DOM. -1 forces a build on first paint.
  let renderedCount = -1

  function update(cfg: ColumnGridConfig): void {
    if (!cfg.enabled) {
      root.style.display = 'none'
      return
    }
    root.style.display = 'block'

    const resolved = resolveColumns(cfg, window.innerWidth)
    const block = gridBlockStyle(resolved, cfg.align)

    // Position + size the grid block within the viewport.
    cols.style.marginLeft = block.marginLeft
    cols.style.marginRight = block.marginRight
    cols.style.width = block.width
    cols.style.maxWidth = block.maxWidth
    cols.style.height = '100%'

    // Column track layout: N equal tracks separated by the gutter.
    cols.style.display = 'grid'
    cols.style.gridTemplateColumns = `repeat(${resolved.count}, 1fr)`
    cols.style.columnGap = `${resolved.gutter}px`

    const fill = toRgba(cfg.color, cfg.opacity)

    if (resolved.count !== renderedCount) {
      // Count changed — rebuild the column divs from scratch.
      cols.textContent = ''
      for (let i = 0; i < resolved.count; i++) {
        const col = ctx.doc.createElement('div')
        col.className = 'avemo-grid__col'
        col.style.background = fill
        cols.appendChild(col)
      }
      renderedCount = resolved.count
    } else {
      // Same count — just retint the existing tracks (color/opacity may differ).
      const children = cols.children
      for (let i = 0; i < children.length; i++) {
        const el = children[i] as HTMLElement
        el.style.background = fill
      }
    }
  }

  function destroy(): void {
    root.remove()
  }

  return { update, destroy }
}
