import { describe, it, expect } from 'vitest'
import { resolveColumns, gridBlockStyle } from '@/lib/grid-math'
import { cloneConfig, DEFAULT_CONFIG } from '@/lib/defaults'
import type { ColumnGridConfig } from '@/lib/types'

const base = (): ColumnGridConfig => cloneConfig(DEFAULT_CONFIG.columns)

describe('resolveColumns', () => {
  it('returns the flat config when responsive is off', () => {
    const cfg = base()
    cfg.count = 12
    cfg.gutter = 16
    cfg.margin = 24
    const r = resolveColumns(cfg, 1440)
    expect(r).toEqual({ count: 12, gutter: 16, margin: 24, maxWidth: null })
  })

  it('picks the largest matching breakpoint when responsive is on', () => {
    const cfg = base()
    cfg.responsive = true
    cfg.breakpoints = [
      { minWidth: 0, count: 4, gutter: 16, margin: 16, maxWidth: null },
      { minWidth: 768, count: 8, gutter: 16, margin: 24, maxWidth: null },
      { minWidth: 1200, count: 12, gutter: 24, margin: 32, maxWidth: 1400 },
    ]
    expect(resolveColumns(cfg, 500).count).toBe(4)
    expect(resolveColumns(cfg, 800).count).toBe(8)
    expect(resolveColumns(cfg, 1300).count).toBe(12)
    expect(resolveColumns(cfg, 1300).maxWidth).toBe(1400)
  })

  it('clamps count to at least 1 and gutter/margin to >= 0', () => {
    const cfg = base()
    cfg.count = 0
    cfg.gutter = -5
    cfg.margin = -10
    const r = resolveColumns(cfg, 1000)
    expect(r.count).toBe(1)
    expect(r.gutter).toBe(0)
    expect(r.margin).toBe(0)
  })
})

describe('gridBlockStyle', () => {
  const resolved = { count: 12, gutter: 16, margin: 24, maxWidth: 1200 }

  it('centers with auto margins', () => {
    const s = gridBlockStyle(resolved, 'center')
    expect(s.marginLeft).toBe('auto')
    expect(s.marginRight).toBe('auto')
    expect(s.maxWidth).toBe('1200px')
  })

  it('stretches with symmetric side margins', () => {
    const s = gridBlockStyle(resolved, 'stretch')
    expect(s.marginLeft).toBe('24px')
    expect(s.marginRight).toBe('24px')
  })

  it('left/right anchor one side', () => {
    expect(gridBlockStyle(resolved, 'left').marginLeft).toBe('24px')
    expect(gridBlockStyle(resolved, 'left').marginRight).toBe('auto')
    expect(gridBlockStyle(resolved, 'right').marginRight).toBe('24px')
    expect(gridBlockStyle(resolved, 'right').marginLeft).toBe('auto')
  })

  it('reports maxWidth none when uncapped', () => {
    const s = gridBlockStyle({ ...resolved, maxWidth: null }, 'center')
    expect(s.maxWidth).toBe('none')
  })
})
