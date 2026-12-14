// End-to-end check of the CLI against local pages. Needs the Playwright browser
// (the installer downloads it); skipped when it is not there.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, access, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const run = promisify(execFile)
const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'capture.mjs')

const block = (n, h) =>
  Array.from({ length: n }, (_, i) => `<section style="box-sizing:border-box;height:${h}px;background:hsl(${i * 30},60%,${i % 2 ? 90 : 80}%);font:700 40px sans-serif;padding:20px">Block ${i + 1}</section>`).join('')
const PAGES = {
  // a normal page, 12000 css px: over one image at 2x
  '/tall': `<body style="margin:0">${block(24, 500)}</body>`,
  // content lives in a 100vh scroll box: the document itself is one screen tall
  '/inner': `<body style="margin:0;overflow:hidden"><div id="page" style="height:100vh;overflow:auto">${block(12, 500)}</div></body>`,
  // really one screen
  '/short': `<body style="margin:0">${block(1, 600)}</body>`,
}

let server, base, canRun = true
test.before(async () => {
  try {
    const b = await chromium.launch()
    await b.close()
  } catch {
    canRun = false
  }
  server = http.createServer((req, res) => {
    const body = PAGES[req.url.split('?')[0]]
    res.writeHead(body ? 200 : 404, { 'content-type': 'text/html' })
    res.end(body ?? 'nope')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
})
test.after(() => server?.close())

test('tall, inner-scroll and short pages: sharp, whole, merged index, preview sheet', async (t) => {
  if (!canRun) return t.skip('Playwright browser not installed')
  const out = await mkdtemp(path.join(os.tmpdir(), 'capture-it-'))
  try {
    // two runs into one folder: the index must keep both
    await run('node', [CLI, `${base}/tall`, `${base}/inner`, '--out', out, '--max-height', '4096'])
    const second = await run('node', [CLI, `${base}/short`, '--out', out, '--max-height', '4096'])
    assert.match(second.stdout, /only one screen tall/)

    const meta = async (slug) => JSON.parse(await readFile(path.join(out, slug, 'capture.json'), 'utf8'))
    const tall = await meta('127-0-0-1-tall')
    const inner = await meta('127-0-0-1-inner')

    for (const m of [tall, inner]) {
      assert.equal(m.pixelWidth, 2880)
      assert.ok(m.tiles.every((x) => x.pixelHeight <= 4096), 'tiles within the limit')
      assert.equal(m.tiles.reduce((s, x) => s + x.pixelHeight, 0), m.pageCssHeight * 2, 'tiles add up to the page')
    }
    assert.equal(tall.pageCssHeight, 12000)
    assert.ok(inner.pageCssHeight >= 6000, `inner page captured in full, got ${inner.pageCssHeight}`)

    const index = JSON.parse(await readFile(path.join(out, 'index.json'), 'utf8'))
    assert.deepEqual(index.sites.map((x) => x.slug).sort(), ['127-0-0-1-inner', '127-0-0-1-short', '127-0-0-1-tall'])
    await access(path.join(out, 'contact-sheet.png'))
  } finally {
    await rm(out, { recursive: true, force: true })
  }
})
