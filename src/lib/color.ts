// Small color helpers. Overlays store colors as hex (or any CSS color) plus a
// separate 0..1 opacity; these combine them into a paintable value.

/** Convert `#rgb` / `#rrggbb` (+ alpha 0..1) to an `rgba()` string. Non-hex
 *  colors are wrapped with `color-mix` so any CSS color still honours alpha. */
export function toRgba(color: string, alpha: number): string {
  const a = clamp01(alpha)
  const hex = color.trim()
  if (hex.startsWith('#')) {
    const { r, g, b } = hexToRgb(hex)
    return `rgba(${r}, ${g}, ${b}, ${a})`
  }
  // Fallback for named/rgb/hsl colors — mix toward transparent.
  return `color-mix(in srgb, ${color} ${Math.round(a * 100)}%, transparent)`
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = hex.replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const int = parseInt(h, 16)
  if (Number.isNaN(int) || (h.length !== 6)) return { r: 56, g: 116, b: 255 }
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 }
}

let normCtx: CanvasRenderingContext2D | null | undefined

function colorCtx(): CanvasRenderingContext2D | null {
  if (normCtx !== undefined) return normCtx
  try {
    normCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null
  } catch {
    normCtx = null
  }
  return normCtx
}

function rgbStringToHex(v: string): string | null {
  const m = v.match(/rgba?\(([^)]+)\)/)
  if (!m) return null
  // Handle both legacy `rgb(r, g, b)` and modern `rgb(r g b / a)` syntaxes.
  const parts = m[1].split(/[,/\s]+/).filter(Boolean).map((p) => parseFloat(p))
  const [r, g, b] = parts
  if ([r, g, b].some((n) => Number.isNaN(n))) return null
  const to2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')
  return `#${to2(r)}${to2(g)}${to2(b)}`
}

/** Normalize any CSS color the browser reports to `#rrggbb`. Modern Chrome returns
 *  getComputedStyle colors in their AUTHORED space (Tailwind v4 palettes are oklch,
 *  and `color()`/lab/lch stay verbatim), so unknown formats are round-tripped through
 *  a canvas. Never returns a misleading black — falls back to the raw color string. */
export function rgbToHex(color: string): string {
  const s = color.trim()
  if (s.startsWith('#')) return s

  const direct = rgbStringToHex(s)
  if (direct) return direct

  // oklch() / color() / lab() / lch() / named / hsl(): let the engine parse it.
  const ctx = colorCtx()
  if (ctx) {
    try {
      ctx.fillStyle = '#000000'
      ctx.fillStyle = s
      const out = ctx.fillStyle
      if (typeof out === 'string') {
        if (out.startsWith('#')) return out
        const viaRgb = rgbStringToHex(out)
        if (viaRgb) return viaRgb
      }
    } catch {
      // fall through to the raw-string fallback
    }
  }
  return s
}

export function clamp01(n: number): number {
  return clamp(n, 0, 1)
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}
