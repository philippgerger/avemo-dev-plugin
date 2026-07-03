<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { Minus, X } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { clamp } from '@/lib/color'
import GridSection from './sections/GridSection.vue'
import OverlaysSection from './sections/OverlaysSection.vue'
import ToolsSection from './sections/ToolsSection.vue'
import SettingsSection from './sections/SettingsSection.vue'

const store = useSettingsStore()

const PANEL_W = 320
const EDGE = 16 // viewport inset kept on every side

// Reactive viewport size so the panel re-clamps on resize.
const winW = ref(window.innerWidth)
const winH = ref(window.innerHeight)
function onResize() {
  winW.value = window.innerWidth
  winH.value = window.innerHeight
}
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => window.removeEventListener('resize', onResize))

// x < 0 is the "unplaced" sentinel → dock top-right. Otherwise use the stored
// coordinate, clamped so the panel can never sit off-screen.
const posStyle = computed(() => {
  const { x, y } = store.panel
  const maxX = Math.max(EDGE, winW.value - PANEL_W - EDGE)
  const maxY = Math.max(EDGE, winH.value - 56)
  if (x < 0) {
    return { left: `${maxX}px`, top: `${clamp(y, EDGE, maxY)}px` }
  }
  return { left: `${clamp(x, 0, maxX)}px`, top: `${clamp(y, 0, maxY)}px` }
})

// ── Dragging ───────────────────────────────────────────────────────────────
const panelRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
let startX = 0
let startY = 0
let originX = 0
let originY = 0

function onPointerDown(e: PointerEvent) {
  // Left button only, and never when starting on an action button.
  if (e.button !== 0) return
  if ((e.target as HTMLElement).closest('.avemo-iconbtn')) return
  const rect = panelRef.value?.getBoundingClientRect()
  if (!rect) return
  dragging.value = true
  startX = e.clientX
  startY = e.clientY
  originX = rect.left
  originY = rect.top
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  e.preventDefault()
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  const maxX = Math.max(0, winW.value - PANEL_W - EDGE)
  const maxY = Math.max(0, winH.value - 44) // keep the header on-screen
  const nx = clamp(originX + (e.clientX - startX), 0, maxX)
  const ny = clamp(originY + (e.clientY - startY), 0, maxY)
  store.setPanelPos(nx, ny)
}

function onPointerUp(e: PointerEvent) {
  if (!dragging.value) return
  dragging.value = false
  ;(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId)
}
</script>

