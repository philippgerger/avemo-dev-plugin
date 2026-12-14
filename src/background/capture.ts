import { planTiles } from '@/lib/tiles'
import type { CapturePageMessage, CapturePageResponse, CaptureProgressMessage } from '@/lib/messaging'
import { MSG } from '@/lib/messaging'

// Full-page screenshot, done by the browser instead of by stitching.
//
// Chrome's debugger can render any part of the page, below the fold included, straight
// to a PNG (Page.captureScreenshot with captureBeyondViewport + a clip). So there is no
// scroll-and-stitch and no giant canvas to shrink: every tile is a clip of the page at
// full resolution, and pages too tall for one image are saved as numbered tiles.
//
// The debugger shows Chrome's "started debugging this browser" bar while it runs.

/** Every file is saved at Retina sharpness: 2 device pixels per CSS pixel, on any screen. */
const SCALE = 2

const PROTOCOL = '1.3'

/** Tabs we have attached to, so we always let go again. */
const attached = new Set<number>()

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0')
}

async function attach(tabId: number): Promise<void> {
  await chrome.debugger.attach({ tabId }, PROTOCOL)
  attached.add(tabId)
}

async function detach(tabId: number): Promise<void> {
  if (!attached.delete(tabId)) return
  try {
    await chrome.debugger.detach({ tabId })
  } catch {
    // Already detached (tab closed, user pressed Cancel on the bar). Nothing to do.
  }
}

async function saveTile(base64: string, filename: string): Promise<void> {
  await chrome.downloads.download({
    url: `data:image/png;base64,${base64}`,
    filename,
    conflictAction: 'uniquify',
    saveAs: false,
  })
}

function progress(tabId: number, done: number, total: number): void {
  const msg: CaptureProgressMessage = { type: MSG.CAPTURE_PROGRESS, done, total }
  chrome.tabs.sendMessage(tabId, msg).catch(() => {
    // The panel may have been closed meanwhile; the capture still finishes.
  })
}

export async function capturePage(tabId: number, m: CapturePageMessage): Promise<CapturePageResponse> {
  const scale = SCALE
  // A page that scrolls inside a container is captured by making the window as tall as its
  // content (the debugger resizes the viewport for this capture only).
  const height = m.fitHeight && m.fitHeight > m.height ? m.fitHeight : m.height
  const tiles = planTiles(height, scale)

  try {
    await attach(tabId)
    // Render at 2x whatever the real screen is, so a normal 1x monitor still gives a
    // sharp file (and sites send their 2x images). width/height 0 keep the window size.
    await chrome.debugger.sendCommand({ tabId }, 'Emulation.setDeviceMetricsOverride', {
      width: m.fitHeight ? (m.viewWidth ?? 0) : 0,
      height: m.fitHeight ? Math.round(height) : 0,
      deviceScaleFactor: scale,
      mobile: false,
    })
    await new Promise((r) => setTimeout(r, m.fitHeight ? 1000 : 600)) // let 2x images arrive and the layout settle
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]
      const shot = (await chrome.debugger.sendCommand({ tabId }, 'Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: true,
        clip: { x: 0, y: t.y, width: m.width, height: t.height, scale: 1 },
      })) as { data: string }
      const name =
        tiles.length === 1
          ? `${m.baseName}.png`
          : `${m.baseName}/${m.baseName}-${pad(i + 1)}.png`
      await saveTile(shot.data, name)
      progress(tabId, i + 1, tiles.length)
    }
    return {
      ok: true,
      files: tiles.length,
      pixelWidth: Math.round(m.width * scale),
      pixelHeight: Math.round(height * scale),
    }
  } catch (e) {
    const text = e instanceof Error ? e.message : String(e)
    const busy = /already attached|another debugger/i.test(text)
    return {
      ok: false,
      error: busy
        ? 'Another debugger is attached to this tab. Close other debugging tools and try again.'
        : text,
    }
  } finally {
    await detach(tabId)
  }
}

// If the user dismisses the debugging bar, forget the tab so a later capture can attach.
chrome.debugger.onDetach.addListener((source) => {
  if (source.tabId != null) attached.delete(source.tabId)
})
