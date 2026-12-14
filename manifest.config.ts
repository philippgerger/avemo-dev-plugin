import { defineManifest } from '@crxjs/vite-plugin'
import pkg from './package.json'

// MV3 manifest. The panel + overlays are injected by the content script into a
// Shadow DOM; the background worker only translates the keyboard command / icon
// click into a "toggle" message to the active tab.
export default defineManifest({
  manifest_version: 3,
  name: 'Avemo Dev',
  version: pkg.version,
  description: pkg.description,

  icons: {
    16: 'icons/icon-16.png',
    32: 'icons/icon-32.png',
    48: 'icons/icon-48.png',
    128: 'icons/icon-128.png',
  },

  // No popup — clicking the toolbar icon toggles the in-page panel (handled in
  // the background worker via chrome.action.onClicked).
  action: {
    default_title: 'Avemo Dev — toggle panel (⌘⇧Y)',
    default_icon: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
    },
  },

  background: {
    service_worker: 'src/background/service-worker.ts',
    type: 'module',
  },

  content_scripts: [
    {
      matches: ['http://*/*', 'https://*/*'],
      js: ['src/content/main.ts'],
      run_at: 'document_idle',
      all_frames: false,
    },
  ],

  // `debugger` + `downloads` power the full-page screenshot: the debugger renders the
  // whole page to PNG at full resolution (no scroll-and-stitch), downloads saves the files.
  permissions: ['storage', 'activeTab', 'scripting', 'debugger', 'downloads'],

  // Lets the worker inject the content script into tabs that were already open when the
  // extension was installed or updated.
  host_permissions: ['<all_urls>'],

  commands: {
    'toggle-panel': {
      // NB: ⌘⇧G is the browser's built-in "Find previous" on macOS, so it never
      // reached the extension — ⌘⇧Y / Ctrl⇧Y is conflict-free (rebindable at
      // chrome://extensions/shortcuts).
      suggested_key: { default: 'Ctrl+Shift+Y', mac: 'Command+Shift+Y' },
      description: 'Toggle the Avemo Dev panel',
    },
  },

  // The bundled Inter woff2 files, referenced by the injected @font-face via
  // chrome.runtime.getURL. (On ultra-strict-CSP sites the font may be blocked and
  // gracefully falls back to system-ui.)
  web_accessible_resources: [
    {
      resources: ['fonts/*.woff2'],
      matches: ['http://*/*', 'https://*/*'],
    },
  ],
})
