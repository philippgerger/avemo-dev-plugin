import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, stat, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { sessionFileFor, sessionCandidates, findSession, runLogin } from '../lib/session.mjs'

const run = promisify(execFile)
const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'capture.mjs')

test('session files: one per host, parent domain also matches', async () => {
  const dir = '/tmp/s'
  assert.equal(sessionFileFor('https://www.Example.com/x', dir), '/tmp/s/example.com.json')
  assert.deepEqual(sessionCandidates('https://app.example.com/a', dir), ['/tmp/s/app.example.com.json', '/tmp/s/example.com.json'])
  assert.deepEqual(sessionCandidates('http://127.0.0.1:3000/', dir), ['/tmp/s/127.0.0.1.json'])
  assert.equal(await findSession('https://nothing.example.org', dir), null)
})

// A tiny app: /login sets a cookie, /app shows private content only with that cookie.
let server, base, canRun = true
test.before(async () => {
  try {
    await (await chromium.launch()).close()
  } catch {
    canRun = false
  }
  server = http.createServer((req, res) => {
    const authed = /sid=ok/.test(req.headers.cookie ?? '')
    if (req.url.startsWith('/do-login')) {
      res.writeHead(302, { location: '/app', 'set-cookie': 'sid=ok; Path=/; HttpOnly' })
      return res.end()
    }
    res.writeHead(200, { 'content-type': 'text/html' })
    if (req.url.startsWith('/app')) {
      return res.end(authed ? '<title>Private dashboard</title><h1>Welcome back</h1>' : '<title>Please sign in</title><meta http-equiv="refresh" content="0;url=/login">')
    }
    res.end('<title>Login</title><form action="/do-login"><button id="go">Sign in</button></form>')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
test.after(() => server?.close())

test('login saves a private session file, capture then uses it (and --no-session does not)', async (t) => {
  if (!canRun) return t.skip('Playwright browser not installed')
  const home = await mkdtemp(path.join(os.tmpdir(), 'capture-sess-'))
  const out = await mkdtemp(path.join(os.tmpdir(), 'capture-out-'))
  const env = { ...process.env, CAPTURE_SESSIONS: path.join(home, 'sessions') }
  try {
    // before login: the visitor sees the login page
    await run('node', [CLI, `${base}/app`, '--out', out, '--no-sheet'], { env })
    const before = JSON.parse(await readFile(path.join(out, '127-0-0-1-app', 'capture.json'), 'utf8'))
    assert.equal(before.title, 'Login')
    assert.equal(before.usedSavedLogin, false)

    // "the person": a script that clicks the sign-in button, headless
    process.env.CAPTURE_SESSIONS = env.CAPTURE_SESSIONS
    const file = sessionFileFor(base)
    const r = await runLogin({
      url: `${base}/login`,
      file,
      headless: true,
      channel: undefined,
      log: () => {},
      onPage: async (page) => {
        await page.click('#go')
        await page.waitForURL('**/app')
      },
      finish: new Promise((res) => setTimeout(res, 3500)),
    })
    assert.ok(r.saved && r.cookies >= 1)
    assert.equal((await stat(file)).mode & 0o777, 0o600, 'session file is private')

    await run('node', [CLI, `${base}/app`, '--out', out, '--no-sheet'], { env })
    const after = JSON.parse(await readFile(path.join(out, '127-0-0-1-app', 'capture.json'), 'utf8'))
    assert.equal(after.title, 'Private dashboard')
    assert.equal(after.usedSavedLogin, true)

    await run('node', [CLI, `${base}/app`, '--out', out, '--no-sheet', '--no-session'], { env })
    const visitor = JSON.parse(await readFile(path.join(out, '127-0-0-1-app', 'capture.json'), 'utf8'))
    assert.equal(visitor.title, 'Login')
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(out, { recursive: true, force: true })
  }
})
