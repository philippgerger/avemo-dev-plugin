<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { Save, Trash2, Plus, Crosshair, Check } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import type { GridAlign, GridBreakpoint } from '@/lib/types'
import Row from '../components/Row.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import NumberField from '../components/NumberField.vue'
import ColorField from '../components/ColorField.vue'
import RangeField from '../components/RangeField.vue'
import PresetThumb from '../components/PresetThumb.vue'

const store = useSettingsStore()

// ── Presets ──────────────────────────────────────────────────────────────
const activePresetId = computed(() => store.global.activePresetId ?? '')

const showSaveInput = ref(false)
const presetName = ref('')

function confirmSave() {
  const name = presetName.value.trim()
  if (!name) return
  store.saveCurrentAsPreset(name)
  presetName.value = ''
  showSaveInput.value = false
}
function cancelSave() {
  presetName.value = ''
  showSaveInput.value = false
}

// ── Column grid ──────────────────────────────────────────────────────────
const ALIGNS: { value: GridAlign; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
  { value: 'stretch', label: 'Fill' },
]

// maxWidth === null means "fill the viewport" (no cap).
const isFullWidth = computed(() => store.config.columns.maxWidth === null)
function setFullWidth(full: boolean) {
  store.patchColumns({ maxWidth: full ? null : store.config.columns.maxWidth ?? 1200 })
}

const pct = (n: number) => `${Math.round(n * 100)}%`

// ── Responsive breakpoints ─────────────────────────────────────────────────
const winW = ref(window.innerWidth)
const onResize = () => (winW.value = window.innerWidth)
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

const breakpoints = computed(() => store.config.columns.breakpoints)

// Index of the breakpoint that applies at the current viewport width (largest
// minWidth <= winW). Stored order needn't be sorted — the renderer sorts a copy.
const activeBpIndex = computed(() => {
  let idx = -1
  let best = -Infinity
  breakpoints.value.forEach((b, i) => {
    if (winW.value >= b.minWidth && b.minWidth >= best) {
      best = b.minWidth
      idx = i
    }
  })
  return idx
})

function setBreakpoints(next: GridBreakpoint[]) {
  store.patchColumns({ breakpoints: next })
}
function updateBp(i: number, patch: Partial<GridBreakpoint>) {
  setBreakpoints(breakpoints.value.map((b, idx) => (idx === i ? { ...b, ...patch } : b)))
}
function removeBp(i: number) {
  setBreakpoints(breakpoints.value.filter((_, idx) => idx !== i))
}
function addBp() {
  const last = breakpoints.value[breakpoints.value.length - 1]
  setBreakpoints([
    ...breakpoints.value,
    { minWidth: last ? last.minWidth + 320 : 0, count: 12, gutter: 16, margin: 24, maxWidth: null },
  ])
}
</script>

