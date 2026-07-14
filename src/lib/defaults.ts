import type {
  OverlayConfig,
  PanelState,
  GlobalSettings,
  Keymap,
  Preset,
  ToolsState,
} from './types'

// Avemo brand-ish overlay colors.
export const COLORS = {
  column: '#3874ff', // avemostudio DebugGrid blue
  baseline: '#ff5c7a', // warm rhythm lines
  row: '#22d3aa', // teal bands
  container: '#3874ff', // container outlines (blue)
  text: '#22c55e', // text outlines (green)
  all: '#ff0033', // every-element outlines (red — matches DebugGrid)
  inspector: '#3874ff', // hover highlight
}

// ── Default per-site overlay config ───────────────────────────────────────
export const DEFAULT_CONFIG: OverlayConfig = {
  columns: {
    enabled: false,
    count: 12,
    gutter: 16,
    margin: 16,
    maxWidth: null,
    align: 'stretch',
    color: COLORS.column,
    opacity: 0.15,
    responsive: false,
    breakpoints: [
      { minWidth: 0, count: 4, gutter: 16, margin: 16, maxWidth: null },
      { minWidth: 768, count: 8, gutter: 16, margin: 24, maxWidth: null },
      { minWidth: 1200, count: 12, gutter: 16, margin: 24, maxWidth: null },
    ],
  },
  baseline: {
    enabled: false,
    step: 8,
    color: COLORS.baseline,
    opacity: 0.35,
    thickness: 1,
    scrolls: false,
  },
  rows: {
    enabled: false,
    height: 24,
    gutter: 8,
    offset: 0,
    color: COLORS.row,
    opacity: 0.12,
    scrolls: false,
  },
  outlines: {
    containers: false,
    text: false,
    all: false,
    containerColor: COLORS.container,
    textColor: COLORS.text,
    allColor: COLORS.all,
  },
  inspector: {
    enabled: false,
    showBoxModel: true,
    showTypography: true,
    showColors: true,
    showSize: true,
    showAllClasses: false,
    accentColor: COLORS.inspector,
  },
  rulers: {
    enabled: false,
    showCrosshair: true,
    color: COLORS.inspector,
    guides: [],
  },
}

// Transient interactive tools — reset every load, never persisted.
export const DEFAULT_TOOLS: ToolsState = {
  measure: false,
  gridSnap: false,
}

// ── Default panel state ───────────────────────────────────────────────────
export const DEFAULT_PANEL: PanelState = {
  open: false,
  minimized: false,
  x: -1, // -1 = auto-place at top-right on first mount
  y: 16,
  activeTab: 'grid',
}

// ── Default keymap (in-panel rebindable single keys) ──────────────────────
export const DEFAULT_KEYMAP: Keymap = {
  'toggle-columns': 'g',
  'toggle-baseline': 'b',
  'toggle-rows': 'r',
  'toggle-outlines': 'o',
  'toggle-inspector': 'i',
  'close-panel': 'escape',
}

export const DEFAULT_GLOBAL: GlobalSettings = {
  theme: 'dark',
  keymap: { ...DEFAULT_KEYMAP },
  activePresetId: 'avemo-12',
  customPresets: [],
  recentColors: [],
  scratch: '',
}

// Deep clone helper so presets/defaults are never mutated by reference.
// NOTE: uses a JSON round-trip rather than structuredClone on purpose — the store
// clones Vue *reactive proxies* (structuredClone throws DataCloneError on those),
// and the config is strictly JSON-serialisable data (numbers/strings/bools/null/arrays).
export function cloneConfig<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

// ── Built-in presets (not persisted; always available) ────────────────────
export const BUILTIN_PRESETS: Preset[] = [
  {
    id: 'avemo-12',
    name: 'Avemo 12-col',
    builtin: true,
    config: {
      ...cloneConfig(DEFAULT_CONFIG),
      columns: {
        ...cloneConfig(DEFAULT_CONFIG.columns),
        enabled: true,
        count: 12,
        gutter: 16,
        margin: 16,
        maxWidth: null,
        align: 'stretch',
      },
    },
  },
  {
    id: 'baseline-8',
    name: '8pt baseline',
    builtin: true,
    config: {
      ...cloneConfig(DEFAULT_CONFIG),
      baseline: { ...cloneConfig(DEFAULT_CONFIG.baseline), enabled: true, step: 8 },
    },
  },
  {
    id: 'baseline-4',
    name: '4pt baseline',
    builtin: true,
    config: {
      ...cloneConfig(DEFAULT_CONFIG),
      baseline: { ...cloneConfig(DEFAULT_CONFIG.baseline), enabled: true, step: 4 },
    },
  },
  {
    id: 'centered-1200',
    name: 'Centered 1200 · 12',
    builtin: true,
    config: {
      ...cloneConfig(DEFAULT_CONFIG),
      columns: {
        ...cloneConfig(DEFAULT_CONFIG.columns),
        enabled: true,
        count: 12,
        gutter: 24,
        margin: 24,
        maxWidth: 1200,
        align: 'center',
      },
    },
  },
]
