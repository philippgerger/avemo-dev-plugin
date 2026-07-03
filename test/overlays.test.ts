import { describe, it, expect, beforeEach } from 'vitest'
import { createColumnGrid } from '@/content/overlays/column-grid'
import { createBaselineGrid } from '@/content/overlays/baseline-grid'
import { createRowGrid } from '@/content/overlays/row-grid'
import { createOutlines } from '@/content/overlays/outlines'
import { createInspector } from '@/content/overlays/inspector'
import type { OverlayContext } from '@/content/overlays/types'
import { cloneConfig, DEFAULT_CONFIG } from '@/lib/defaults'

function makeCtx(): OverlayContext {
  const overlayLayer = document.createElement('div')
  document.body.appendChild(overlayLayer)
  return { overlayLayer, doc: document }
}

beforeEach(() => {
  document.body.innerHTML = ''
  document.head.querySelectorAll('#avemo-outlines').forEach((n) => n.remove())
})

describe('column grid renderer', () => {
  it('renders exactly `count` tinted column tracks when enabled', () => {
    const ctx = makeCtx()
    const grid = createColumnGrid(ctx)
    grid.update({ ...cloneConfig(DEFAULT_CONFIG.columns), enabled: true, count: 12, color: '#3874ff', opacity: 0.15 })

    const cols = ctx.overlayLayer.querySelectorAll('.avemo-grid__col')
    expect(cols.length).toBe(12)
    const wrap = ctx.overlayLayer.querySelector('.avemo-grid__cols') as HTMLElement
    expect(wrap.style.gridTemplateColumns).toBe('repeat(12, 1fr)')
    expect((cols[0] as HTMLElement).style.background).toContain('rgba(56, 116, 255, 0.15)')
  })

  it('rebuilds tracks when count changes and hides when disabled', () => {
    const ctx = makeCtx()
    const grid = createColumnGrid(ctx)
    grid.update({ ...cloneConfig(DEFAULT_CONFIG.columns), enabled: true, count: 12 })
    grid.update({ ...cloneConfig(DEFAULT_CONFIG.columns), enabled: true, count: 6 })
    expect(ctx.overlayLayer.querySelectorAll('.avemo-grid__col').length).toBe(6)

    grid.update({ ...cloneConfig(DEFAULT_CONFIG.columns), enabled: false })
    const root = ctx.overlayLayer.querySelector('.avemo-grid') as HTMLElement
    expect(root.style.display).toBe('none')
  })
})

describe('baseline + row renderers', () => {
  // NOTE: happy-dom's CSS parser drops `repeating-linear-gradient` from the
  // `background` shorthand (it keeps simple rgba colors — see the column test),
  // so we assert the enable/disable branch (display) rather than the gradient
  // string, which the renderers set correctly for real browsers.
  it('baseline shows when enabled and hides when disabled', () => {
    const ctx = makeCtx()
    const b = createBaselineGrid(ctx)
    b.update({ ...cloneConfig(DEFAULT_CONFIG.baseline), enabled: true, step: 8 })
    const el = ctx.overlayLayer.querySelector('.avemo-baseline') as HTMLElement
    expect(el.style.display).toBe('block')
    b.update({ ...cloneConfig(DEFAULT_CONFIG.baseline), enabled: false, step: 8 })
    expect(el.style.display).toBe('none')
  })

  it('rows shows when enabled and positions the bands by offset', () => {
    const ctx = makeCtx()
    const r = createRowGrid(ctx)
    r.update({ ...cloneConfig(DEFAULT_CONFIG.rows), enabled: true, height: 24, gutter: 8, offset: 12 })
    const el = ctx.overlayLayer.querySelector('.avemo-rows') as HTMLElement
    expect(el.style.display).toBe('block')
    expect(el.style.backgroundPositionY).toBe('12px')
    // scroll mode must not throw and keeps a valid position at scrollY 0
    r.update({ ...cloneConfig(DEFAULT_CONFIG.rows), enabled: true, height: 24, gutter: 8, offset: 12, scrolls: true })
    expect(el.style.backgroundPositionY).toBe('12px')
    r.destroy()
  })
})

describe('outlines renderer', () => {
  it('injects a page <style> with scoped, !important rules per active flag', () => {
    const ctx = makeCtx()
    const o = createOutlines(ctx)
    o.update({
      containers: true,
      text: true,
      all: false,
      containerColor: '#3874ff',
      textColor: '#22c55e',
      allColor: '#ff0033',
    })
    const style = document.getElementById('avemo-outlines') as HTMLStyleElement
    expect(style).toBeTruthy()
    expect(style.textContent).toContain('body div')
    expect(style.textContent).toContain('body p')
    expect(style.textContent).toContain('!important')
    expect(style.textContent).not.toContain('body *') // 'all' was off

    o.update({ containers: false, text: false, all: false, containerColor: '#000', textColor: '#000', allColor: '#000' })
    expect(document.getElementById('avemo-outlines')!.textContent).toBe('')
  })

  it('removes its style element on destroy', () => {
    const ctx = makeCtx()
    const o = createOutlines(ctx)
    o.update({ containers: true, text: false, all: false, containerColor: '#000', textColor: '#000', allColor: '#000' })
    o.destroy()
    expect(document.getElementById('avemo-outlines')).toBeNull()
  })
})

describe('inspector renderer lifecycle', () => {
  it('enables, disables, and destroys without throwing', () => {
    const ctx = makeCtx()
    const insp = createInspector(ctx)
    expect(() => {
      insp.update({ ...cloneConfig(DEFAULT_CONFIG.inspector), enabled: true })
      insp.update({ ...cloneConfig(DEFAULT_CONFIG.inspector), enabled: false })
      insp.destroy()
    }).not.toThrow()
  })
})