<template>
  <div class="avemo-section">
    <span class="avemo-section-label">Preset</span>
    <div class="avemo-preset-grid" role="group" aria-label="Grid presets">
      <div v-for="p in store.presets" :key="p.id" class="avemo-preset-cardwrap">
        <button
          type="button"
          class="avemo-preset-card"
          :class="{ 'is-active': activePresetId === p.id }"
          :aria-pressed="activePresetId === p.id"
          :title="`Apply ${p.name}`"
          @click="store.applyPreset(p.id)"
        >
          <PresetThumb :preset="p" />
          <span class="avemo-preset-card__foot">
            <span class="avemo-preset-card__name">{{ p.name }}</span>
            <Check v-if="activePresetId === p.id" :size="14" class="avemo-preset-card__check" />
          </span>
        </button>
        <button
          v-if="!p.builtin"
          type="button"
          class="avemo-preset-card__del"
          title="Delete preset"
          aria-label="Delete preset"
          @click.stop="store.deletePreset(p.id)"
        >
          ×
        </button>
      </div>
    </div>

    <Row v-if="!showSaveInput">
      <button class="avemo-btn is-ghost is-block" type="button" @click="showSaveInput = true">
        <Save :size="14" />
        Save current as preset
      </button>
    </Row>

    <template v-else>
      <div class="avemo-row is-stacked">
        <div class="avemo-num">
          <input
            v-model="presetName"
            type="text"
            placeholder="Preset name"
            @keydown.enter="confirmSave"
            @keydown.escape.prevent="cancelSave"
          />
        </div>
      </div>
      <Row>
        <button class="avemo-btn is-ghost" type="button" @click="cancelSave">Cancel</button>
        <button class="avemo-btn is-primary" type="button" @click="confirmSave">Save</button>
      </Row>
    </template>
  </div>

  <hr class="avemo-divider" />

  <div class="avemo-section">
    <Row label="Column grid">
      <ToggleSwitch
        :model-value="store.config.columns.enabled"
        @update:model-value="(v) => store.patchColumns({ enabled: v })"
      />
    </Row>

    <template v-if="store.config.columns.enabled">
      <Row label="Columns">
        <NumberField
          :model-value="store.config.columns.count"
          :min="1"
          :max="24"
          @update:model-value="(v) => store.patchColumns({ count: v })"
        />
      </Row>
      <Row label="Gutter">
        <NumberField
          :model-value="store.config.columns.gutter"
          :min="0"
          unit="px"
          @update:model-value="(v) => store.patchColumns({ gutter: v })"
        />
      </Row>
      <Row label="Margin">
        <NumberField
          :model-value="store.config.columns.margin"
          :min="0"
          unit="px"
          @update:model-value="(v) => store.patchColumns({ margin: v })"
        />
      </Row>

      <Row label="Full width">
        <ToggleSwitch :model-value="isFullWidth" @update:model-value="setFullWidth" />
      </Row>
      <Row v-if="!isFullWidth" label="Max width">
        <NumberField
          :model-value="store.config.columns.maxWidth ?? 1200"
          :min="320"
          :step="10"
          unit="px"
          @update:model-value="(v) => store.patchColumns({ maxWidth: v })"
        />
      </Row>

      <div class="avemo-row is-stacked">
        <span class="avemo-row__label">Align</span>
        <div class="seg-toggle">
          <button
            v-for="a in ALIGNS"
            :key="a.value"
            type="button"
            :class="{ on: store.config.columns.align === a.value }"
            @click="store.patchColumns({ align: a.value })"
          >
            {{ a.label }}
          </button>
        </div>
      </div>

      <Row label="Color">
        <ColorField
          :model-value="store.config.columns.color"
          @update:model-value="(v) => store.patchColumns({ color: v })"
        />
      </Row>
      <Row label="Opacity">
        <RangeField
          :model-value="store.config.columns.opacity"
          :min="0"
          :max="1"
          :step="0.01"
          :format="pct"
          @update:model-value="(v) => store.patchColumns({ opacity: v })"
        />
      </Row>

      <Row>
        <button class="avemo-btn is-block" type="button" @click="store.setGridSnap(true)">
          <Crosshair :size="14" />
          Snap grid to element
        </button>
      </Row>
      <p v-if="store.tools.gridSnap" class="avemo-hint">
        Click a container on the page to match the grid to it.
      </p>

      <hr class="avemo-divider" />

      <Row label="Responsive">
        <ToggleSwitch
          :model-value="store.config.columns.responsive"
          @update:model-value="(v) => store.patchColumns({ responsive: v })"
        />
      </Row>
      <template v-if="store.config.columns.responsive">
        <p class="avemo-hint">Column values switch by viewport width. The active breakpoint is highlighted.</p>
        <div class="avemo-bp-list">
          <div
            v-for="(bp, i) in breakpoints"
            :key="i"
            class="avemo-bp"
            :class="{ 'is-active': i === activeBpIndex }"
          >
            <div class="avemo-bp__head">
              <span class="avemo-bp__title">≥ {{ bp.minWidth }}px</span>
              <span v-if="i === activeBpIndex" class="avemo-bp__badge">Active</span>
              <button
                class="avemo-iconbtn avemo-bp__remove"
                type="button"
                title="Remove breakpoint"
                @click="removeBp(i)"
              >
                <Trash2 :size="14" />
              </button>
            </div>
            <Row label="Min width">
              <NumberField
                :model-value="bp.minWidth"
                :min="0"
                :step="10"
                unit="px"
                @update:model-value="(v) => updateBp(i, { minWidth: v })"
              />
            </Row>
            <Row label="Columns">
              <NumberField
                :model-value="bp.count"
                :min="1"
                :max="24"
                @update:model-value="(v) => updateBp(i, { count: v })"
              />
            </Row>
            <Row label="Gutter">
              <NumberField
                :model-value="bp.gutter"
                :min="0"
                unit="px"
                @update:model-value="(v) => updateBp(i, { gutter: v })"
              />
            </Row>
            <Row label="Margin">
              <NumberField
                :model-value="bp.margin"
                :min="0"
                unit="px"
                @update:model-value="(v) => updateBp(i, { margin: v })"
              />
            </Row>
            <Row label="Full width">
              <ToggleSwitch
                :model-value="bp.maxWidth === null"
                @update:model-value="(full) => updateBp(i, { maxWidth: full ? null : (bp.maxWidth ?? 1200) })"
              />
            </Row>
            <Row v-if="bp.maxWidth !== null" label="Max width">
              <NumberField
                :model-value="bp.maxWidth ?? 1200"
                :min="320"
                :step="10"
                unit="px"
                @update:model-value="(v) => updateBp(i, { maxWidth: v })"
              />
            </Row>
          </div>
        </div>
        <Row>
          <button class="avemo-btn is-block" type="button" @click="addBp">
            <Plus :size="14" />
            Add breakpoint
          </button>
        </Row>
      </template>
    </template>
  </div>
</template>
