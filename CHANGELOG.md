# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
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
