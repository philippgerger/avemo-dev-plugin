import { MSG, type CapturePageMessage, type CapturePageResponse, type CaptureProgressMessage } from './messaging'
import { HOST_ID, hideHost } from './host'

// Full-page screenshot. This file only PREPARES the page and asks the background worker
// to render it: the worker uses the Chrome debugger (Page.captureScreenshot with
// captureBeyondViewport) to cut the page into PNG tiles at full resolution and saves
// them. There is no scroll-and-stitch and no giant canvas, so long pages stay sharp.
// See src/background/capture.ts.

export interface CaptureProgress {
  /** tiles saved so far */
  done: number
  /** total tiles to save */
  total: number
}

export interface CaptureResult {
  ok: boolean
  error?: string
  /** number of PNG files saved (more than 1 when the page is very tall) */
  files?: number
  /** size of the whole page as saved, in device pixels */
  pixelWidth?: number
  pixelHeight?: number
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

function pageHeight(): number {
  const docEl = document.documentElement
  const body = document.body
  return Math.max(
    docEl.scrollHeight,
    docEl.offsetHeight,
    docEl.clientHeight,
    body?.scrollHeight ?? 0,
    body?.offsetHeight ?? 0,
  )
}

function baseName(): string {
  const host = (location.hostname || 'page').replace(/^www\./, '')
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const date = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const time = `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  // The page path in the name tells captures of different pages of one site apart.
  const path = location.pathname.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 50)
  return `${host}${path ? '-' + path : ''}-fullpage-${date}-${time}`
}

// Scroll the whole page in steps so lazy images and scroll-triggered content load.
async function scrollThrough(): Promise<void> {
  for (const img of document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) {
    img.loading = 'eager'
  }
  const step = Math.max(200, Math.round(window.innerHeight * 0.75))
  const started = Date.now()
  // Cap the walk so an endless feed cannot keep us here forever.
  for (let y = 0; y < Math.min(pageHeight(), 60_000) && Date.now() - started < 60_000; y += step) {
    window.scrollTo(0, y)
    await sleep(140)
  }
  window.scrollTo(0, pageHeight())
  await sleep(400)
}

// Some sites keep the document one screen tall and scroll an inner container instead.
// A normal full-page capture would only see one screen, so find that container.
function findInnerScroller(): HTMLElement | null {
  const docH = pageHeight()
  let best: HTMLElement | null = null
  for (const el of Array.from(document.body?.querySelectorAll<HTMLElement>('*') ?? [])) {
    if (el.id === HOST_ID) continue
    const cs = getComputedStyle(el)
    if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue
    if (el.clientHeight < window.innerHeight * 0.8 || el.clientWidth < window.innerWidth * 0.8) continue
    if (el.scrollHeight > el.clientHeight + 50 && (!best || el.scrollHeight > best.scrollHeight)) best = el
  }
  return best && docH < best.scrollHeight - 50 ? best : null
}

async function scrollInner(el: HTMLElement): Promise<void> {
  const step = Math.max(200, Math.round(window.innerHeight * 0.75))
  const started = Date.now()
  for (let y = 0; y < Math.min(el.scrollHeight, 60_000) && Date.now() - started < 60_000; y += step) {
    el.scrollTop = y
    await sleep(140)
  }
  el.scrollTop = el.scrollHeight
  await sleep(300)
  el.scrollTop = 0
  await sleep(200)
}

// Wait for images (capped) and fonts so the shot is the finished page.
async function waitForAssets(): Promise<void> {
  const cap = <T>(p: Promise<T>, ms: number) => Promise.race([p, sleep(ms)])
  const pending = Array.from(document.images)
    .filter((i) => !i.complete)
    .map(
      (i) =>
        new Promise<void>((r) => {
          i.addEventListener('load', () => r(), { once: true })
          i.addEventListener('error', () => r(), { once: true })
        }),
    )
  await cap(Promise.all(pending), 10_000)
  await cap(
    Promise.all(Array.from(document.images).map((i) => (i.decode ? i.decode().catch(() => {}) : null))),
    5_000,
  )
  if (document.fonts?.ready) await cap(document.fonts.ready, 5_000)
}

// At scroll 0 a fixed top header is drawn once at the top of the page image, which is
// the right place. Anything else that is fixed (cookie bars, chat bubbles, back-to-top
// buttons, full-screen overlays) would float in the middle of the first screen, so hide
// it. Our own host is left alone (it is hidden separately). Returns an undo function.
function hideFloatingFixed(): () => void {
  const hidden: { el: HTMLElement; vis: string; prio: string }[] = []
  const vh = window.innerHeight
  const vw = window.innerWidth
  for (const el of Array.from(document.body?.querySelectorAll<HTMLElement>('*') ?? [])) {
    if (el.id === HOST_ID || el.closest(`#${HOST_ID}`)) continue
    if (getComputedStyle(el).position !== 'fixed') continue
    const r = el.getBoundingClientRect()
    const isTopBar = r.top <= 8 && r.height <= vh * 0.4 && r.width >= vw * 0.5
    if (isTopBar) continue
    hidden.push({
      el,
      vis: el.style.getPropertyValue('visibility'),
      prio: el.style.getPropertyPriority('visibility'),
    })
    el.style.setProperty('visibility', 'hidden', 'important')
  }
  return () => {
    for (const h of hidden) {
      if (h.vis) h.el.style.setProperty('visibility', h.vis, h.prio)
      else h.el.style.removeProperty('visibility')
    }
  }
}

