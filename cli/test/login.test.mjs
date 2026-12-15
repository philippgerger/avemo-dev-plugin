// Login + page discovery against a local site that has a members area.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const run = promisify(execFile)
const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'capture.mjs')

let server, base, canRun = true
const authed = (req) => /(^|;\s*)sid=ok/.test(req.headers.cookie ?? '')
const page = (title, body) => `<!doctype html><title>${title}</title><body style="margin:0;font:32px sans-serif">${body}</body>`

test.before(async () => {
  try {
    const b = await chromium.launch()
    await b.close()
  } catch {
    canRun = false
  }
  server = http.createServer((req, res) => {
    const url = req.url.split('?')[0]
    const html = (code, body, headers = {}) => {
      res.writeHead(code, { 'content-type': 'text/html', ...headers })
      res.end(body)
    }
    if (url === '/login') return html(200, page('Login', '<h1>Please log in</h1><script>document.cookie="sid=ok; path=/"</script>'))
    if (url === '/app' || url === '/app/projects' || url === '/app/billing') {
      if (!authed(req)) return html(302, '', { location: '/login' })
      const nav = '<nav><a href="/app">Home</a> <a href="/app/projects">Projects</a> <a href="/app/billing">Billing</a> <a href="/logout">Sign out</a></nav>'
      return html(200, page(`Members ${url}`, `${nav}<h1>PRIVATE OK ${url}</h1><div style="height:1200px"></div><a href="/app/projects?tab=2#x">footer link</a><a href="https://example.org/">outside</a>`))
    }
    html(404, 'nope')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
test.after(() => server?.close())

test('login saves a session; captures and page lists then work behind the login', async (t) => {
  if (!canRun) return t.skip('Playwright browser not installed')
  const dir = await mkdtemp(path.join(os.tmpdir(), 'capture-login-'))
  const env = { ...process.env, CAPTURE_SESSION_DIR: path.join(dir, 'sessions'), CAPTURE_LOGIN_HEADLESS: '1', CAPTURE_LOGIN_MAX_MS: '4000' }
  const out = path.join(dir, 'out')
  try {
    // 1. without a login the members page sends us to /login: the tool must say so
    const before = await run('node', [CLI, `${base}/app`, '--out', out, '--no-sheet'], { env })
    assert.match(before.stdout, /login page/)

    // 2. log in (the fake login page sets a session cookie), session is saved, owner-only
    const login = await run('node', [CLI, '--login', `${base}/login`], { env })
    assert.match(login.stdout, /Saved the login/)
    const file = path.join(dir, 'sessions', '127.0.0.1.json')
    assert.equal((await stat(file)).mode & 0o077, 0, 'session file is private')

    // 3. now the members page is captured for real
    const after = await run('node', [CLI, `${base}/app`, '--out', out, '--no-sheet'], { env })
    assert.match(after.stdout, /using the saved login/)
    assert.doesNotMatch(after.stdout, /login page/)
    const meta = JSON.parse(await readFile(path.join(out, '127-0-0-1-app', 'capture.json'), 'utf8'))
    assert.match(meta.title, /Members \/app/)

    // 4. page list: menu pages found, sign out and outside links left out, query/hash dropped
    const list = await run('node', [CLI, '--list-pages', `${base}/app`, '--json'], { env })
    const urls = JSON.parse(list.stdout).map((p) => p.url)
    assert.deepEqual(urls.sort(), [`${base}/app`, `${base}/app/billing`, `${base}/app/projects`])

    // 5. forget removes the login
    await run('node', [CLI, '--forget', '127.0.0.1'], { env })
    await assert.rejects(stat(file))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
