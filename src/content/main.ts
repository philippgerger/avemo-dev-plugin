import { createPinia, setActivePinia } from 'pinia'
import { createApp, type App } from 'vue'
import Panel from '@/ui/Panel.vue'
import { createAvemoRoot } from './overlay-root'
import { createOverlayManager } from './overlay-manager'
import { installAutomation } from './automation'
import { useSettingsStore } from '@/stores/settings'
import { currentHost } from '@/lib/storage'
import { MSG, type RuntimeMessage } from '@/lib/messaging'
import type { KeymapAction } from '@/lib/types'

const BOOT_FLAG = '__avemoDevBooted'

async function boot(): Promise<void> {
  if ((window as unknown as Record<string, unknown>)[BOOT_FLAG]) return
  ;(window as unknown as Record<string, unknown>)[BOOT_FLAG] = true

  // Lets scripts and agents start a capture without opening the panel (see automation.ts).
  installAutomation(document)

  // Standalone Pinia (no root app yet) so the overlay manager reacts to the
  // store even before the panel UI is mounted.
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useSettingsStore()

  // Register the toggle listener SYNCHRONOUSLY — before the async hydrate below —
  // so a command / icon-click that arrives during hydration isn't dropped on the
  // floor. If it lands before we're ready, buffer it and replay once set up.
  let ready = false
  let pendingToggle = false
  let mountPanel: () => void = () => {}

  chrome.runtime.onMessage.addListener((msg: RuntimeMessage) => {
    if (msg?.type !== MSG.TOGGLE_PANEL) return
    if (!ready) {
      pendingToggle = true
      return
    }
    mountPanel()
    store.togglePanel()
  })

  await store.hydrate(currentHost())

  const root = createAvemoRoot(document)
  createOverlayManager({ overlayLayer: root.overlayLayer, doc: document })

  // Shield the panel from page-level wheel hijacking. Smooth-scroll libraries
  // (Lenis / Locomotive / fullPage) attach wheel handlers that preventDefault on
  // window/document and would otherwise swallow the panel's own scrolling. We
  // stop propagation — in the capture phase, ahead of those page handlers — only
  // for wheel events over our own UI, leaving the panel's native scroll intact.
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.composedPath().includes(root.host)) e.stopPropagation()
    },
    { capture: true, passive: true },
  )

  let app: App | null = null
  mountPanel = () => {
    if (app) return
    app = createApp(Panel)
    app.use(pinia)
    app.mount(root.uiLayer)
  }

  // Auto-restore: if this site had the panel open, bring it back.
  if (store.panel.open) mountPanel()

  // Replay a toggle that arrived while we were hydrating.
  ready = true
  if (pendingToggle) {
    pendingToggle = false
    mountPanel()
    store.togglePanel()
  }

  // In-panel single-key shortcuts. Active only while the panel is open, and
  // never while typing into a field (page's or ours — resolved via composedPath
  // so shadow-DOM inputs are seen through the retargeted event.target).
  window.addEventListener(
    'keydown',
    (e) => {
      if (!store.panel.open) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.composedPath()[0]
      if (target instanceof HTMLElement && isEditable(target)) return

      const key = e.key.toLowerCase()
      const km = store.global.keymap
      const action = (Object.keys(km) as KeymapAction[]).find((a) => km[a] === key)
      if (!action) return
      e.preventDefault()
      e.stopPropagation()
      runAction(store, action)
    },
    true,
  )
}

function runAction(store: ReturnType<typeof useSettingsStore>, action: KeymapAction): void {
  switch (action) {
    case 'toggle-columns':
      store.toggleOverlay('columns')
      break
    case 'toggle-baseline':
      store.toggleOverlay('baseline')
      break
    case 'toggle-rows':
      store.toggleOverlay('rows')
      break
    case 'toggle-outlines':
      store.toggleOverlay('outlines')
      break
    case 'toggle-inspector':
      store.toggleOverlay('inspector')
      break
    case 'close-panel':
      store.togglePanel(false)
      break
  }
}

function isEditable(el: HTMLElement): boolean {
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

void boot().catch(() => {
  // Never let a boot failure surface as an unhandled rejection.
})
