import { MSG, type ToggleReason, type CapturePageMessage } from '@/lib/messaging'
import { capturePage } from './capture'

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

// Full-page screenshot: the content script prepares the page (lazy images, fixed
// headers) and sends us its size; we render it with the Chrome debugger and save the
// PNG file(s). See ./capture.ts.
chrome.runtime.onMessage.addListener((msg: CapturePageMessage, sender, sendResponse) => {
  if (msg?.type !== MSG.CAPTURE_PAGE) return
  const tabId = sender.tab?.id
  if (tabId == null) {
    sendResponse({ ok: false, error: 'No tab to capture.' })
    return
  }
  void capturePage(tabId, msg).then(sendResponse)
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
