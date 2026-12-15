<script setup lang="ts">
import { ref } from 'vue'
import { Pipette, Check, Copy, Camera } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { pickColor, eyedropperSupported } from '@/lib/eyedropper'
import { copyText } from '@/lib/clipboard'
import { captureFullPage, type CaptureProgress } from '@/lib/screenshot'
import Row from '../components/Row.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import ColorField from '../components/ColorField.vue'

const store = useSettingsStore()
const supported = eyedropperSupported()
const copied = ref<string | null>(null)
const scratchCopied = ref(false)

const capturing = ref(false)
const capProgress = ref<CaptureProgress | null>(null)
const capNote = ref<{ kind: 'error' | 'done'; text: string } | null>(null)

async function shoot() {
  if (capturing.value) return
  capturing.value = true
  capNote.value = null
  capProgress.value = null
  try {
    const res = await captureFullPage((p) => (capProgress.value = p))
    if (!res.ok) {
      capNote.value = { kind: 'error', text: res.error || 'Capture failed.' }
    } else {
      const px = res.pixelWidth && res.pixelHeight ? ` (${res.pixelWidth}×${res.pixelHeight} px)` : ''
      capNote.value = {
        kind: 'done',
        text:
          res.files && res.files > 1
            ? `Saved ${res.files} numbered images to your downloads${px}. Nothing was scaled down.`
            : `Saved to your downloads${px}.`,
      }
    }
  } catch (e) {
    capNote.value = { kind: 'error', text: e instanceof Error ? e.message : 'Capture failed.' }
  } finally {
    capturing.value = false
    capProgress.value = null
  }
}

async function copyScratch() {
  if (!store.global.scratch) return
  await copyText(store.global.scratch)
  scratchCopied.value = true
  window.setTimeout(() => (scratchCopied.value = false), 900)
}

async function pick() {
  const hex = await pickColor()
  if (!hex) return
  store.addRecentColor(hex)
  await copyText(hex)
  flash(hex)
}

async function copySwatch(hex: string) {
  await copyText(hex)
  flash(hex)
}

function flash(hex: string) {
  copied.value = hex
  window.setTimeout(() => {
    if (copied.value === hex) copied.value = null
  }, 900)
}
</script>

<template>
  <!-- ── Full-page screenshot ─────────────────────────────────────────── -->
  <div class="avemo-section">
    <span class="avemo-section-label">Screenshot</span>
    <button type="button" class="avemo-btn is-primary is-block" :disabled="capturing" @click="shoot">
      <Camera :size="14" />
      <template v-if="capturing">
        {{ capProgress ? `Capturing ${capProgress.done}/${capProgress.total}…` : 'Preparing…' }}
      </template>
      <template v-else>Capture full page</template>
    </button>
    <p v-if="capNote" class="avemo-hint" :class="{ 'is-danger': capNote.kind === 'error' }">
      {{ capNote.text }}
    </p>
    <p v-else class="avemo-hint">
      Saves the whole page as a sharp PNG (at least 2× resolution). Very long pages are
      split into numbered images instead of being shrunk. Chrome shows a "debugging"
      bar for a few seconds: that is expected.
    </p>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Color / eyedropper ───────────────────────────────────────────── -->
  <div class="avemo-section">
    <span class="avemo-section-label">Color</span>
    <div class="avemo-color-tools">
      <button
        type="button"
        class="avemo-btn is-primary is-block"
        :disabled="!supported"
        @click="pick"
      >
        <Pipette :size="14" />
        {{ copied ? 'Copied ' + copied : 'Pick a color' }}
      </button>
      <p v-if="!supported" class="avemo-hint">The eyedropper needs Chrome 95+.</p>

      <div v-if="store.global.recentColors.length" class="avemo-recent">
        <div class="avemo-recent__head">
          <span class="avemo-recent__label">Recent</span>
          <button
            type="button"
            class="avemo-btn is-ghost avemo-recent__clear"
            @click="store.clearRecentColors()"
          >
            Clear
          </button>
        </div>
        <div class="avemo-swatches">
          <button
            v-for="c in store.global.recentColors"
            :key="c"
            type="button"
            class="avemo-swatches__item"
            :style="{ background: c }"
            :title="c + ' — click to copy'"
            @click="copySwatch(c)"
          />
        </div>
      </div>
    </div>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Measure ──────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <Row label="Measure">
      <ToggleSwitch
        :model-value="store.tools.measure"
        @update:model-value="(v) => store.setMeasure(v)"
      />
    </Row>
    <p class="avemo-hint">Click an element, then hover another to read the gap. Click it again to reset.</p>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Rulers & guides ──────────────────────────────────────────────── -->
  <div class="avemo-section">
    <Row label="Rulers &amp; guides">
      <ToggleSwitch
        :model-value="store.config.rulers.enabled"
        @update:model-value="(v) => store.patchRulers({ enabled: v })"
      />
    </Row>
    <template v-if="store.config.rulers.enabled">
      <Row label="Crosshair">
        <ToggleSwitch
          :model-value="store.config.rulers.showCrosshair"
          @update:model-value="(v) => store.patchRulers({ showCrosshair: v })"
        />
      </Row>
      <Row label="Color">
        <ColorField
          :model-value="store.config.rulers.color"
          @update:model-value="(v) => store.patchRulers({ color: v })"
        />
      </Row>
      <Row :label="`Guides (${store.config.rulers.guides.length})`">
        <button
          type="button"
          class="avemo-btn"
          :disabled="!store.config.rulers.guides.length"
          @click="store.clearGuides()"
        >
          Clear
        </button>
      </Row>
      <p class="avemo-hint">Drag from a ruler to add a guide; drag it back to remove.</p>
    </template>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Scratchpad ───────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <div class="avemo-recent__head">
      <span class="avemo-section-label">Scratchpad</span>
      <div class="avemo-scratch__actions">
        <button
          type="button"
          class="avemo-btn is-ghost avemo-recent__clear"
          :disabled="!store.global.scratch"
          @click="copyScratch"
        >
          <component :is="scratchCopied ? Check : Copy" :size="12" />
          {{ scratchCopied ? 'Copied' : 'Copy' }}
        </button>
        <button
          type="button"
          class="avemo-btn is-ghost avemo-recent__clear"
          :disabled="!store.global.scratch"
          @click="store.setScratch('')"
        >
          Clear
        </button>
      </div>
    </div>
    <textarea
      class="avemo-scratchpad"
      placeholder="Jot notes, a prompt, hex values… kept across sites."
      spellcheck="false"
      :value="store.global.scratch"
      @input="store.setScratch(($event.target as HTMLTextAreaElement).value)"
    />
    <p class="avemo-hint">Saved automatically. Shared across every site.</p>
  </div>
</template>
