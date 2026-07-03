import { describe, it, expect } from 'vitest'
import { toRgba, hexToRgb, rgbToHex, clamp, clamp01 } from '@/lib/color'

describe('toRgba', () => {
  it('converts #rrggbb + alpha to rgba()', () => {
    expect(toRgba('#3874ff', 0.15)).toBe('rgba(56, 116, 255, 0.15)')
  })
  it('expands #rgb shorthand', () => {
    expect(toRgba('#f00', 1)).toBe('rgba(255, 0, 0, 1)')
  })
  it('clamps alpha into 0..1', () => {
    expect(toRgba('#000000', 2)).toBe('rgba(0, 0, 0, 1)')
    expect(toRgba('#000000', -1)).toBe('rgba(0, 0, 0, 0)')
  })
  it('falls back to color-mix for non-hex colors', () => {
    expect(toRgba('rebeccapurple', 0.5)).toBe('color-mix(in srgb, rebeccapurple 50%, transparent)')
  })
})

describe('hexToRgb', () => {
  it('parses 6-digit hex', () => {
    expect(hexToRgb('#22c55e')).toEqual({ r: 34, g: 197, b: 94 })
  })
  it('returns the avemo blue fallback for garbage', () => {
    expect(hexToRgb('#nothex')).toEqual({ r: 56, g: 116, b: 255 })
  })
})

describe('rgbToHex', () => {
  it('converts an rgb() string to #rrggbb', () => {
    expect(rgbToHex('rgb(34, 197, 94)')).toBe('#22c55e')
  })
  it('handles rgba() and rounds', () => {
    expect(rgbToHex('rgba(255, 0, 51, 0.4)')).toBe('#ff0033')
  })
  it('passes through an existing hex', () => {
    expect(rgbToHex('#abcdef')).toBe('#abcdef')
  })
  it('handles modern space/slash rgb() syntax', () => {
    expect(rgbToHex('rgb(255 0 51 / 0.5)')).toBe('#ff0033')
  })
  it('never returns a false black for modern color spaces (oklch/color())', () => {
    // No canvas normalizer in the test env → truthful raw-string fallback,
    // never a misleading #000000 next to a correctly-colored swatch.
    expect(rgbToHex('oklch(0.7 0.15 200)')).not.toBe('#000000')
  })
})

describe('clamp helpers', () => {
  it('clamps into range', () => {
    expect(clamp(5, 0, 3)).toBe(3)
    expect(clamp(-1, 0, 3)).toBe(0)
    expect(clamp01(0.5)).toBe(0.5)
    expect(clamp01(9)).toBe(1)
  })
})
