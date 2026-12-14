// Tile planning for the full-page screenshot: split a page of `pageCssH` CSS px into
// the fewest equal vertical tiles, each at most `maxPx` device pixels tall. One tile
// when the whole page fits. Nothing is ever scaled down: every tile is cut from the
// page at full resolution. (The `capture` CLI in cli/lib/tiles.mjs has the same logic.)

export interface Tile {
  /** top of the tile, in CSS px from the top of the page */
  y: number
  /** height of the tile, in CSS px */
  height: number
}

/** Longest single image we save, in device pixels. */
export const MAX_TILE_PX = 16384

export function planTiles(pageCssH: number, scale: number, maxPx: number = MAX_TILE_PX): Tile[] {
  const h = Math.max(1, Math.ceil(pageCssH))
  const maxCss = Math.max(1, Math.floor(maxPx / scale))
  const count = Math.ceil(h / maxCss)
  const tileCss = Math.ceil(h / count)
  const tiles: Tile[] = []
  for (let i = 0; i < count; i++) {
    const y = i * tileCss
    const height = Math.min(tileCss, h - y)
    if (height <= 0) break
    tiles.push({ y, height })
  }
  return tiles
}
