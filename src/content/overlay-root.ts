import panelCss from '../styles/panel.css?inline'
import { HOST_ID } from '../lib/host'

// The single host element the whole extension lives in. Everything is inside its
// (open) shadow root, so the host page can neither restyle our UI nor be styled
// by it. Two stacked layers:
//   overlayLayer — grids / baseline / rows / inspector highlight (pointer-events: none)
//   uiLayer      — the Vue panel (children opt back into pointer-events)
export interface AvemoRoot {
  host: HTMLElement
  shadow: ShadowRoot
  overlayLayer: HTMLElement
  uiLayer: HTMLElement
  destroy(): void
}

const FONTS_ID = 'avemo-fonts'

// Bundled Inter (document-scoped @font-face named 'AvemoInter', so it applies to
// our shadow tree too without clobbering the page's own 'Inter'). Loaded from the
// extension's web-accessible fonts; falls back to system-ui if blocked by CSP.
function injectFonts(doc: Document): void {
  if (doc.getElementById(FONTS_ID)) return
  if (typeof chrome === 'undefined' || !chrome.runtime?.getURL) return
  const face = (w: number) =>
    `@font-face{font-family:'AvemoInter';font-style:normal;font-weight:${w};` +
    `font-display:swap;src:url('${chrome.runtime.getURL(`fonts/inter-${w}.woff2`)}') format('woff2');}`
  const style = doc.createElement('style')
  style.id = FONTS_ID
  style.textContent = [400, 500, 600].map(face).join('')
  ;(doc.head ?? doc.documentElement).appendChild(style)
}

export function createAvemoRoot(doc: Document = document): AvemoRoot {
  injectFonts(doc)

  // Reuse if a previous instance exists (e.g. HMR / double-inject).
  const existing = doc.getElementById(HOST_ID)
  if (existing) existing.remove()

  const host = doc.createElement('div')
  host.id = HOST_ID
  // Inline the host frame so it can't be overridden by a page `#avemo-dev-root {}`.
  host.setAttribute(
    'style',
    [
      'position:fixed',
      'inset:0',
      'margin:0',
      'padding:0',
      'border:0',
      'width:100%',
      'height:100%',
      'pointer-events:none',
      'z-index:2147483647', // max — a dev overlay must sit above all page UI
      'color-scheme:dark',
      'background:transparent', // neutralize the popover UA Canvas background
      'overflow:visible', // neutralize the popover UA overflow:auto
    ].join(';'),
  )

  const shadow = host.attachShadow({ mode: 'open' })

  const style = doc.createElement('style')
  style.textContent = panelCss
  shadow.appendChild(style)

  const overlayLayer = doc.createElement('div')
  overlayLayer.className = 'avemo-overlay-layer'
  overlayLayer.setAttribute(
    'style',
    'position:fixed;inset:0;pointer-events:none;overflow:hidden;',
  )

  const uiLayer = doc.createElement('div')
  uiLayer.className = 'avemo-ui-layer'
  // The layer itself is click-through; the panel root re-enables pointer events.
  uiLayer.setAttribute('style', 'position:fixed;inset:0;pointer-events:none;')

  shadow.appendChild(overlayLayer)
  shadow.appendChild(uiLayer)

  // Promote the host into the browser TOP LAYER via the Popover API so it escapes
  // any transform / filter / contain on <html> — otherwise our position:fixed host
  // & overlays would size/position relative to the <html> box instead of the
  // viewport (breaks Dark Reader filter mode, root page-transition libs, etc.).
  // Feature-detected; on failure we drop the attribute so the UA's
  // `[popover]:not(:popover-open){display:none}` rule can't hide the whole tool.
  const canPopover = typeof host.showPopover === 'function'
  if (canPopover) host.setAttribute('popover', 'manual')

  ;(doc.documentElement || doc.body).appendChild(host)

  if (canPopover) {
    try {
      host.showPopover()
    } catch {
      host.removeAttribute('popover') // fall back to plain fixed positioning
    }
  }

  return {
    host,
    shadow,
    overlayLayer,
    uiLayer,
    destroy() {
      host.remove()
    },
  }
}
