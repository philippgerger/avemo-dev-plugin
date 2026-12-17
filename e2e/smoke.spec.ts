import fs from 'node:fs'
import { test, expect } from './fixtures'

// These smoke tests exercise the shadow-DOM host + panel wiring that unit tests
// (happy-dom, no real layout/shadow retargeting) can't reach — historically where
// the real regressions have been.

const PAGE = `http://localhost:${process.env.E2E_PORT ?? 5188}/fixture.html`

test('content script boots and mounts the shadow-DOM host', async ({ page }) => {
  await page.goto(PAGE)
  const host = page.locator('#avemo-dev-root')
  await expect(host).toBeAttached()
  // The host uses an OPEN shadow root with two stacked layers.
  const shadow = await host.evaluate((el) => ({
    open: !!el.shadowRoot,
    layers: el.shadowRoot?.querySelectorAll('div').length ?? 0,
  }))
  expect(shadow.open).toBe(true)
  expect(shadow.layers).toBeGreaterThan(0)
})

test('the toggle message opens the panel UI', async ({ page, serviceWorker }) => {
  await page.goto(PAGE)
  await expect(page.locator('#avemo-dev-root')).toBeAttached()

  // Drive the real path: worker → active tab's content script (same message the
  // toolbar click and keyboard command send).
  await serviceWorker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (tab?.id != null) {
      await chrome.tabs.sendMessage(tab.id, { type: 'avemo:toggle-panel', reason: 'action-click' })
    }
  })

  // Playwright pierces open shadow roots for CSS locators.
  await expect(page.locator('.avemo-panel')).toBeVisible()
  await expect(page.getByText('Avemo Dev')).toBeVisible()
  await expect(page.locator('.avemo-tabs')).toBeVisible()
})

test('toggling the column grid injects an overlay', async ({ page, serviceWorker }) => {
  await page.goto(PAGE)
  await expect(page.locator('#avemo-dev-root')).toBeAttached()

  await serviceWorker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (tab?.id != null) {
      await chrome.tabs.sendMessage(tab.id, { type: 'avemo:toggle-panel', reason: 'action-click' })
    }
  })
  await expect(page.locator('.avemo-panel')).toBeVisible()

  // 'G' is the default single-key shortcut for the column grid while the panel is
  // open. It should add column lines inside the overlay layer.
  await page.locator('body').press('g')
  await expect(page.locator('#avemo-dev-root').locator('.avemo-grid__col').first()).toBeAttached()
})

// Full-page capture: the Chrome debugger renders the page to PNG, long pages become
// numbered tiles, and nothing is scaled down (2 device pixels per CSS pixel).
test('full-page capture saves sharp, un-scaled PNG tiles for a very tall page', async ({
  page,
  serviceWorker,
}) => {
  test.setTimeout(120_000)
  await page.goto(`http://localhost:${process.env.E2E_PORT ?? 5188}/tall.html`)
  await expect(page.locator('#avemo-dev-root')).toBeAttached()
  await serviceWorker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (tab?.id != null) {
      await chrome.tabs.sendMessage(tab.id, { type: 'avemo:toggle-panel', reason: 'action-click' })
    }
  })
  await expect(page.locator('.avemo-panel')).toBeVisible()
  await page.locator('.avemo-tabs').getByText('Tools').first().click()
  const cssW = await page.evaluate(() => document.documentElement.clientWidth)
  const cssH = await page.evaluate(() => document.documentElement.scrollHeight)

  await page.getByRole('button', { name: /Capture full page/ }).click()
  await expect(page.locator('.avemo-hint').first()).toContainText('to your downloads', {
    timeout: 90_000,
  })

  const files = await serviceWorker.evaluate(async () => {
    const items = await chrome.downloads.search({ orderBy: ['startTime'], limit: 20 })
    return items.filter((i) => i.state === 'complete').map((i) => i.filename)
  })
  expect(files.length).toBeGreaterThanOrEqual(2) // 20000 CSS px at 2x is over one image

  let totalH = 0
  for (const f of files) {
    const png = fs.readFileSync(f)
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(cssW * 2) // width: exactly 2x, never scaled down
    const h = png.readUInt32BE(20)
    expect(h).toBeLessThanOrEqual(16384) // each image within the limit
    totalH += h
  }
  expect(totalH).toBe(cssH * 2) // tiles add up to the whole page, no gaps
})

// A page that scrolls inside a container (document only one screen tall) must still be
// captured in full, not as a single screen.
test('full-page capture handles a page that scrolls inside a container', async ({
  page,
  serviceWorker,
}) => {
  test.setTimeout(120_000)
  await page.goto(`http://localhost:${process.env.E2E_PORT ?? 5188}/inner.html`)
  await expect(page.locator('#avemo-dev-root')).toBeAttached()
  await serviceWorker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    if (tab?.id != null) {
      await chrome.tabs.sendMessage(tab.id, { type: 'avemo:toggle-panel', reason: 'action-click' })
    }
  })
  await expect(page.locator('.avemo-panel')).toBeVisible()
  await page.locator('.avemo-tabs').getByText('Tools').first().click()
  const innerH = await page.evaluate(() => document.getElementById('page')!.scrollHeight)
  const before = await serviceWorker.evaluate(async () => (await chrome.downloads.search({})).length)

  await page.getByRole('button', { name: /Capture full page/ }).click()
  await expect(page.locator('.avemo-hint').first()).toContainText('to your downloads', {
    timeout: 90_000,
  })

  const files = await serviceWorker.evaluate(async () => {
    const items = await chrome.downloads.search({ orderBy: ['startTime'] })
    return items.filter((i) => i.state === 'complete').map((i) => i.filename)
  })
  const mine = files.slice(before)
  expect(mine.length).toBeGreaterThanOrEqual(1)
  let totalH = 0
  for (const f of mine) totalH += fs.readFileSync(f).readUInt32BE(20)
  expect(totalH).toBe(innerH * 2) // the whole 10000 px of content, not one 900 px screen
})

// An agent or script cannot open the panel (Chrome needs a real click), so a capture can
// also be started by a DOM event, with the result in an attribute on <html>.
test('a capture can be started by a page event, without opening the panel', async ({
  page,
  serviceWorker,
}) => {
  test.setTimeout(120_000)
  await page.goto(`http://localhost:${process.env.E2E_PORT ?? 5188}/tall.html`)
  await expect(page.locator('#avemo-dev-root')).toBeAttached()
  await expect(page.locator('.avemo-panel')).toHaveCount(0) // panel never opened
  const before = await serviceWorker.evaluate(async () => (await chrome.downloads.search({})).length)

  await page.evaluate(() => document.dispatchEvent(new CustomEvent('avemo-capture')))
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-avemo-capture')), { timeout: 90_000 })
    .toMatch(/^done:/)

  const status = await page.evaluate(() => document.documentElement.getAttribute('data-avemo-capture'))
  const [, files, size] = status!.split(':')
  expect(Number(files)).toBeGreaterThanOrEqual(2)
  const cssW = await page.evaluate(() => document.documentElement.clientWidth)
  expect(size.startsWith(`${cssW * 2}x`)).toBe(true)
  const after = await serviceWorker.evaluate(async () => (await chrome.downloads.search({})).length)
  expect(after - before).toBe(Number(files))
})
