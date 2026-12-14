// Tile planning: split a page of `pageCssH` CSS px into the fewest equal vertical
// tiles, each at most `maxPx` device pixels tall. One tile when the whole page fits.
// Never scales anything: tiles are cut from the page at full resolution.
// (The Chrome extension has the same logic in src/lib/tiles.ts. Keep them in sync.)

export function planTiles(pageCssH, scale, maxPx) {
  const h = Math.max(1, Math.ceil(pageCssH))
  const maxCss = Math.max(1, Math.floor(maxPx / scale))
  const count = Math.ceil(h / maxCss)
  const tileCss = Math.ceil(h / count)
  const tiles = []
  for (let i = 0; i < count; i++) {
    const y = i * tileCss
    const height = Math.min(tileCss, h - y)
    if (height <= 0) break
    tiles.push({ y, height })
  }
  return tiles
}
