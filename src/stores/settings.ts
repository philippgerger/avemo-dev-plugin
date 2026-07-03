import { defineStore } from 'pinia'
import type {
  OverlayConfig,
  PanelState,
  GlobalSettings,
  Preset,
  PanelTab,
  KeymapAction,
  OverlayKind,
  ColumnGridConfig,
  BaselineGridConfig,
  RowGridConfig,
  OutlineConfig,
  InspectorConfig,
  SiteRecord,
} from '@/lib/types'
import {
  DEFAULT_CONFIG,
  DEFAULT_PANEL,
  DEFAULT_GLOBAL,
  BUILTIN_PRESETS,
  cloneConfig,
} from '@/lib/defaults'
import { loadSite, saveSite, clearSite, loadGlobal, saveGlobal } from '@/lib/storage'

interface SettingsState {
  config: OverlayConfig
  panel: PanelState
  global: GlobalSettings
  host: string
  hydrated: boolean
}

let saveTimer: ReturnType<typeof setTimeout> | null = null

export const useSettingsStore = defineStore('avemo', {
  state: (): SettingsState => ({
    config: cloneConfig(DEFAULT_CONFIG),
    panel: cloneConfig(DEFAULT_PANEL),
    global: cloneConfig(DEFAULT_GLOBAL),
    host: '',
    hydrated: false,
  }),

  getters: {
    /** Built-in presets first, then the user's saved ones. */
    presets(state): Preset[] {
      return [...BUILTIN_PRESETS, ...state.global.customPresets]
    },
    isAnyOverlayActive(state): boolean {
      const c = state.config
      return (
        c.columns.enabled ||
        c.baseline.enabled ||
        c.rows.enabled ||
        c.inspector.enabled ||
        c.outlines.containers ||
        c.outlines.text ||
        c.outlines.all
      )
    },
    activeOverlayCount(state): number {
      const c = state.config
      let n = 0
      if (c.columns.enabled) n++
      if (c.baseline.enabled) n++
      if (c.rows.enabled) n++
      if (c.inspector.enabled) n++
      if (c.outlines.containers || c.outlines.text || c.outlines.all) n++
      return n
    },
  },

  actions: {
    // ── Hydration + persistence ──────────────────────────────────────────
    async hydrate(host: string) {
      this.host = host
      this.global = await loadGlobal()
      const record = await loadSite(host)
      if (record) {
        this.config = { ...cloneConfig(DEFAULT_CONFIG), ...record.config }
        // ensure nested defaults for any newly-added fields
        this.config.columns = { ...cloneConfig(DEFAULT_CONFIG.columns), ...record.config.columns }
        this.config.baseline = { ...cloneConfig(DEFAULT_CONFIG.baseline), ...record.config.baseline }
        this.config.rows = { ...cloneConfig(DEFAULT_CONFIG.rows), ...record.config.rows }
        this.config.outlines = { ...cloneConfig(DEFAULT_CONFIG.outlines), ...record.config.outlines }
        this.config.inspector = { ...cloneConfig(DEFAULT_CONFIG.inspector), ...record.config.inspector }
        this.panel = { ...cloneConfig(DEFAULT_PANEL), ...record.panel }
      }
      this.hydrated = true
    },

    persist() {
      if (!this.hydrated) return
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(() => {
        const record: SiteRecord = {
          config: cloneConfig(this.config),
          panel: cloneConfig(this.panel),
          updatedAt: Date.now(),
        }
        void saveSite(this.host, record)
      }, 250)
    },

    persistGlobal() {
      if (!this.hydrated) return
      void saveGlobal(cloneConfig(this.global))
    },

    // ── Panel ─────────────────────────────────────────────────────────────
    setTab(tab: PanelTab) {
      this.panel.activeTab = tab
      this.persist()
    },
    togglePanel(force?: boolean) {
      this.panel.open = force ?? !this.panel.open
      if (this.panel.open) this.panel.minimized = false
      this.persist()
    },
    setMinimized(v: boolean) {
      this.panel.minimized = v
      this.persist()
    },
    setPanelPos(x: number, y: number) {
      this.panel.x = x
      this.panel.y = y
      this.persist()
    },

    // ── Overlay mutations ───────────────────────────────────────────────
    patchColumns(patch: Partial<ColumnGridConfig>) {
      Object.assign(this.config.columns, patch)
      this.persist()
    },
    patchBaseline(patch: Partial<BaselineGridConfig>) {
      Object.assign(this.config.baseline, patch)
      this.persist()
    },
    patchRows(patch: Partial<RowGridConfig>) {
      Object.assign(this.config.rows, patch)
      this.persist()
    },
    patchOutlines(patch: Partial<OutlineConfig>) {
      Object.assign(this.config.outlines, patch)
      this.persist()
    },
    patchInspector(patch: Partial<InspectorConfig>) {
      Object.assign(this.config.inspector, patch)
      this.persist()
    },

    /** Toggle an overlay family on/off (used by keymap + top-level toggles). */
    toggleOverlay(kind: OverlayKind) {
      const c = this.config
      switch (kind) {
        case 'columns':
          c.columns.enabled = !c.columns.enabled
          break
        case 'baseline':
          c.baseline.enabled = !c.baseline.enabled
          break
        case 'rows':
          c.rows.enabled = !c.rows.enabled
          break
        case 'inspector':
          c.inspector.enabled = !c.inspector.enabled
          break
        case 'outlines': {
          const on = c.outlines.containers || c.outlines.text || c.outlines.all
          c.outlines.containers = !on
          c.outlines.text = false
          c.outlines.all = false
          break
        }
      }
      this.persist()
    },

    // ── Presets ───────────────────────────────────────────────────────────
    applyPreset(id: string) {
      const preset = this.presets.find((p) => p.id === id)
      if (!preset) return
      this.config = cloneConfig(preset.config)
      this.global.activePresetId = id
      this.persist()
      this.persistGlobal()
    },
    saveCurrentAsPreset(name: string) {
      const id = `custom-${Date.now().toString(36)}`
      const preset: Preset = { id, name: name.trim() || 'Untitled', builtin: false, config: cloneConfig(this.config) }
      this.global.customPresets.push(preset)
      this.global.activePresetId = id
      this.persistGlobal()
      return id
    },
    deletePreset(id: string) {
      const i = this.global.customPresets.findIndex((p) => p.id === id)
      if (i >= 0) this.global.customPresets.splice(i, 1)
      if (this.global.activePresetId === id) this.global.activePresetId = null
      this.persistGlobal()
    },

    // ── Reset / settings ──────────────────────────────────────────────────
    resetSite() {
      this.config = cloneConfig(DEFAULT_CONFIG)
      void clearSite(this.host)
      this.persist()
    },
    setKeymap(action: KeymapAction, key: string | null) {
      this.global.keymap[action] = key
      this.persistGlobal()
    },
    setTheme(theme: 'dark' | 'light') {
      this.global.theme = theme
      this.persistGlobal()
    },
  },
})
