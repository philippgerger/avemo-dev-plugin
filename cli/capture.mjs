#!/usr/bin/env node
// capture: sharp full-page website screenshots at any page length.
//
// Built on Playwright (headless Chromium). Playwright already renders a whole page
// without stitching; the missing parts this adds are: preparing the page (lazy
// images, fonts, animations, fixed headers) and cutting very tall pages into
// numbered tiles at full resolution instead of one oversized (or downscaled) image.

import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { chmod } from 'node:fs/promises'
import { planTiles } from './lib/tiles.mjs'
import { SESSION_DIR, sessionFile, hasSession, redirectedToLogin } from './lib/session.mjs'
import { pickPages, sitemapUrls, cleanPageUrl } from './lib/discover.mjs'

const VERSION = '0.2.0'

const HELP = `capture ${VERSION}: sharp full-page screenshots, any page length

Usage
  capture <url...> [--out <dir>] [options]
  capture --urls-file sites.txt --out ~/Inspiration/batch

  capture --login <url>          log in once in a window; the session is saved and reused
  capture --list-pages <url>     list the pages of a site (menu links, sitemap) to capture

Defaults: width 1440 CSS px, scale 2 (files are 2880 px wide), PNG, full page.

Options
  -o, --out <dir>          Output folder (default ./captures). One subfolder per site.
  -w, --width <px>         Viewport width in CSS px (default 1440)
  -s, --scale <n>          Device scale factor (default 2; 1 = normal, 2 = Retina)
      --max-height <px>    Longest single image in device px (default 16384). Taller
                           pages are saved as numbered tiles, never downscaled.
      --viewport-height <px>  Viewport height in CSS px (default 900)
      --wait <ms>          Extra wait after the page is ready (default 800)
      --timeout <ms>       Page load timeout (default 45000)
      --hide <selector>    Hide elements before the shot, e.g. a cookie banner. Repeatable.
      --hide-fixed         Hide ALL fixed/sticky overlays, headers included
      --keep-fixed         Keep every fixed element as is (default: keep a fixed top
                           header once at the top, hide the rest like chat/cookie bars)
      --no-fit-inner       Do not enlarge the window for pages that scroll inside a container
      --no-sheet           Do not write contact-sheet.png / .html (a preview of every site)
      --max-page-height <px>  Stop scrolling and cut off at this CSS height (default 80000)
      --urls-file <file>   Text file with one URL per line (# starts a comment)
  -c, --concurrency <n>    Sites captured in parallel (default 1)
      --channel <name>     Use an installed browser instead of Playwright's Chromium (e.g. chrome)
      --login <url>        Open a browser window at <url>. Log in, then close the window.
                           The login is saved per site and used automatically from then on.
      --list-pages <url>   Print the same-origin pages found on <url> (menu first, plus
                           sitemap.xml). Add --depth 2 to follow them one level further.
      --depth <n>          How many link levels --list-pages follows (default 1)
      --limit <n>          Most pages --list-pages returns (default 80)
      --json               --list-pages prints JSON instead of text
      --no-session         Ignore saved logins
      --forget <host>      Delete the saved login of a site (e.g. app.example.com)
  -h, --help               Show this help
  -v, --version            Show version

Output (per site, in <out>/<site>/)
  <site>.png or <site>-01.png, <site>-02.png ...   the image(s)
  capture.json                                     url, title, date, width, scale, tile list
  <out>/index.json                                 summary of the folder (merged across runs)
  <out>/contact-sheet.png and .html                one small preview per site, to check at a glance
`

const num = (v, d, name) => {
  if (v === undefined) return d
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) fail(`--${name} must be a positive number`)
  return n
}
function fail(msg) {
  console.error(`capture: ${msg}`)
  process.exit(2)
}

const { values: a, positionals } = (() => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        width: { type: 'string', short: 'w' },
        scale: { type: 'string', short: 's' },
        'max-height': { type: 'string' },
        'viewport-height': { type: 'string' },
        wait: { type: 'string' },
        timeout: { type: 'string' },
        hide: { type: 'string', multiple: true },
        'hide-fixed': { type: 'boolean' },
        'keep-fixed': { type: 'boolean' },
        'no-fit-inner': { type: 'boolean' },
        'no-sheet': { type: 'boolean' },
        login: { type: 'string' },
        'list-pages': { type: 'string' },
        depth: { type: 'string' },
        limit: { type: 'string' },
        json: { type: 'boolean' },
        'no-session': { type: 'boolean' },
        forget: { type: 'string' },
        'max-page-height': { type: 'string' },
        'urls-file': { type: 'string' },
        concurrency: { type: 'string', short: 'c' },
        channel: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    })
  } catch (e) {
    fail(e.message + '\nTry: capture --help')
  }
})()

