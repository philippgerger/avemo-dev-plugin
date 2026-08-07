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
  RulersConfig,
  ToolsState,
  SiteRecord,
} from '@/lib/types'
import {
  DEFAULT_CONFIG,
  DEFAULT_PANEL,
  DEFAULT_GLOBAL,
  DEFAULT_TOOLS,
  BUILTIN_PRESETS,
  cloneConfig,
} from '@/lib/defaults'
import { loadSite, saveSite, clearSite, loadGlobal, saveGlobal } from '@/lib/storage'

interface SettingsState {
  config: OverlayConfig
  panel: PanelState
  global: GlobalSettings
  /** transient interactive tools — never persisted, reset each load */
  tools: ToolsState
  host: string
  hydrated: boolean
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let globalSaveTimer: ReturnType<typeof setTimeout> | null = null
let guideSeq = 0

export const useSettingsStore = defineStore('avemo', {
  state: (): SettingsState => ({
    config: cloneConfig(DEFAULT_CONFIG),
    panel: cloneConfig(DEFAULT_PANEL),
    global: cloneConfig(DEFAULT_GLOBAL),
    tools: cloneConfig(DEFAULT_TOOLS),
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
        c.rulers.enabled ||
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
      if (c.rulers.enabled) n++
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
        this.config.rulers = { ...cloneConfig(DEFAULT_CONFIG.rulers), ...record.config.rulers }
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

    /** Debounced global save — for high-frequency edits like scratchpad typing. */
    persistGlobalDebounced() {
      if (!this.hydrated) return
      if (globalSaveTimer) clearTimeout(globalSaveTimer)
      globalSaveTimer = setTimeout(() => {
        void saveGlobal(cloneConfig(this.global))
      }, 300)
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
    patchRulers(patch: Partial<RulersConfig>) {
      Object.assign(this.config.rulers, patch)
      this.persist()
    },

    // ── Guides (persisted per-site inside rulers) ────────────────────────
    addGuide(axis: 'x' | 'y', pos: number): string {
      const id = `g-${Date.now().toString(36)}-${guideSeq++}`
      this.config.rulers.guides.push({ id, axis, pos: Math.round(pos) })
      this.persist()
      return id
    },
    updateGuide(id: string, pos: number) {
      const g = this.config.rulers.guides.find((x) => x.id === id)
      if (g) {
        g.pos = Math.round(pos)
        this.persist()
      }
    },
    removeGuide(id: string) {
      const i = this.config.rulers.guides.findIndex((x) => x.id === id)
      if (i >= 0) {
        this.config.rulers.guides.splice(i, 1)
        this.persist()
      }
    },
    clearGuides() {
      this.config.rulers.guides = []
      this.persist()
    },

    // ── Transient tools (not persisted) ──────────────────────────────────
    setMeasure(v: boolean) {
      this.tools.measure = v
      if (v) this.tools.gridSnap = false
    },
    setGridSnap(v: boolean) {
      this.tools.gridSnap = v
      if (v) this.tools.measure = false
    },

    // ── Eyedropper recent colors (global) ────────────────────────────────
    addRecentColor(hex: string) {
      const c = hex.toLowerCase()
      const list = this.global.recentColors.filter((x) => x.toLowerCase() !== c)
      list.unshift(hex)
      this.global.recentColors = list.slice(0, 10)
      this.persistGlobal()
    },
    clearRecentColors() {
      this.global.recentColors = []
      this.persistGlobal()
    },

    // ── Scratchpad (a single note, global across sites) ───────────────────
    setScratch(text: string) {
      this.global.scratch = text
      this.persistGlobalDebounced()
    },

    // ── Grid snap: match the column grid to a picked element's box ────────
    snapColumnsToRect(rect: { left: number; width: number }) {
      Object.assign(this.config.columns, {
        enabled: true,
        // Leave responsive mode — resolveColumns ignores margin/maxWidth while
        // responsive+breakpoints are set, so the snap would otherwise do nothing.
        responsive: false,
        align: 'left' as const,
        margin: Math.max(0, Math.round(rect.left)),
        maxWidth: Math.max(1, Math.round(rect.width)),
      })
      this.tools.gridSnap = false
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
