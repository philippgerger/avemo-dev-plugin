<script setup lang="ts">
import { computed, ref } from 'vue'
import { Save } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import type { GridAlign } from '@/lib/types'
import Row from '../components/Row.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import NumberField from '../components/NumberField.vue'
import SelectField from '../components/SelectField.vue'
import ColorField from '../components/ColorField.vue'
import RangeField from '../components/RangeField.vue'

const store = useSettingsStore()

// ── Presets ──────────────────────────────────────────────────────────────
const presetOptions = computed(() =>
  store.presets.map((p) => ({ value: p.id, label: p.name })),
)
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
</script>

<template>
  <div class="avemo-section">
    <span class="avemo-section-label">Preset</span>
    <Row label="Preset">
      <SelectField
        :model-value="activePresetId"
        :options="presetOptions"
        @update:model-value="(id) => store.applyPreset(id)"
      />
    </Row>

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

      <hr class="avemo-divider" />

      <Row label="Responsive">
        <ToggleSwitch
          :model-value="store.config.columns.responsive"
          @update:model-value="(v) => store.patchColumns({ responsive: v })"
        />
      </Row>
      <p v-if="store.config.columns.responsive" class="avemo-hint">
        Breakpoints follow the default 4 / 8 / 12 column ladder in v1.
      </p>
    </template>
  </div>
</template>
