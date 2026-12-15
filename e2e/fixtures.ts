import { test as base, chromium, type BrowserContext, type Worker } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))
// The built, unpacked extension. Run `pnpm build` before the E2E suite.
const pathToExtension = path.join(dirname, '..', 'dist')

// MV3 extensions can only be loaded into a *persistent* context, and only run in
// headed or new-headless Chromium. Locally `pnpm e2e` runs headed; in CI pass
// `--headless=new` via args (see playwright.config.ts note).
export const test = base.extend<{
  context: BrowserContext
  serviceWorker: Worker
}>({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args: [
        // CI has no display: use Chromium's new headless mode, which still runs extensions.
        ...(process.env.CI ? ['--headless=new'] : []),
        `--disable-extensions-except=${pathToExtension}`,
        `--load-extension=${pathToExtension}`,
      ],
    })
    await use(context)
    await context.close()
  },
  // The background service worker — used to drive the toolbar-click/shortcut path
  // (worker → content script) exactly as the real extension does.
  serviceWorker: async ({ context }, use) => {
    let [sw] = context.serviceWorkers()
    if (!sw) sw = await context.waitForEvent('serviceworker')
    await use(sw)
  },
})

export const expect = test.expect