if (a.help) {
  console.log(HELP)
  process.exit(0)
}
if (a.version) {
  console.log(VERSION)
  process.exit(0)
}

const opts = {
  out: path.resolve((a.out ?? 'captures').replace(/^~(?=\/|$)/, os.homedir())),
  width: Math.round(num(a.width, 1440, 'width')),
  scale: num(a.scale, 2, 'scale'),
  maxHeight: Math.round(num(a['max-height'], 16384, 'max-height')),
  viewportHeight: Math.round(num(a['viewport-height'], 900, 'viewport-height')),
  wait: a.wait === undefined ? 800 : Number(a.wait),
  timeout: num(a.timeout, 45000, 'timeout'),
  hide: a.hide ?? [],
  hideFixed: !!a['hide-fixed'],
  keepFixed: !!a['keep-fixed'],
  fitInner: !a['no-fit-inner'],
  sheet: !a['no-sheet'],
  maxPageHeight: Math.round(num(a['max-page-height'], 80000, 'max-page-height')),
  concurrency: Math.max(1, Math.round(num(a.concurrency, 1, 'concurrency'))),
  channel: a.channel,
  useSession: !a['no-session'],
}
if (!Number.isFinite(opts.wait) || opts.wait < 0) fail('--wait must be 0 or more')
if (opts.hideFixed && opts.keepFixed) fail('use either --hide-fixed or --keep-fixed, not both')

// ── URLs ─────────────────────────────────────────────────────────────────────
function normalizeUrl(raw) {
  const s = raw.trim()
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `${/^(localhost|127\.)/.test(s) ? 'http' : 'https'}://${s}`
  const u = new URL(withProto)
  if (!/^https?:$/.test(u.protocol)) throw new Error(`not an http(s) URL: ${raw}`)
  return u.href
}

// ── Login, page list, forget ─────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const uaFor = (browser) =>
  `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`
const sessionOptionFor = (url) => {
  if (!opts.useSession) return undefined
  const host = new URL(url).hostname
  return hasSession(host) ? sessionFile(host) : undefined
}

if (a.forget) {
  const { rm } = await import('node:fs/promises')
  await rm(sessionFile(a.forget), { force: true })
  console.log(`forgot the saved login for ${a.forget}`)
  process.exit(0)
}

// `capture --login <url>`: a visible browser window. The person logs in and closes the
// window; cookies and local storage are saved every second, so nothing is lost on close.
if (a.login) {
  let url
  try {
    url = normalizeUrl(a.login)
  } catch (e) {
    fail(e.message)
  }
  const host = new URL(url).hostname
  const file = sessionFile(host)
  await mkdir(SESSION_DIR, { recursive: true, mode: 0o700 })
  const headless = process.env.CAPTURE_LOGIN_HEADLESS === '1' // only for automated tests
  const maxMs = Number(process.env.CAPTURE_LOGIN_MAX_MS || 20 * 60_000)
  const br = await chromium.launch({ headless, channel: opts.channel })
  const ctx = await br.newContext({
    viewport: headless ? { width: 1280, height: 800 } : null,
    locale: 'en-US',
    storageState: hasSession(host) ? file : undefined,
  })
  let closed = false
  br.on('disconnected', () => (closed = true))
  const save = async () => {
    try {
      const state = await ctx.storageState({ indexedDB: true })
      await writeFile(file, JSON.stringify(state), { mode: 0o600 })
      await chmod(file, 0o600)
      return state.cookies.length
    } catch {
      return -1 // the window is closing
    }
  }
  const page = await ctx.newPage()
  page.on('close', () => void save())
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch(() => {})
  console.log(`A browser window opened at ${url}`)
  console.log('Log in there (also any 2FA code), then CLOSE the window. The login is saved when you close it.')
  const t0 = Date.now()
  let cookies = 0
  while (!closed && Date.now() - t0 < maxMs) {
    await sleep(1000)
    const n = await save()
    if (n >= 0) cookies = n
  }
  await br.close().catch(() => {})
  console.log(cookies > 0 ? `Saved the login for ${host} (${cookies} cookies) -> ${file}` : `No cookies were saved for ${host}. Did the login finish?`)
  process.exit(cookies > 0 ? 0 : 1)
}

