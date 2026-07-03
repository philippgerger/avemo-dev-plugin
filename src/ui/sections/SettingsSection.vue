<script setup lang="ts">
import { ref, onBeforeUnmount, nextTick } from 'vue'
import { RotateCcw } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import type { KeymapAction } from '@/lib/types'
import Row from '../components/Row.vue'

const store = useSettingsStore()

// Friendly labels for each rebindable action, in display order.
const ACTIONS: { action: KeymapAction; label: string }[] = [
  { action: 'toggle-columns', label: 'Columns' },
  { action: 'toggle-baseline', label: 'Baseline' },
  { action: 'toggle-rows', label: 'Rows' },
  { action: 'toggle-outlines', label: 'Outlines' },
  { action: 'toggle-inspector', label: 'Inspector' },
  { action: 'close-panel', label: 'Close panel' },
]

// Pretty-print a stored key (always lowercased) for the <kbd> chip.
const KEY_LABELS: Record<string, string> = {
  escape: 'Esc',
  ' ': 'Space',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
}
function keyLabel(key: string | null): string {
  if (!key) return '—'
  return KEY_LABELS[key] ?? key
}

// ── Rebind capture ─────────────────────────────────────────────────────────
// While capturing we focus a hidden input so the content script's global
// key-handler treats the event target as editable and ignores it — otherwise
// pressing a bound key (or Escape) would fire its overlay action mid-rebind.
const capturing = ref<KeymapAction | null>(null)
const captureInput = ref<HTMLInputElement | null>(null)
let captureHandler: ((e: KeyboardEvent) => void) | null = null

function beginCapture(action: KeymapAction) {
  cancelCapture()
  capturing.value = action
  captureHandler = (e: KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // Wait for a real key — ignore lone modifier presses.
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return
    if (e.key === 'Escape') {
      cancelCapture()
      return
    }
    store.setKeymap(action, e.key.toLowerCase())
    cancelCapture()
  }
  window.addEventListener('keydown', captureHandler, true)
  void nextTick(() => captureInput.value?.focus())
}

function cancelCapture() {
  if (captureHandler) {
    window.removeEventListener('keydown', captureHandler, true)
    captureHandler = null
  }
  capturing.value = null
}

onBeforeUnmount(cancelCapture)
</script>

<template>
  <!-- Hidden focus trap that keeps the page's key-handler dormant while binding. -->
  <input
    v-if="capturing"
    ref="captureInput"
    aria-hidden="true"
    style="position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0"
  />

  <!-- ── Theme ────────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <span class="avemo-section-label">Appearance</span>
    <div class="avemo-row is-stacked">
      <span class="avemo-row__label">Theme</span>
      <div class="seg-toggle">
        <button
          type="button"
          :class="{ on: store.global.theme === 'dark' }"
          @click="store.setTheme('dark')"
        >
          Dark
        </button>
        <button
          type="button"
          :class="{ on: store.global.theme === 'light' }"
          @click="store.setTheme('light')"
        >
          Light
        </button>
      </div>
    </div>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Shortcuts ────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <span class="avemo-section-label">Shortcuts</span>
    <p class="avemo-hint">
      Open or close the panel with <span class="avemo-kbd">⌘⇧Y</span>
      (<span class="avemo-kbd">Ctrl⇧Y</span>). Rebind at chrome://extensions/shortcuts.
    </p>

    <Row v-for="item in ACTIONS" :key="item.action" :label="item.label">
      <button
        type="button"
        class="avemo-kbd"
        :title="capturing === item.action ? 'Press a key… (Esc to cancel)' : 'Click to rebind'"
        @click="beginCapture(item.action)"
      >
        {{ capturing === item.action ? '…' : keyLabel(store.global.keymap[item.action]) }}
      </button>
    </Row>
  </div>

  <hr class="avemo-divider" />

  <!-- ── Reset ────────────────────────────────────────────────────────── -->
  <div class="avemo-section">
    <button class="avemo-btn is-danger is-block" type="button" @click="store.resetSite()">
      <RotateCcw :size="14" />
      Reset this site
    </button>
    <p class="avemo-hint">
      Avemo Dev — part of
      <a
        class="avemo-link"
        href="https://avemostudio.com"
        target="_blank"
        rel="noopener noreferrer"
      >avemostudio.com</a>
    </p>
  </div>
</template>
