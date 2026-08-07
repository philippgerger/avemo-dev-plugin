import { MSG, type CaptureVisibleResponse } from './messaging'
import { HOST_ID, hideHost } from './host'

// Full-page screenshot: scroll the page one viewport at a time, ask the worker to
// grab each visible frame (captureVisibleTab), and stitch the tiles onto a single
// canvas that we export as a PNG. This is the same scroll-and-stitch technique the
// popular capture extensions use — MV3 gives content scripts no way to read pixels
// below the fold directly.

export interface CaptureProgress {
  /** tiles captured so far */
  done: number
  /** total tiles to capture */
  total: number
}

export interface CaptureResult {
  ok: boolean
  error?: string
  /** true when the page was too tall for a full-res canvas and got scaled down */
  downscaled?: boolean
}

// captureVisibleTab is throttled to ~2 calls/sec by Chrome; stay comfortably under.
const CAPTURE_INTERVAL = 600
// let lazy-loaded content paint after each scroll before we grab the frame.
const SETTLE = 220
// Chrome caps a canvas at 16384px per side (and area); scale down to fit if needed.
const MAX_DIM = 16384
const MAX_AREA = 16384 * 16384

function raf(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r()))
}
function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function grabTile(): Promise<string> {
  const res = (await chrome.runtime.sendMessage({
    type: MSG.CAPTURE_VISIBLE,
  })) as CaptureVisibleResponse | undefined
  if (!res?.ok || !res.dataUrl) throw new Error(res?.error || 'capture failed')
  return res.dataUrl
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('tile decode failed'))
    img.src = src
  })
}

function stamp(): string {
  const host = location.hostname || 'page'
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const date = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const time = `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  return `${host}-fullpage-${date}-${time}.png`
}

function triggerDownload(blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = stamp()
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give the download a beat to start before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Capture the full scrollable page and download it as a single PNG.
 * Calls `onProgress` after each tile so the UI can show a counter.
 */
export async function captureFullPage(
  onProgress?: (p: CaptureProgress) => void,
): Promise<CaptureResult> {
  const docEl = document.documentElement
  const body = document.body

  // Remember what we mutate so we can put it all back, even on failure.
  const startX = window.scrollX
  const startY = window.scrollY
  const prevScrollBehavior = docEl.style.scrollBehavior

  // Page + viewport metrics in CSS pixels. clientWidth excludes the scrollbar so
  // it doesn't get stitched into every tile.
  const contentW = docEl.clientWidth
  const viewH = window.innerHeight
  const fullH = Math.max(
    docEl.scrollHeight,
    docEl.offsetHeight,
    docEl.clientHeight,
    body?.scrollHeight ?? 0,
    body?.offsetHeight ?? 0,
  )
  const dpr = window.devicePixelRatio || 1

  if (contentW < 1 || viewH < 1 || fullH < 1) {
    return { ok: false, error: 'Could not measure the page.' }
  }

  // Pick a scale that keeps the canvas within Chrome's limits, capping at dpr.
  let scale = Math.min(
    dpr,
    MAX_DIM / contentW,
    MAX_DIM / fullH,
    Math.sqrt(MAX_AREA / (contentW * fullH)),
  )
  scale = Math.max(0.1, scale)
  const downscaled = scale < dpr - 0.001

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(contentW * scale)
  canvas.height = Math.round(fullH * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return { ok: false, error: 'Canvas is unavailable.' }

  // Scroll offsets: top of each viewport, last one clamped to the page bottom so
  // the final tile overlaps (and correctly overwrites) the previous one.
  const maxY = Math.max(0, fullH - viewH)
  const offsets: number[] = []
  for (let y = 0; y < fullH; y += viewH) offsets.push(Math.min(y, maxY))
  const tiles = [...new Set(offsets)]
  const total = tiles.length

  // Elements pinned with position:fixed repeat in every tile — hide them once we've
  // scrolled past the first screen. We re-scan on every tile (not just once) so a
  // nav/cookie-bar that only mounts after scrolling still gets caught instead of
  // being stamped down the rest of the image. Sticky elements are left alone
  // (hiding them can drop content). Our own host is skipped — it's hidden
  // separately per grab.
  const hiddenFixed: { el: HTMLElement; vis: string }[] = []
  const seenFixed = new Set<HTMLElement>()
  const hideFixedNow = (): void => {
    if (!body) return
    for (const el of Array.from(body.querySelectorAll<HTMLElement>('*'))) {
      if (seenFixed.has(el)) continue
      if (el.id === HOST_ID || el.closest(`#${HOST_ID}`)) continue
      if (getComputedStyle(el).position === 'fixed') {
        hiddenFixed.push({ el, vis: el.style.visibility })
        seenFixed.add(el)
        el.style.visibility = 'hidden'
      }
    }
  }

  docEl.style.scrollBehavior = 'auto'
  let lastCapture = 0

  try {
    for (let i = 0; i < total; i++) {
      window.scrollTo(0, tiles[i])
      await raf()
      await sleep(SETTLE)

      // Once we've scrolled past the first screen, hide fixed elements so a sticky
      // header/nav isn't stamped down the whole image. Re-scan each tile to catch
      // ones that mount lazily during scroll.
      if (i >= 1) hideFixedNow()

      // Respect the captureVisibleTab quota.
      const wait = CAPTURE_INTERVAL - (performance.now() - lastCapture)
      if (wait > 0) await sleep(wait)

      // Hide our own overlay/panel only for the pixel grab, then restore it so the
      // progress counter stays visible between tiles.
      const releaseHost = hideHost()
      await raf()
      await raf()
      let dataUrl: string
      try {
        dataUrl = await grabTile()
      } finally {
        releaseHost()
      }
      lastCapture = performance.now()

      const img = await loadImage(dataUrl)
      // The browser may clamp our requested scroll (short pages, scroll anchoring)
      // — draw at the position the page actually landed on.
      const realY = window.scrollY
      ctx.drawImage(
        img,
        0,
        0,
        Math.round(contentW * dpr),
        Math.round(viewH * dpr),
        0,
        Math.round(realY * scale),
        Math.round(contentW * scale),
        Math.round(viewH * scale),
      )

      onProgress?.({ done: i + 1, total })
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  } finally {
    for (const f of hiddenFixed) f.el.style.visibility = f.vis
    docEl.style.scrollBehavior = prevScrollBehavior
    window.scrollTo(startX, startY)
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return { ok: false, error: 'PNG encoding failed.' }
  triggerDownload(blob)
  return { ok: true, downscaled }
}
