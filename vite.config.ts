import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.config'

// CRXJS builds the MV3 extension (background + content scripts) from the manifest.
// The panel UI is a Vue app mounted inside a Shadow DOM by the content script, so
// component styles are imported as `?inline` strings and injected into the shadow
// root — never declared as `content_scripts[].css` (which would leak into the page).
export default defineConfig({
  plugins: [vue(), crx({ manifest })],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      // Keep filenames stable-ish; CRXJS manages the rest.
      output: { chunkFileNames: 'assets/chunk-[hash].js' },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: { port: 5173 },
  },
})
