import type { ColumnGridConfig, GridAlign } from './types'

export interface ResolvedColumns {
  count: number
  gutter: number
  margin: number
  maxWidth: number | null
}

/** Resolve the effective column values for a viewport width, honouring the
 *  responsive breakpoint ladder when enabled (largest matching minWidth wins). */
export function resolveColumns(cfg: ColumnGridConfig, viewportWidth: number): ResolvedColumns {
  if (cfg.responsive && cfg.breakpoints.length) {
    const sorted = [...cfg.breakpoints].sort((a, b) => a.minWidth - b.minWidth)
    let chosen = sorted[0]
    for (const bp of sorted) {
      if (viewportWidth >= bp.minWidth) chosen = bp
    }
    return {
      count: Math.max(1, chosen.count),
      gutter: Math.max(0, chosen.gutter),
      margin: Math.max(0, chosen.margin),
      maxWidth: chosen.maxWidth,
    }
  }
  return {
    count: Math.max(1, cfg.count),
    gutter: Math.max(0, cfg.gutter),
    margin: Math.max(0, cfg.margin),
    maxWidth: cfg.maxWidth,
  }
}

/** Margin box CSS for a resolved grid, given its alignment. Returns the inline
 *  offsets/width that position the grid block within the viewport. */
export function gridBlockStyle(resolved: ResolvedColumns, align: GridAlign): {
  marginLeft: string
  marginRight: string
  width: string
  maxWidth: string
} {
  const { margin, maxWidth } = resolved
  const cap = maxWidth != null ? `${maxWidth}px` : 'none'
  switch (align) {
    case 'left':
      return { marginLeft: `${margin}px`, marginRight: 'auto', width: 'auto', maxWidth: cap }
    case 'right':
      return { marginLeft: 'auto', marginRight: `${margin}px`, width: 'auto', maxWidth: cap }
    case 'center':
      return { marginLeft: 'auto', marginRight: 'auto', width: 'auto', maxWidth: cap }
    case 'stretch':
    default:
      // Fill the viewport minus symmetric side margins.
      return { marginLeft: `${margin}px`, marginRight: `${margin}px`, width: 'auto', maxWidth: cap }
  }
}
