// Messages passed between the background service worker and content scripts.

export type ToggleReason = 'command' | 'action-click'

export interface TogglePanelMessage {
  type: 'avemo:toggle-panel'
  reason?: ToggleReason
}

export type RuntimeMessage = TogglePanelMessage

// Content script → background: grab the tab's currently-visible viewport as a PNG
// data URL (the full-page screenshot tool stitches these tiles together).
export interface CaptureVisibleMessage {
  type: 'avemo:capture-visible'
}
export interface CaptureVisibleResponse {
  ok: boolean
  dataUrl?: string
  error?: string
}

export const MSG = {
  TOGGLE_PANEL: 'avemo:toggle-panel',
  CAPTURE_VISIBLE: 'avemo:capture-visible',
} as const