// `capture --list-pages <url>`: which pages does this site have? Menu links first, then
// other links, plus sitemap.xml. Prints one page per line (url, tab, label).
if (a['list-pages']) {
  let start
  try {
    start = normalizeUrl(a['list-pages'])
  } catch (e) {
    fail(e.message)
  }
  const origin = new URL(start).origin
  const maxDepth = Math.max(1, Math.round(num(a.depth, 1, 'depth')))
  const limit = Math.max(1, Math.round(num(a.limit, 80, 'limit')))
  const br = await chromium.launch({ channel: opts.channel })
  const ctx = await br.newContext({
    viewport: { width: opts.width, height: opts.viewportHeight },
    userAgent: uaFor(br),
    locale: 'en-US',
    storageState: sessionOptionFor(start),
  })
  const found = new Map() // url -> { url, label, nav, source }
  const notes = []
  try {
    // sitemap.xml (public sites)
    try {
      const res = await ctx.request.get(`${origin}/sitemap.xml`, { timeout: 10_000 })
      if (res.ok()) for (const u of sitemapUrls(await res.text(), origin)) if (!found.has(u)) found.set(u, { url: u, label: '', nav: false, source: 'sitemap' })
    } catch {
      /* no sitemap */
    }
    let level = [start]
    const visited = new Set()
    for (let depth = 1; depth <= maxDepth && level.length && found.size < limit; depth++) {
      const next = []
      for (const u of level) {
        const key = cleanPageUrl(u, origin) ?? u
        if (visited.has(key)) continue
        visited.add(key)
        const page = await ctx.newPage()
        try {
          await page.goto(u, { waitUntil: 'domcontentloaded', timeout: opts.timeout })
          await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {})
          await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
          await page.waitForTimeout(1200)
          if (redirectedToLogin(u, page.url())) {
            notes.push(`${u} sent us to a login page (${page.url()}). Run: capture --login ${start}`)
            continue
          }
          const links = await page.evaluate(() =>
            [...document.querySelectorAll('a[href]')].map((el) => ({
              href: el.href,
              text: (el.innerText || el.getAttribute('aria-label') || el.title || '').trim(),
              nav: !!el.closest('nav, aside, header, [role=navigation], [role=menubar], [role=menu]'),
            })),
          )
          for (const p of pickPages(links, origin)) {
            if (found.size >= limit) break
            if (!found.has(p.url)) {
              found.set(p.url, { ...p, source: `links (level ${depth})` })
              next.push(p.url)
            } else if (!found.get(p.url).label && p.label) found.get(p.url).label = p.label
          }
        } catch (e) {
          notes.push(`${u}: ${String(e.message ?? e).split('\n')[0]}`)
        } finally {
          await page.close().catch(() => {})
        }
      }
      level = next
    }
  } finally {
    await br.close().catch(() => {})
  }
  const startClean = cleanPageUrl(start, origin)
  if (startClean && !found.has(startClean)) found.set(startClean, { url: startClean, label: 'start page', nav: true, source: 'start' })
  const pages = [...found.values()].slice(0, limit)
  for (const n of notes) console.error(`note: ${n}`)
  if (a.json) console.log(JSON.stringify(pages, null, 2))
  else for (const p of pages) console.log(`${p.url}\t${p.nav ? 'menu' : p.source}\t${p.label}`)
  console.error(`${pages.length} page${pages.length === 1 ? '' : 's'} found on ${origin}`)
  process.exit(pages.length ? 0 : 1)
}