<template>
  <div
    v-if="store.panel.open"
    ref="panelRef"
    class="avemo-panel"
    :class="{
      'is-minimized': store.panel.minimized,
      'avemo-theme-light': store.global.theme === 'light',
    }"
    :style="posStyle"
  >
    <div
      class="avemo-panel__header"
      :class="{ 'is-dragging': dragging }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <div class="avemo-brand">
        <span class="avemo-brand__mark" aria-hidden="true">
          <svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
            <g transform="translate(20.4 30) scale(0.0429)" fill="currentColor">
              <path
                d="M1294.325,793.123c331.218-99.734,601.062-378.158,729.827-742.101,4.148-11.676-7.835-22.046-16.285-14.134-128.485,120.471-290.308,217.129-473.869,280.578-9.756,3.354-17.513,11.881-21.073,22.967-63.193,197.951-160.798,354.192-277.684,440.839-1.46.794-2.74,1.946-3.764,3.329-2.021,2.481-2.968,5.5-3.021,8.518h0s0,.003,0,.004,0,.003,0,.004h0c.053,3.019,1,6.037,3.021,8.518,1.024,1.383,2.304,2.535,3.764,3.329,116.886,86.647,214.492,242.888,277.684,440.839,3.559,11.086,11.317,19.613,21.073,22.967,183.561,63.449,345.384,160.107,473.869,280.578,8.45,7.912,20.433-2.458,16.285-14.134-128.765-363.942-398.61-642.367-729.827-742.101Z"
              />
              <path
                d="M1524.218,1297.969c-3.534-12.137-12.06-21.457-22.686-24.862-147.495-47.211-308.251-73.224-476.508-73.383v-.003c-168.274.154-329.047,26.168-476.557,73.384-10.626,3.405-19.152,12.726-22.686,24.862-22.404,77.25-39.687,160.261-51.005,247.548-1.383,10.651,7.861,18.922,16.311,14.569,162.832-84.13,343.56-131.088,533.888-131.352v.002c190.346.256,371.091,47.215,533.937,131.353,8.45,4.353,17.693-3.918,16.311-14.569-11.317-87.287-28.6-170.298-51.005-247.548Z"
              />
              <path
                d="M537.074,1245.809c63.193-197.951,160.798-354.191,277.684-440.838,1.46-.794,2.74-1.946,3.764-3.329,2.02-2.48,2.967-5.496,3.021-8.513h.001s0-.005,0-.007c0-.003,0-.005,0-.007h-.001c-.054-3.017-1.001-6.033-3.021-8.513-1.024-1.383-2.304-2.535-3.764-3.329-116.886-86.647-214.492-242.888-277.684-440.838-3.559-11.087-11.317-19.613-21.073-22.967C332.44,254.02,170.617,157.361,42.132,36.891c-8.45-7.912-20.433,2.458-16.285,14.134,128.764,363.939,398.604,642.361,729.818,742.098C424.452,892.859,154.611,1171.281,25.848,1535.221c-4.148,11.676,7.835,22.045,16.285,14.134,128.485-120.471,290.308-217.129,473.869-280.578,9.756-3.354,17.513-11.881,21.073-22.967Z"
              />
              <path
                d="M525.782,288.279c3.534,12.137,12.06,21.457,22.686,24.862,147.51,47.215,308.282,73.23,476.557,73.384v-.003c168.256-.159,329.012-26.172,476.508-73.383,10.626-3.406,19.152-12.726,22.686-24.862,22.404-77.25,39.687-160.261,51.005-247.548,1.383-10.652-7.861-18.922-16.311-14.569-162.846,84.137-343.591,131.097-533.937,131.353v.002c-190.328-.264-371.056-47.222-533.888-131.352-8.45-4.353-17.693,3.918-16.311,14.569,11.317,87.287,28.6,170.298,51.005,247.548Z"
              />
            </g>
          </svg>
        </span>
        <span class="avemo-panel__title">Avemo Dev</span>
      </div>

      <div class="avemo-panel__actions">
        <button
          type="button"
          class="avemo-iconbtn"
          :class="{ 'is-on': store.panel.minimized }"
          title="Minimize"
          @click="store.setMinimized(!store.panel.minimized)"
        >
          <Minus :size="15" />
        </button>
        <button
          type="button"
          class="avemo-iconbtn is-close"
          title="Close"
          @click="store.togglePanel(false)"
        >
          <X :size="15" />
        </button>
      </div>
    </div>

    <template v-if="!store.panel.minimized">
      <div class="avemo-tabs">
        <div class="seg-toggle">
          <button
            type="button"
            :class="{ on: store.panel.activeTab === 'grid' }"
            @click="store.setTab('grid')"
          >
            Grid
          </button>
          <button
            type="button"
            :class="{ on: store.panel.activeTab === 'overlays' }"
            @click="store.setTab('overlays')"
          >
            Overlays
          </button>
          <button
            type="button"
            :class="{ on: store.panel.activeTab === 'tools' }"
            @click="store.setTab('tools')"
          >
            Tools
          </button>
          <button
            type="button"
            :class="{ on: store.panel.activeTab === 'settings' }"
            @click="store.setTab('settings')"
          >
            Settings
          </button>
        </div>
      </div>

      <div class="avemo-panel__body">
        <GridSection v-if="store.panel.activeTab === 'grid'" />
        <OverlaysSection v-else-if="store.panel.activeTab === 'overlays'" />
        <ToolsSection v-else-if="store.panel.activeTab === 'tools'" />
        <SettingsSection v-else />
      </div>
    </template>
  </div>
</template>
