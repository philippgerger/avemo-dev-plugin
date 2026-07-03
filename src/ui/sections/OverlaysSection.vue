<script setup lang="ts">
import { useSettingsStore } from '@/stores/settings'
import Row from '../components/Row.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import NumberField from '../components/NumberField.vue'
import ColorField from '../components/ColorField.vue'
import RangeField from '../components/RangeField.vue'

const store = useSettingsStore()

const pct = (n: number) => `${Math.round(n * 100)}%`
</script>

<template>
  <!-- ── Baseline ─────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <Row label="Baseline">
      <ToggleSwitch
        :model-value="store.config.baseline.enabled"
        @update:model-value="(v) => store.patchBaseline({ enabled: v })"
      />
    </Row>
    <template v-if="store.config.baseline.enabled">
      <Row label="Step">
        <NumberField
          :model-value="store.config.baseline.step"
          :min="2"
          unit="px"
          @update:model-value="(v) => store.patchBaseline({ step: v })"
        />
      </Row>
      <Row label="Color">
        <ColorField
          :model-value="store.config.baseline.color"
          @update:model-value="(v) => store.patchBaseline({ color: v })"
        />
      </Row>
      <Row label="Opacity">
        <RangeField
          :model-value="store.config.baseline.opacity"
          :min="0"
          :max="1"
          :step="0.01"
          :format="pct"
          @update:model-value="(v) => store.patchBaseline({ opacity: v })"
        />
      </Row>
      <Row label="Scroll with page">
        <ToggleSwitch
          :model-value="store.config.baseline.scrolls"
          @update:model-value="(v) => store.patchBaseline({ scrolls: v })"
        />
      </Row>
    </template>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Rows ─────────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <Row label="Rows">
      <ToggleSwitch
        :model-value="store.config.rows.enabled"
        @update:model-value="(v) => store.patchRows({ enabled: v })"
      />
    </Row>
    <template v-if="store.config.rows.enabled">
      <Row label="Height">
        <NumberField
          :model-value="store.config.rows.height"
          :min="1"
          unit="px"
          @update:model-value="(v) => store.patchRows({ height: v })"
        />
      </Row>
      <Row label="Gutter">
        <NumberField
          :model-value="store.config.rows.gutter"
          :min="0"
          unit="px"
          @update:model-value="(v) => store.patchRows({ gutter: v })"
        />
      </Row>
      <Row label="Offset">
        <NumberField
          :model-value="store.config.rows.offset"
          :min="0"
          unit="px"
          @update:model-value="(v) => store.patchRows({ offset: v })"
        />
      </Row>
      <Row label="Color">
        <ColorField
          :model-value="store.config.rows.color"
          @update:model-value="(v) => store.patchRows({ color: v })"
        />
      </Row>
      <Row label="Opacity">
        <RangeField
          :model-value="store.config.rows.opacity"
          :min="0"
          :max="1"
          :step="0.01"
          :format="pct"
          @update:model-value="(v) => store.patchRows({ opacity: v })"
        />
      </Row>
      <Row label="Scroll with page">
        <ToggleSwitch
          :model-value="store.config.rows.scrolls"
          @update:model-value="(v) => store.patchRows({ scrolls: v })"
        />
      </Row>
    </template>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Outlines ─────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <span class="avemo-section-label">Outlines</span>

    <Row label="Containers">
      <ToggleSwitch
        :model-value="store.config.outlines.containers"
        @update:model-value="(v) => store.patchOutlines({ containers: v })"
      />
    </Row>
    <Row v-if="store.config.outlines.containers" label="Color">
      <ColorField
        :model-value="store.config.outlines.containerColor"
        @update:model-value="(v) => store.patchOutlines({ containerColor: v })"
      />
    </Row>

    <Row label="Text">
      <ToggleSwitch
        :model-value="store.config.outlines.text"
        @update:model-value="(v) => store.patchOutlines({ text: v })"
      />
    </Row>
    <Row v-if="store.config.outlines.text" label="Color">
      <ColorField
        :model-value="store.config.outlines.textColor"
        @update:model-value="(v) => store.patchOutlines({ textColor: v })"
      />
    </Row>

    <Row label="All elements">
      <ToggleSwitch
        :model-value="store.config.outlines.all"
        @update:model-value="(v) => store.patchOutlines({ all: v })"
      />
    </Row>
    <Row v-if="store.config.outlines.all" label="Color">
      <ColorField
        :model-value="store.config.outlines.allColor"
        @update:model-value="(v) => store.patchOutlines({ allColor: v })"
      />
    </Row>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Inspector ────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <Row label="Inspector">
      <ToggleSwitch
        :model-value="store.config.inspector.enabled"
        @update:model-value="(v) => store.patchInspector({ enabled: v })"
      />
    </Row>
    <template v-if="store.config.inspector.enabled">
      <Row label="Box model">
        <ToggleSwitch
          :model-value="store.config.inspector.showBoxModel"
          @update:model-value="(v) => store.patchInspector({ showBoxModel: v })"
        />
      </Row>
      <Row label="Typography">
        <ToggleSwitch
          :model-value="store.config.inspector.showTypography"
          @update:model-value="(v) => store.patchInspector({ showTypography: v })"
        />
      </Row>
      <Row label="Colors">
        <ToggleSwitch
          :model-value="store.config.inspector.showColors"
          @update:model-value="(v) => store.patchInspector({ showColors: v })"
        />
      </Row>
      <Row label="Size">
        <ToggleSwitch
          :model-value="store.config.inspector.showSize"
          @update:model-value="(v) => store.patchInspector({ showSize: v })"
        />
      </Row>
      <Row label="All classes">
        <ToggleSwitch
          :model-value="store.config.inspector.showAllClasses"
          @update:model-value="(v) => store.patchInspector({ showAllClasses: v })"
        />
      </Row>
      <Row label="Accent">
        <ColorField
          :model-value="store.config.inspector.accentColor"
          @update:model-value="(v) => store.patchInspector({ accentColor: v })"
        />
      </Row>
    </template>
  </div>
</template>
