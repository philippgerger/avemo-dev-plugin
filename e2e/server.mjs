// Minimal static server for the E2E fixture. The content script only matches
// http/https (not file://), so the fixture must be served over http. Kept
// dependency-free on purpose — Playwright starts it via `webServer`.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const dir = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.E2E_PORT ?? 5188)

const server = createServer(async (req, res) => {
  try {
    const url = (req.url ?? '/').split('?')[0]
    const file = url === '/' ? 'fixture.html' : url.replace(/^\/+/, '')
    const body = await readFile(path.join(dir, file))
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('not found')
  }
})

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`e2e fixture server: http://localhost:${PORT}`)
})