let rawUrls = [...positionals]
if (a['urls-file']) {
  const txt = await readFile(path.resolve(a['urls-file']), 'utf8')
  for (const line of txt.split(/\r?\n/)) {
    const l = line.replace(/#.*$/, '').trim()
    if (l) rawUrls.push(l)
  }
}
if (!rawUrls.length) {
  console.log(HELP)
  process.exit(2)
}
const urls = []
for (const r of rawUrls) {
  try {
    urls.push(normalizeUrl(r))
  } catch (e) {
    fail(e.message)
  }
}

// One folder name per URL: "example.com" or "example.com-work-case-1". Made unique in a batch.
function slugFor(url) {
  const u = new URL(url)
  const host = u.hostname.replace(/^www\./, '')
  const p = u.pathname.replace(/\/+$/, '')
  const raw = p && p !== '' ? `${host}${p}` : host
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}
const used = new Map()
const jobs = urls.map((url) => {
  let slug = slugFor(url) || 'page'
  const n = (used.get(slug) ?? 0) + 1
  used.set(slug, n)
  if (n > 1) slug = `${slug}-${n}`
  return { url, slug }
})

// ── Page preparation (runs in the page) ──────────────────────────────────────
const FREEZE_CSS = `
  html { scroll-behavior: auto !important; }
  *, *::before, *::after { scroll-behavior: auto !important; caret-color: transparent !important; }
`

// Scroll the whole page in steps so lazy images and scroll-triggered content load.
async function scrollThrough(page, { viewportHeight, maxPageHeight }) {
  return page.evaluate(
    async ({ step, maxH, budgetMs }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      const height = () =>
        Math.max(
          document.documentElement.scrollHeight,
          document.body ? document.body.scrollHeight : 0,
        )
      // Lazy images become eager so they load even if the observer is slow.
      for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = 'eager'
      const start = Date.now()
      let y = 0
      while (y < Math.min(height(), maxH) && Date.now() - start < budgetMs) {
        window.scrollTo({ top: y, behavior: 'instant' })
        await sleep(140)
        y += step
      }
      window.scrollTo({ top: Math.min(height(), maxH), behavior: 'instant' })
      await sleep(400)
      return height()
    },
    { step: Math.round(viewportHeight * 0.75), maxH: maxPageHeight, budgetMs: 90_000 },
  )
}

// Some sites (smooth-scroll libraries, app-style layouts) keep the document one screen
// tall and scroll an inner container instead, so a full-page shot only sees that one
// screen. Detect it so we can warn instead of silently saving a half-empty image.
async function findInnerScroller(page) {
  return page.evaluate(() => {
    const docH = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)
    let best = 0
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el)
      if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue
      if (el.clientHeight < innerHeight * 0.8 || el.clientWidth < innerWidth * 0.8) continue
      if (el.scrollHeight > el.clientHeight + 50) best = Math.max(best, el.scrollHeight)
    }
    return best && docH < best - 50 ? best : 0
  })
}

// Scroll an inner scroll container top to bottom once so its lazy content loads.
async function scrollInnerOnce(page, { viewportHeight, maxPageHeight }) {
  await page.evaluate(
    async ({ step, maxH }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
      let best = null
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el)
        if (cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') continue
        if (el.clientHeight < innerHeight * 0.8 || el.clientWidth < innerWidth * 0.8) continue
        if (el.scrollHeight > el.clientHeight + 50 && (!best || el.scrollHeight > best.scrollHeight)) best = el
      }
      if (!best) return
      const start = Date.now()
      for (let y = 0; y < Math.min(best.scrollHeight, maxH) && Date.now() - start < 60_000; y += step) {
        best.scrollTop = y
        await sleep(140)
      }
      best.scrollTop = best.scrollHeight
      await sleep(300)
      best.scrollTop = 0
      await sleep(200)
    },
    { step: Math.round(viewportHeight * 0.75), maxH: maxPageHeight },
  )
}

// Wait until every image on the page has loaded (or failed), with a time cap.
async function waitForImages(page) {
  await page.evaluate(async () => {
    const pending = [...document.images]
      .filter((i) => !i.complete)
      .map(
        (i) =>
          new Promise((r) => {
            i.addEventListener('load', r, { once: true })
            i.addEventListener('error', r, { once: true })
          }),
      )
    const cap = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))])
    await cap(Promise.all(pending), 10_000)
    // decode() can wait forever on some images (never-visible, broken): cap it.
    await cap(
      Promise.all([...document.images].map((i) => (i.decode ? i.decode().catch(() => {}) : null))),
      5_000,
    )
  })
}