/**
 * Capture the full page and save it as PNG file(s) in the downloads folder.
 * Calls `onProgress` after each tile so the UI can show a counter.
 */
export async function captureFullPage(
  onProgress?: (p: CaptureProgress) => void,
): Promise<CaptureResult> {
  const docEl = document.documentElement
  const startX = window.scrollX
  const startY = window.scrollY
  const prevScrollBehavior = docEl.style.scrollBehavior
  const width = docEl.clientWidth // excludes the scrollbar

  let restoreFixed: (() => void) | null = null
  let releaseHost: (() => void) | null = null
  const onMessage = (msg: unknown): void => {
    const m = msg as Partial<CaptureProgressMessage> | undefined
    if (m?.type === MSG.CAPTURE_PROGRESS && m.done != null && m.total != null) {
      onProgress?.({ done: m.done, total: m.total })
    }
  }

  try {
    docEl.style.scrollBehavior = 'auto'
    await scrollThrough()
    const inner = findInnerScroller()
    if (inner) await scrollInner(inner)
    await waitForAssets()
    window.scrollTo(0, 0)
    await sleep(400)

    restoreFixed = hideFloatingFixed()
    // Our own panel and overlays must not be in the picture.
    releaseHost = hideHost()
    await sleep(300)

    const height = pageHeight()
    if (width < 1 || height < 1) return { ok: false, error: 'Could not measure the page.' }

    chrome.runtime.onMessage.addListener(onMessage)
    const msg: CapturePageMessage = {
      type: MSG.CAPTURE_PAGE,
      width,
      height,
      baseName: baseName(),
      ...(inner ? { fitHeight: Math.min(inner.scrollHeight, 60_000), viewWidth: window.innerWidth } : {}),
    }
    const res = (await chrome.runtime.sendMessage(msg)) as CapturePageResponse | undefined
    if (!res?.ok) return { ok: false, error: res?.error || 'Capture failed.' }
    return { ok: true, files: res.files, pixelWidth: res.pixelWidth, pixelHeight: res.pixelHeight }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  } finally {
    chrome.runtime.onMessage.removeListener(onMessage)
    releaseHost?.()
    restoreFixed?.()
    docEl.style.scrollBehavior = prevScrollBehavior
    window.scrollTo(startX, startY)
  }
}
