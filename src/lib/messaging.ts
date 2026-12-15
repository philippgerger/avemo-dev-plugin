// Messages passed between the background service worker and content scripts.

export type ToggleReason = 'command' | 'action-click'

export interface TogglePanelMessage {
  type: 'avemo:toggle-panel'
  reason?: ToggleReason
}

export type RuntimeMessage = TogglePanelMessage

// Content script → background: capture the whole page with the Chrome debugger
// (Page.captureScreenshot + captureBeyondViewport) and save it as PNG file(s). Long
// pages are saved as numbered tiles, never scaled down.
export interface CapturePageMessage {
  type: 'avemo:capture-page'
  /** page width in CSS px (the part of the page to capture) */
  width: number
  /** full page height in CSS px */
  height: number
  /** set when the page scrolls inside a container: the full content height in CSS px */
  fitHeight?: number
  /** the window's inner width in CSS px (used together with fitHeight) */
  viewWidth?: number
  /** file name prefix, e.g. "example.com-fullpage-20261214-101500" */
  baseName: string
}
export interface CapturePageResponse {
  ok: boolean
  error?: string
  /** number of PNG files saved */
  files?: number
  /** width x height in device pixels of the whole page, as saved */
  pixelWidth?: number
  pixelHeight?: number
}

// Background → content script: how many tiles are done.
export interface CaptureProgressMessage {
  type: 'avemo:capture-progress'
  done: number
  total: number
}

export const MSG = {
  TOGGLE_PANEL: 'avemo:toggle-panel',
  CAPTURE_PAGE: 'avemo:capture-page',
  CAPTURE_PROGRESS: 'avemo:capture-progress',
} as const