// Handle fixed/sticky elements. At scroll 0 a fixed top header is drawn once at the top
// of the page image (right place). Anything else fixed (cookie bars, chat bubbles,
// back-to-top buttons, full-screen overlays) would float in the middle of the first
// screen, so it is hidden. Returns how many elements were hidden.
async function handleFixed(page, mode) {
  return page.evaluate((m) => {
    if (m === 'keep') return 0
    const vh = window.innerHeight
    const vw = window.innerWidth
    let hidden = 0
    for (const el of document.querySelectorAll('body *')) {
      const pos = getComputedStyle(el).position
      if (pos !== 'fixed') continue
      const r = el.getBoundingClientRect()
      const isTopBar = r.top <= 8 && r.height <= vh * 0.4 && r.width >= vw * 0.5
      if (m === 'smart' && isTopBar) continue
      el.style.setProperty('visibility', 'hidden', 'important')
      hidden++
    }
    return hidden
  }, mode)
}

// Stop videos/animated media so tiles from different moments do not disagree.
async function pauseMedia(page) {
  await page.evaluate(() => {
    for (const v of document.querySelectorAll('video')) {
      try {
        v.pause()
      } catch {
        /* ignore */
      }
    }
  })
}

// ── One site ─────────────────────────────────────────────────────────────────
const trace = (slug, msg) => process.env.CAPTURE_DEBUG && console.error(`[${slug}] ${msg}`)

// Never let one stuck site block a batch: give each site a hard time limit.
async function captureSite(browser, userAgent, job) {
  const limit = 5 * 60_000
  let timer
  const watchdog = new Promise((_, rej) => {
    timer = setTimeout(() => rej(new Error(`took longer than ${limit / 60_000} minutes, skipped`)), limit)
  })
  try {
    return await Promise.race([captureSiteInner(browser, userAgent, job), watchdog])
  } finally {
    clearTimeout(timer)
  }
}

