<script setup lang="ts">
// A miniature preview of what a preset paints on the page — column bars,
// baseline rhythm, and row bands rendered from the preset's own config, the
// same way avemo-crm's ThemeThumb previews a whole theme. Sizing is px-only
// (rem resolves against the *page* root inside our shadow DOM, not the panel).
import { computed } from 'vue'
import type { Preset } from '@/lib/types'
import { toRgba, clamp } from '@/lib/color'

const props = defineProps<{ preset: Preset }>()

const cols = computed(() => props.preset.config.columns)
const base = computed(() => props.preset.config.baseline)
const rows = computed(() => props.preset.config.rows)

// Column block alignment inside the mini viewport.
const justify = computed(() => {
  switch (cols.value.align) {
    case 'left':
      return 'flex-start'
    case 'right':
      return 'flex-end'
    default:
      return 'center' // center + stretch both read as a centered/full block
  }
})

// Bars are semi-transparent on the page (opacity ~0.15) — too faint at this
// size, so we boost preview alpha to keep the shape legible.
const barCount = computed(() => Math.round(clamp(cols.value.count, 1, 16)))
const barColor = computed(() => toRgba(cols.value.color, clamp(cols.value.opacity * 2.6, 0.4, 0.95)))
const barGap = computed(() => `${Math.max(1, Math.round(cols.value.gutter / 8))}px`)

// margin → horizontal inset (0..40px real → 0..16% preview); maxWidth cap →
// a centred narrower block, mirroring the "Centered 1200" preset.
const blockStyle = computed(() => {
  const inset = `${(clamp(cols.value.margin, 0, 48) / 48) * 16}%`
  return {
    justifyContent: justify.value,
    paddingLeft: inset,
    paddingRight: inset,
  }
})
const barsStyle = computed(() => ({
  gap: barGap.value,
  maxWidth: cols.value.maxWidth !== null ? '74%' : '100%',
}))

// Baseline rhythm — denser step means denser lines (4pt vs 8pt reads distinct).
const baselineStyle = computed(() => {
  if (!base.value.enabled) return null
  const step = clamp(base.value.step * 1.1, 5, 14)
  const c = toRgba(base.value.color, clamp(base.value.opacity * 1.6, 0.4, 0.9))
  return {
    background: `repeating-linear-gradient(to bottom, ${c} 0, ${c} 1px, transparent 1px, transparent ${step}px)`,
  }
})

// Row bands.
const rowStyle = computed(() => {
  if (!rows.value.enabled) return null
  const h = clamp(rows.value.height / 2, 3, 10)
  const g = clamp(rows.value.gutter / 2, 1, 4)
  const c = toRgba(rows.value.color, clamp(rows.value.opacity * 3, 0.3, 0.7))
  return {
    background: `repeating-linear-gradient(to bottom, ${c} 0, ${c} ${h}px, transparent ${h}px, transparent ${h + g}px)`,
  }
})
</script>

<template>
  <span class="avemo-preset-thumb" aria-hidden="true">
    <span v-if="rowStyle" class="avemo-preset-thumb__layer" :style="rowStyle" />
    <span v-if="baselineStyle" class="avemo-preset-thumb__layer" :style="baselineStyle" />
    <span v-if="cols.enabled" class="avemo-preset-thumb__cols" :style="blockStyle">
      <span class="avemo-preset-thumb__bars" :style="barsStyle">
        <span
          v-for="i in barCount"
          :key="i"
          class="avemo-preset-thumb__bar"
          :style="{ background: barColor }"
        />
      </span>
    </span>
  </span>
</template>
