import { defineConfig } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 5188)

// E2E suite for the built extension. Prereq: `pnpm build` (the tests load
// `dist/`). MV3 extensions need a persistent context in headed / new-headless
// Chromium — see e2e/fixtures.ts. In CI without a display, run under xvfb
// (`xvfb-run -a pnpm e2e`) or Chromium's new headless.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node e2e/server.mjs',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { E2E_PORT: String(PORT) },
  },
})
