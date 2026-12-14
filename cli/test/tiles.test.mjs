import test from 'node:test'
import assert from 'node:assert/strict'
import { planTiles } from '../lib/tiles.mjs'

const covers = (tiles, h) => tiles.every((t, i) => t.y === (i ? tiles[i - 1].y + tiles[i - 1].height : 0)) &&
  tiles.at(-1).y + tiles.at(-1).height === h

test('short page is one tile', () => {
  assert.deepEqual(planTiles(4000, 2, 16384), [{ y: 0, height: 4000 }])
})
test('page exactly at the limit stays one tile', () => {
  assert.equal(planTiles(8192, 2, 16384).length, 1)
})
test('15000 css px at 2x splits into 2 equal tiles, each within the limit', () => {
  const t = planTiles(15000, 2, 16384)
  assert.equal(t.length, 2)
  assert.ok(t.every((x) => x.height * 2 <= 16384))
  assert.ok(covers(t, 15000))
})
test('very tall page: all tiles within the limit, no gaps, no overlap', () => {
  for (const [h, s, max] of [[60000, 2, 16384], [20001, 3, 4096], [9999, 1, 4096], [123457, 2, 8192]]) {
    const t = planTiles(h, s, max)
    assert.ok(t.every((x) => x.height * s <= max), `${h}@${s}`)
    assert.ok(covers(t, h), `${h}@${s}`)
  }
})
