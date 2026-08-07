import { effectScope, watch } from 'vue'
import type { OverlayContext } from './overlays/types'
import { createColumnGrid } from './overlays/column-grid'
import { createBaselineGrid } from './overlays/baseline-grid'
import { createRowGrid } from './overlays/row-grid'
import { createOutlines } from './overlays/outlines'
import { createInspector } from './overlays/inspector'
import { createMeasure } from './overlays/measure'
import { createRulers } from './overlays/rulers'
import { createGridSnap } from './overlays/grid-snap'
import { useSettingsStore } from '@/stores/settings'

// Wires the reactive store to the plain-JS overlay renderers. Each renderer is
// re-`update()`d whenever its slice of config changes (Vue reactivity) or the
// viewport resizes (responsive columns / gradient recompute).
export interface OverlayManager {
  destroy(): void
}

export function createOverlayManager(ctx: OverlayContext): OverlayManager {
  const store = useSettingsStore()

  const columns = createColumnGrid(ctx)
  const baseline = createBaselineGrid(ctx)
  const rows = createRowGrid(ctx)
  const outlines = createOutlines(ctx)
  const inspector = createInspector(ctx)

  // Interactive, store-coupled renderers. They subscribe to the store themselves
  // (reactive tool/config state) and manage their own DOM + listeners, so the
  // manager just owns their lifetime.
  const measure = createMeasure(ctx)
  const rulers = createRulers(ctx)
  const gridSnap = createGridSnap(ctx)

  const scope = effectScope(true)
  scope.run(() => {
    watch(() => store.config.columns, (c) => columns.update(c), { deep: true, immediate: true })
    watch(() => store.config.baseline, (c) => baseline.update(c), { deep: true, immediate: true })
    watch(() => store.config.rows, (c) => rows.update(c), { deep: true, immediate: true })
    watch(() => store.config.outlines, (c) => outlines.update(c), { deep: true, immediate: true })
    watch(() => store.config.inspector, (c) => inspector.update(c), { deep: true, immediate: true })
  })

  // Viewport-dependent overlays need a recompute on resize.
  const onResize = () => {
    columns.update(store.config.columns)
    baseline.update(store.config.baseline)
    rows.update(store.config.rows)
  }
  window.addEventListener('resize', onResize, { passive: true })

  return {
    destroy() {
      window.removeEventListener('resize', onResize)
      scope.stop()
      columns.destroy()
      baseline.destroy()
      rows.destroy()
      outlines.destroy()
      inspector.destroy()
      measure.destroy()
      rulers.destroy()
      gridSnap.destroy()
    },
  }
}