async function captureSiteInner(browser, userAgent, { url, slug }) {
  const dir = path.join(opts.out, slug)
  await mkdir(dir, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.viewportHeight },
    deviceScaleFactor: opts.scale,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    userAgent,
    locale: 'en-US',
    storageState: sessionOptionFor(url),
  })
  const warnings = []
  try {
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: opts.timeout })
    await page.waitForLoadState('load', { timeout: opts.timeout }).catch(() => warnings.push('page did not finish loading in time'))
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
    if (redirectedToLogin(url, page.url())) {
      warnings.push(`the site sent us to a login page (${new URL(page.url()).pathname}), so this image shows the login screen. Run: capture --login ${url}`)
    }
    await page.addStyleTag({ content: FREEZE_CSS })

    trace(slug, 'scroll pass')
    let pageH = await scrollThrough(page, opts)
    let innerH = await findInnerScroller(page)
    if (!innerH && opts.fitInner) {
      // A page that is only one screen tall may still be loading its inner scroller.
      const docH = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0))
      for (let i = 0; i < 10 && !innerH && docH <= opts.viewportHeight + 50; i++) {
        await page.waitForTimeout(800)
        innerH = await findInnerScroller(page)
      }
    }
    if (innerH && opts.fitInner) {
      // The page scrolls inside a container. Make the window as tall as that content so
      // everything is laid out at once and can be captured like a normal page.
      trace(slug, `inner scroller, ${innerH} css px`)
      await scrollInnerOnce(page, opts)
      innerH = (await findInnerScroller(page)) || innerH // lazy content may have grown it
      const tall = Math.min(innerH, opts.maxPageHeight)
      await page.setViewportSize({ width: opts.width, height: Math.round(tall) })
      await page.waitForTimeout(800)
      warnings.push(`page scrolls inside an inner container; used a ${Math.round(tall)} CSS px tall window (sections sized in vh may look taller than on a normal screen)`)
    } else if (innerH) {
      warnings.push(`this page scrolls inside an inner container (about ${innerH} CSS px of content); the image only shows the first screen. Try a taller window, e.g. --viewport-height ${Math.min(innerH, 20000)}`)
    }
    trace(slug, 'waiting for images')
    await waitForImages(page)
    trace(slug, 'fonts')
    await page.evaluate(() => document.fonts && document.fonts.ready)
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await page.waitForTimeout(400)
    await pauseMedia(page)

    // Fixed-element handling after scroll (some only appear once you scroll).
    const mode = opts.hideFixed ? 'all' : opts.keepFixed ? 'keep' : 'smart'
    const hiddenFixed = await handleFixed(page, mode)
    for (const sel of opts.hide) {
      await page
        .addStyleTag({ content: `${sel} { visibility: hidden !important; }` })
        .catch(() => warnings.push(`could not apply --hide ${sel}`))
    }
    await page.waitForTimeout(opts.wait)

    trace(slug, 'measure')
    // Re-measure: reveal animations and lazy content can change the height.
    pageH = await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollHeight,
        document.body ? document.body.scrollHeight : 0,
      ),
    )
    if (pageH > opts.maxPageHeight) {
      warnings.push(`page is ${pageH} CSS px tall, cut off at ${opts.maxPageHeight} (--max-page-height)`)
      pageH = opts.maxPageHeight
    }
    if (!innerH && pageH <= opts.viewportHeight + 50) {
      warnings.push(`page is only one screen tall (${pageH} CSS px). If the real page is longer, try --wait 3000 or a taller --viewport-height`)
    }
    const title = await page.title()
    const finalUrl = page.url()

    const tiles = planTiles(pageH, opts.scale, opts.maxHeight)
    const single = tiles.length === 1
    const written = []
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i]
      const file = single ? `${slug}.png` : `${slug}-${String(i + 1).padStart(2, '0')}.png`
      // fullPage + clip: the clip is in page coordinates, so any tile of the page can be cut
      // at full resolution without scrolling or stitching.
      trace(slug, `tile ${i + 1}/${tiles.length}`)
      const buf = await page.screenshot({
        type: 'png',
        fullPage: true,
        clip: { x: 0, y: t.y, width: opts.width, height: t.height },
        animations: 'disabled',
        caret: 'hide',
        timeout: 120_000,
      })
      await writeFile(path.join(dir, file), buf)
      const w = buf.readUInt32BE(16)
      const h = buf.readUInt32BE(20)
      written.push({ file, y: t.y, cssHeight: t.height, pixelWidth: w, pixelHeight: h })
    }

    const meta = {
      url,
      finalUrl,
      title,
      capturedAt: new Date().toISOString(),
      viewportWidth: opts.width,
      scale: opts.scale,
      pixelWidth: written[0]?.pixelWidth ?? Math.round(opts.width * opts.scale),
      pageCssHeight: pageH,
      pagePixelHeight: written.reduce((s, t) => s + t.pixelHeight, 0),
      singleImage: single,
      maxImageHeight: opts.maxHeight,
      fixedElementsHidden: hiddenFixed,
      warnings,
      tiles: written,
      tool: `capture ${VERSION}`,
    }
    await writeFile(path.join(dir, 'capture.json'), JSON.stringify(meta, null, 2) + '\n')
    return { ok: true, slug, dir, ...meta }
  } finally {
    await context.close().catch(() => {})
  }
}

// ── Contact sheet ────────────────────────────────────────────────────────────
// One small preview per site (all tiles stacked, full length), so a bad capture is obvious
// at a glance. Written as HTML and rendered to PNG with the same browser.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
async function writeContactSheet(browser, outDir, sites) {
  if (!sites.length) return
  const cards = sites
    .map((x) => {
      const imgs = x.tiles.map((f) => `<img src="${esc(encodeURI(`${x.slug}/${f}`))}" loading="eager">`).join('')
      const warn = x.warnings?.length ? `<div class="w">${x.warnings.length} warning${x.warnings.length > 1 ? 's' : ''}</div>` : ''
      return `<figure><figcaption><b>${esc(x.title || x.slug)}</b><br><span>${esc(x.url)}</span><br><span>${x.pixelWidth} x ${x.pagePixelHeight} px, ${x.tiles.length} image${x.tiles.length > 1 ? 's' : ''}</span>${warn}</figcaption><div class="t">${imgs}</div></figure>`
    })
    .join('\n')
  const html = `<!doctype html><meta charset="utf-8"><title>capture contact sheet</title>
<style>body{margin:0;padding:24px;background:#222;font:12px/1.35 system-ui,sans-serif;color:#ddd}
main{display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start}
figure{margin:0;width:220px}figcaption{margin-bottom:8px;word-break:break-all}figcaption span{color:#999;font-size:10px}
.w{color:#f5a623;font-size:10px;margin-top:2px}.t{background:#fff;line-height:0}.t img{width:220px;display:block}</style>
<main>${cards}</main>`
  await writeFile(path.join(outDir, 'contact-sheet.html'), html)
  const context = await browser.newContext({ viewport: { width: 1640, height: 900 } })
  try {
    const page = await context.newPage()
    await page.goto(`file://${path.join(outDir, 'contact-sheet.html')}`)
    await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r })))))
    await page.screenshot({ path: path.join(outDir, 'contact-sheet.png'), fullPage: true, timeout: 120_000 })
  } finally {
    await context.close()
  }
}

