// Saved logins for `capture`.
//
// `capture --login <url>` opens a real browser window, the owner logs in by hand, and the
// browser state (cookies + local storage) is saved to one file per site. Later captures of
// the same site load that file, so pages behind the login look like they do for the owner.
// The files are secrets (they hold session cookies): folder 700, files 600, never in a repo.

import { chromium } from 'playwright-core'
import { mkdir, writeFile, rename, readFile, access, chmod } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export function sessionsDir() {
  return process.env.CAPTURE_SESSIONS || path.join(os.homedir(), '.local', 'share', 'avemo-capture', 'sessions')
}

const hostOf = (url) => new URL(url).hostname.toLowerCase().replace(/^www\./, '')

export function sessionFileFor(url, dir = sessionsDir()) {
  return path.join(dir, `${hostOf(url).replace(/[^a-z0-9.-]/g, '_')}.json`)
}

// Hosts to try for a URL, most specific first: app.example.com, then example.com.
// (A login done on example.com also covers app.example.com.)
export function sessionCandidates(url, dir = sessionsDir()) {
  const host = hostOf(url)
  const labels = host.split('.')
  if (/^[\d.]+$/.test(host) || host.includes(':') || host.startsWith('[')) labels.splice(0, labels.length, host) // IP: no parent
  const out = []
  for (let i = 0; i <= Math.max(0, labels.length - 2); i++) {
    out.push(path.join(dir, `${labels.slice(i).join('.').replace(/[^a-z0-9.-]/g, '_')}.json`))
  }
  return out
}

export async function findSession(url, dir = sessionsDir()) {
  for (const file of sessionCandidates(url, dir)) {
    try {
      await access(file)
      return file
    } catch {
      /* try the next one */
    }
  }
  return null
}

async function writeState(file, state) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  await chmod(path.dirname(file), 0o700).catch(() => {})
  const tmp = `${file}.tmp`
  await writeFile(tmp, JSON.stringify(state), { mode: 0o600 })
  await rename(tmp, file)
}

// Open a window at `url` and keep saving the browser state until the owner is done:
// closes the window, presses Enter in the terminal, or `finish` resolves (tests).
// `onPage(page)` is a hook for tests that drive the page instead of a person.
export async function runLogin({ url, file, channel, headless = false, timeoutMs = 15 * 60_000, finish, onPage, log = console.log }) {
  const launch = (ch) =>
    chromium.launch({
      channel: ch,
      headless,
      args: ['--disable-blink-features=AutomationControlled'],
      ignoreDefaultArgs: ['--enable-automation'],
    })
  let browser
  // Real Chrome first (Google and other sign-ins often refuse Playwright's own Chromium).
  if (channel) browser = await launch(channel)
  else {
    try {
      browser = await launch('chrome')
    } catch {
      browser = await launch(undefined)
    }
  }

  const context = await browser.newContext({ viewport: headless ? { width: 1280, height: 800 } : null, locale: 'en-US' })
  let lastGood = null
  let saving = Promise.resolve()
  const save = () => {
    saving = saving.then(async () => {
      try {
        const state = await context.storageState()
        if (!state.cookies.length && !state.origins.length) return
        await writeState(file, state)
        lastGood = state
      } catch {
        /* the window is closing: keep the last good save */
      }
    })
    return saving
  }

  const page = await context.newPage()
  let debounce
  page.on('framenavigated', (f) => {
    if (f !== page.mainFrame()) return
    clearTimeout(debounce)
    debounce = setTimeout(save, 400)
  })
  const poll = setInterval(save, 1500)

  const done = new Promise((resolve) => {
    browser.on('disconnected', () => resolve('window closed'))
    context.on('close', () => resolve('window closed'))
    setTimeout(() => resolve('timed out'), timeoutMs).unref()
    if (finish) finish.then(() => resolve('finished'))
    if (process.stdin.isTTY && !headless) {
      process.stdin.setEncoding('utf8')
      process.stdin.once('data', () => resolve('enter pressed'))
    }
  })

  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch((e) => log(`note: ${String(e.message).split('\n')[0]}`))
  if (onPage) await onPage(page)
  log(headless ? '' : `A browser window is open at ${url}\nLog in there. When you see the logged-in app, close the window (or press Enter here).`)

  const why = await done
  clearInterval(poll)
  clearTimeout(debounce)
  if (why !== 'window closed') await save() // we are still able to read the state
  await saving
  await browser.close().catch(() => {})
  if (process.stdin.isTTY) process.stdin.pause()
  return { why, cookies: lastGood?.cookies.length ?? 0, origins: lastGood?.origins.length ?? 0, saved: !!lastGood }
}

export async function readSessionInfo(file) {
  const s = JSON.parse(await readFile(file, 'utf8'))
  return { cookies: s.cookies?.length ?? 0, origins: s.origins?.length ?? 0 }
}
