# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- A full-page capture can be started without opening the panel: dispatch
  `document.dispatchEvent(new CustomEvent('avemo-capture'))` on the page and read the result
  from `document.documentElement.getAttribute('data-avemo-capture')`
  (`running`, `done:<files>:<w>x<h>` or `error:<message>`). Made for AI agents and scripts,
  which cannot click the toolbar icon. Files are now named with the page path too.

### Fixed
- **Full-page screenshot stays sharp on long pages.** It used to glue every screen onto
  one canvas capped at 16384 px, so a long page was shrunk (a 15000 px tall page at 2x
  came out at about 1.09x, roughly half the pixels). It now asks Chrome's debugger to
  render the page directly at 2 pixels per CSS pixel, and saves pages that are too tall
  for one image as numbered PNG tiles. Nothing is scaled down.

### Added
- The full-page screenshot (extension and `capture`) now handles pages that scroll inside a
  container instead of the document: it makes the window as tall as the content for the
  capture, so the whole page is saved, not one screen.
- `capture` writes `contact-sheet.png` (one small preview per site), merges `index.json`
  across runs, retries a failed site once, and warns when a page is only one screen tall.
- `capture`, a command line tool for the same job (`cli/`): sharp full-page screenshots
  of any website, batch mode, numbered tiles for very tall pages, and a `capture.json`
  next to each shot. See [cli/README.md](./cli/README.md).
- New extension permissions `debugger` and `downloads` (for the screenshot above).
  Chrome shows its "debugging" bar while a capture runs.
- Public repository: MIT license, contribution guide, issue/PR templates, and a
  continuous-integration workflow (type-check, unit tests, build).

## [0.1.0]

Initial development release.

### Added
- **Column grid** overlay — configurable count, gutter, margin, max-width, and
  `stretch` / `center` alignment, with an optional responsive per-breakpoint mode.
- **Baseline grid** and **row** overlays for verifying vertical rhythm.
- **Element outlines** for containers, text nodes, or every element.
- **Hover inspector** reading out box model, typography, colors, and size, with
  pin-on-click and copy classes / CSS / color actions.
- **Tools tab** — pixel measure, rulers with draggable per-site guides, an
  eyedropper (with recent colors), grid-snap, and full-page screenshot capture.
- **Floating glass panel** — draggable, minimizable, styled with the avemo OKLCH
  token system; toggled with `⌘⇧Y` / `Ctrl+Shift+Y` or the toolbar icon.
- **Per-site persistence** of overlay config and panel state in `chrome.storage.local`.
- Built-in presets (Avemo 12-col, 8pt/4pt baseline, Centered 1200 · 12) plus
  user-saved custom presets.
- Full **Shadow DOM isolation** so page CSS and the extension's styles never mix.
- Bundled **Inter** font, injected via an in-shadow `@font-face`.
- **Vitest** unit suite and a **Playwright** end-to-end smoke suite that drives the
  built extension in a real Chromium context.

[Unreleased]: https://github.com/philippgerger/avemo-dev-plugin/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/philippgerger/avemo-dev-plugin/releases/tag/v0.1.0
