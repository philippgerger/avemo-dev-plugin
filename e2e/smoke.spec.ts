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