// ── Run ──────────────────────────────────────────────────────────────────────
let browser
try {
  browser = await chromium.launch({ channel: opts.channel })
} catch (e) {
  console.error(`capture: could not start the browser: ${e.message.split('\n')[0]}`)
  console.error('Fix: run "pnpm exec playwright-core install chromium" in the capture install folder (the installer does this).')
  process.exit(1)
}
const userAgent = uaFor(browser)

for (const h of new Set(jobs.map((j) => new URL(j.url).hostname))) {
  if (opts.useSession && hasSession(h)) console.log(`using the saved login for ${h}`)
}
await mkdir(opts.out, { recursive: true })
const results = new Array(jobs.length)
let next = 0
async function worker() {
  while (next < jobs.length) {
    const i = next++
    const job = jobs[i]
    const t0 = Date.now()
    let lastErr
    // One retry: a flaky load or a browser hiccup should not lose a site.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const r = await captureSite(browser, userAgent, job)
        results[i] = r
        const secs = ((Date.now() - t0) / 1000).toFixed(0)
        const shape = r.singleImage ? '1 image' : `${r.tiles.length} tiles`
        console.log(`ok   ${job.slug}  ${r.pixelWidth}x${r.pagePixelHeight}  ${shape}  ${secs}s${attempt > 1 ? '  (second try)' : ''}`)
        for (const w of r.warnings) console.log(`     warning: ${w}`)
        lastErr = null
        break
      } catch (e) {
        lastErr = e
        if (attempt === 1) console.log(`retry ${job.slug}  ${String(e.message ?? e).split('\n')[0]}`)
      }
    }
    if (lastErr) {
      results[i] = { ok: false, slug: job.slug, url: job.url, error: String(lastErr.message ?? lastErr).split('\n')[0] }
      console.log(`FAIL ${job.slug}  ${results[i].error}`)
    }
  }
}
await Promise.all(Array.from({ length: Math.min(opts.concurrency, jobs.length) }, worker))

// index.json describes the whole folder: merge this run into what is already there.
const indexPath = path.join(opts.out, 'index.json')
let previous = []
try {
  previous = JSON.parse(await readFile(indexPath, 'utf8')).sites ?? []
} catch {
  /* first run in this folder */
}
const entry = (r) =>
  r.ok
    ? { ok: true, slug: r.slug, url: r.url, title: r.title, pixelWidth: r.pixelWidth, pagePixelHeight: r.pagePixelHeight, tiles: r.tiles.map((t) => t.file), warnings: r.warnings, capturedAt: r.capturedAt }
    : { ok: false, slug: r.slug, url: r.url, error: r.error }
const bySlug = new Map(previous.map((x) => [x.slug, x]))
for (const r of results) bySlug.set(r.slug, entry(r))
const summary = {
  tool: `capture ${VERSION}`,
  updated: new Date().toISOString(),
  out: opts.out,
  viewportWidth: opts.width,
  scale: opts.scale,
  sites: [...bySlug.values()],
}
await writeFile(indexPath, JSON.stringify(summary, null, 2) + '\n')

if (opts.sheet) {
  try {
    await writeContactSheet(browser, opts.out, summary.sites.filter((x) => x.ok))
  } catch (e) {
    console.log(`note: could not write the contact sheet: ${String(e.message ?? e).split('\n')[0]}`)
  }
}
await browser.close()

const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} captured -> ${opts.out}`)
if (opts.sheet) console.log(`preview: ${path.join(opts.out, 'contact-sheet.png')}`)
process.exit(failed ? 1 : 0)
