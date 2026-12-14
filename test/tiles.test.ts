import { describe, it, expect } from 'vitest'
import { planTiles } from '@/lib/tiles'

const covers = (tiles: { y: number; height: number }[], h: number) =>
  tiles.every((t, i) => t.y === (i ? tiles[i - 1].y + tiles[i - 1].height : 0)) &&
  tiles[tiles.length - 1].y + tiles[tiles.length - 1].height === h

describe('planTiles', () => {
  it('keeps a short page as one tile', () => {
    expect(planTiles(4000, 2, 16384)).toEqual([{ y: 0, height: 4000 }])
  })
  it('keeps a page exactly at the limit as one tile', () => {
    expect(planTiles(8192, 2, 16384)).toHaveLength(1)
  })
  it('splits 15000 css px at 2x into 2 equal tiles within the limit', () => {
    const t = planTiles(15000, 2, 16384)
    expect(t).toHaveLength(2)
    expect(t.every((x) => x.height * 2 <= 16384)).toBe(true)
    expect(covers(t, 15000)).toBe(true)
  })
  it('never leaves gaps or overlaps, and never exceeds the limit', () => {
    for (const [h, s, max] of [[60000, 2, 16384], [20001, 3, 4096], [9999, 1, 4096], [123457, 2, 8192]]) {
      const t = planTiles(h, s, max)
      expect(t.every((x) => x.height * s <= max)).toBe(true)
      expect(covers(t, h)).toBe(true)
    }
  })
})
