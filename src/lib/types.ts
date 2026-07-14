// ============================================================================
// Avemo Dev — shared type contracts
// Every module (store, overlays, panel, storage) imports from here. This is the
// single source of truth for the config/state shape.
// ============================================================================

export type OverlayKind = 'columns' | 'baseline' | 'rows' | 'outlines' | 'inspector'

export type GridAlign = 'left' | 'center' | 'right' | 'stretch'

// ── Column grid (Figma-style, viewport-anchored) ──────────────────────────
export interface GridBreakpoint {
  /** Applies when viewport width >= minWidth (px). Sorted ascending by the store. */
  minWidth: number
  count: number
  gutter: number
  margin: number
  /** px max content width; null = fill viewport minus margins. */
  maxWidth: number | null
}

export interface ColumnGridConfig {
  enabled: boolean
  count: number
  /** px between columns */
  gutter: number
  /** px outer side margin (left & right) */
  margin: number
  /** px max content width; null = fill viewport minus margins */
  maxWidth: number | null
  align: GridAlign
  /** column tint color (hex or rgb string) */
  color: string
  /** 0..1 */
  opacity: number
  /** when true, breakpoints override count/gutter/margin/maxWidth by viewport width */
  responsive: boolean
  breakpoints: GridBreakpoint[]
}

// ── Baseline grid (horizontal rhythm lines) ───────────────────────────────
export interface BaselineGridConfig {
  enabled: boolean
  /** px between baseline lines */
  step: number
  color: string
  opacity: number
  /** line thickness in px (usually 1) */
  thickness: number
  /** when true the lines scroll WITH the page content; when false they stay
   *  pinned to the viewport (fixed) */
  scrolls: boolean
}

// ── Row grid (horizontal bands) ───────────────────────────────────────────
export interface RowGridConfig {
  enabled: boolean
  /** px band height */
  height: number
  /** px gap between bands */
  gutter: number
  /** px top offset */
  offset: number
  color: string
  opacity: number
  /** when true the bands scroll WITH the page content; when false they stay
   *  pinned to the viewport (fixed) */
  scrolls: boolean
}

// ── Outlines (color-coded element borders) ────────────────────────────────
export interface OutlineConfig {
  /** outline block/container elements (div, section, main, header, nav, ul…) */
  containers: boolean
  /** outline text-bearing elements (p, span, h1–h6, a, li, label…) */
  text: boolean
  /** outline literally every element */
  all: boolean
  containerColor: string
  textColor: string
  allColor: string
}

// ── Hover inspector (VisBug-style readout) ────────────────────────────────
export interface InspectorConfig {
  enabled: boolean
  /** draw padding/margin bands around the hovered element */
  showBoxModel: boolean
  /** show font-family / size / line-height */
  showTypography: boolean
  /** show text & background color swatches */
  showColors: boolean
  /** show width × height */
  showSize: boolean
  /** list every class on the element (great for Tailwind); off = first class only */
  showAllClasses: boolean
  /** highlight/accent color */
  accentColor: string
}

// ── Rulers & guides ───────────────────────────────────────────────────────
export interface Guide {
  id: string
  /** 'x' = a vertical line at `pos` px from the left; 'y' = a horizontal line at `pos` px from the top */
  axis: 'x' | 'y'
  /** viewport px */
  pos: number
}

export interface RulersConfig {
  enabled: boolean
  /** follow the cursor with a crosshair + coordinate readout */
  showCrosshair: boolean
  color: string
  guides: Guide[]
}

// ── The full per-site overlay configuration ───────────────────────────────
export interface OverlayConfig {
  columns: ColumnGridConfig
  baseline: BaselineGridConfig
  rows: RowGridConfig
  outlines: OutlineConfig
  inspector: InspectorConfig
  rulers: RulersConfig
}

// ── Transient interactive tools (session-scoped, never persisted) ──────────
export interface ToolsState {
  /** measure mode: click an element to anchor, hover another to read the gap */
  measure: boolean
  /** grid "pick container" mode: next element click snaps the column grid to it */
  gridSnap: boolean
}

// ── Panel UI state ────────────────────────────────────────────────────────
export type PanelTab = 'grid' | 'overlays' | 'tools' | 'settings'

export interface PanelState {
  open: boolean
  minimized: boolean
  /** px from viewport left/top of the panel's top-left corner */
  x: number
  y: number
  activeTab: PanelTab
}

// ── Keyboard map (in-panel rebindable keys) ───────────────────────────────
export type KeymapAction =
  | 'toggle-columns'
  | 'toggle-baseline'
  | 'toggle-rows'
  | 'toggle-outlines'
  | 'toggle-inspector'
  | 'close-panel'

/** action -> single-key binding (lowercased KeyboardEvent.key), or null if unbound */
export type Keymap = Record<KeymapAction, string | null>

// ── Presets ───────────────────────────────────────────────────────────────
export interface Preset {
  id: string
  name: string
  builtin: boolean
  config: OverlayConfig
}

// ── Global (cross-site) settings ──────────────────────────────────────────
export interface GlobalSettings {
  theme: 'dark' | 'light'
  keymap: Keymap
  /** id of the preset last applied (for display only) */
  activePresetId: string | null
  /** user-saved presets (builtins live in defaults.ts, not persisted) */
  customPresets: Preset[]
  /** recent eyedropper colors (hex), most-recent first, capped */
  recentColors: string[]
  /** free-text scratchpad — a single note shared across all sites */
  scratch: string
}

// ── Per-site persisted record (chrome.storage.local key `site:<host>`) ─────
export interface SiteRecord {
  config: OverlayConfig
  panel: PanelState
  updatedAt: number
}
