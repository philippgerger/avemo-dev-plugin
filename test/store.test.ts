import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSettingsStore } from '@/stores/settings'
import { loadSite } from '@/lib/storage'
import { resetChromeStorage } from './setup'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

beforeEach(() => {
  setActivePinia(createPinia())
  resetChromeStorage()
})

describe('settings store', () => {
  it('hydrates with defaults for a fresh site', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    expect(s.hydrated).toBe(true)
    expect(s.config.columns.count).toBe(12)
    expect(s.config.columns.enabled).toBe(false)
    expect(s.isAnyOverlayActive).toBe(false)
  })

  it('toggleOverlay flips a family and counts actives', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    s.toggleOverlay('columns')
    expect(s.config.columns.enabled).toBe(true)
    expect(s.activeOverlayCount).toBe(1)
    s.toggleOverlay('outlines')
    expect(s.config.outlines.containers).toBe(true)
    expect(s.activeOverlayCount).toBe(2)
  })

  it('applyPreset loads a built-in preset config', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    s.applyPreset('avemo-12')
    expect(s.config.columns.enabled).toBe(true)
    expect(s.config.columns.count).toBe(12)
    expect(s.global.activePresetId).toBe('avemo-12')

    s.applyPreset('baseline-8')
    expect(s.config.baseline.enabled).toBe(true)
    expect(s.config.baseline.step).toBe(8)
    // switching presets replaces config, so columns are back to default (off)
    expect(s.config.columns.enabled).toBe(false)
  })

  it('saveCurrentAsPreset adds a custom preset surfaced by the getter', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    s.patchColumns({ enabled: true, count: 6 })
    const id = s.saveCurrentAsPreset('My Grid')
    const found = s.presets.find((p) => p.id === id)
    expect(found?.name).toBe('My Grid')
    expect(found?.config.columns.count).toBe(6)
    expect(found?.builtin).toBe(false)
  })

  it('persists per-site config (debounced) and restores it on rehydrate', async () => {
    const s = useSettingsStore()
    await s.hydrate('shop.example.com')
    s.patchColumns({ enabled: true, count: 8, gutter: 20 })
    await wait(320) // let the 250ms debounce flush

    const record = await loadSite('shop.example.com')
    expect(record).not.toBeNull()
    expect(record?.config.columns.count).toBe(8)
    expect(record?.config.columns.gutter).toBe(20)

    // A second store on the same host restores the saved config.
    setActivePinia(createPinia())
    const s2 = useSettingsStore()
    await s2.hydrate('shop.example.com')
    expect(s2.config.columns.enabled).toBe(true)
    expect(s2.config.columns.count).toBe(8)
  })

  it('snapColumnsToRect clears responsive mode so the snap takes effect', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    // In responsive mode resolveColumns ignores margin/maxWidth, so the snap must
    // turn responsive off or it would silently do nothing.
    s.patchColumns({ responsive: true })
    s.setGridSnap(true)
    s.snapColumnsToRect({ left: 120, width: 960 })
    expect(s.config.columns.responsive).toBe(false)
    expect(s.config.columns.enabled).toBe(true)
    expect(s.config.columns.margin).toBe(120)
    expect(s.config.columns.maxWidth).toBe(960)
    expect(s.config.columns.align).toBe('left')
    expect(s.tools.gridSnap).toBe(false) // snapping exits pick mode
  })

  it('resetSite returns config to defaults', async () => {
    const s = useSettingsStore()
    await s.hydrate('example.com')
    s.patchColumns({ enabled: true, count: 3 })
    s.resetSite()
    expect(s.config.columns.enabled).toBe(false)
    expect(s.config.columns.count).toBe(12)
  })
})
