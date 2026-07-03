// Messages passed between the background service worker and content scripts.

export type ToggleReason = 'command' | 'action-click'

export interface TogglePanelMessage {
  type: 'avemo:toggle-panel'
  reason?: ToggleReason
}

export type RuntimeMessage = TogglePanelMessage

export const MSG = {
  TOGGLE_PANEL: 'avemo:toggle-panel',
} as const
