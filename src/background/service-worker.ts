import { MSG, type ToggleReason, type CaptureVisibleResponse } from '@/lib/messaging'

// The worker's only job: turn the keyboard command / toolbar-icon click into a
// "toggle panel" message for the active tab's content script. The content script
// (declared for all http/https pages) owns everything else.

/** The built content-script file(s), read from the manifest so they stay correct
 *  across CRXJS's hashed filenames. */
function contentScriptFiles(): string[] {
  return chrome.runtime.getManifest().content_scripts?.[0]?.js ?? []
}

async function toggleActiveTab(reason: ToggleReason): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (!tab?.id) return
  try {
    await chrome.tabs.sendMessage(tab.id, { type: MSG.TOGGLE_PANEL, reason })
  } catch {
    // No content script yet — this happens on tabs that were already open when
    // the extension was installed/updated (declared scripts only inject on later
    // navigations). Inject once under activeTab, then retry.
    const files = contentScriptFiles()
    if (!files.length) return
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files })
      await chrome.tabs.sendMessage(tab.id, { type: MSG.TOGGLE_PANEL, reason })
    } catch {
      // chrome://, the Web Store, PDF viewer, view-source: — genuinely
      // uninjectable pages. Nothing we can do; fail silently.
    }
  }
}

// Full-page screenshot: the content script scrolls the page and asks us to grab
// each visible viewport (captureVisibleTab is only reachable from the worker). We
// capture the sender tab's window and hand back a PNG data URL. Chrome throttles
// this to ~2 calls/sec — the content script paces itself to stay under quota.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== MSG.CAPTURE_VISIBLE) return
  const windowId = sender.tab?.windowId
  const grab =
    windowId != null
      ? chrome.tabs.captureVisibleTab(windowId, { format: 'png' })
      : chrome.tabs.captureVisibleTab({ format: 'png' })
  grab
    .then((dataUrl) => sendResponse({ ok: true, dataUrl } satisfies CaptureVisibleResponse))
    .catch((e: unknown) =>
      sendResponse({
        ok: false,
        error: e instanceof Error ? e.message : String(e),
      } satisfies CaptureVisibleResponse),
    )
  return true // keep the message channel open for the async response
})

chrome.action.onClicked.addListener(() => {
  void toggleActiveTab('action-click')
})

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-panel') void toggleActiveTab('command')
})

// On install/update, wire up every already-open http/https tab so the icon and
// shortcut work immediately without a manual reload.
chrome.runtime.onInstalled.addListener(() => {
  const files = contentScriptFiles()
  if (!files.length) return
  chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] }, (tabs) => {
    for (const tab of tabs) {
      if (tab.id == null) continue
      chrome.scripting.executeScript({ target: { tabId: tab.id }, files }).catch(() => {
        // Restricted / discarded tab — skip.
      })
    }
  })
})
