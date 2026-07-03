import type { OutlineConfig } from '@/lib/types'
import type { Overlay, OverlayContext } from './types'

// Block/container-ish tags.
const CONTAINER_TAGS = [
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'nav',
  'aside',
  'ul',
  'ol',
  'form',
  'figure',
  'table',
]

// Text-bearing tags.
const TEXT_TAGS = [
  'p',
  'span',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'li',
  'label',
  'strong',
  'em',
  'small',
  'blockquote',
  'figcaption',
  'td',
  'th',
]

const STYLE_ID = 'avemo-outlines'

// Prefix every selector with `body ` so our own host (#avemo-dev-root, a direct
// child of <html>, never under <body>) can never be caught by these rules.
function scoped(tags: string[]): string {
  return tags.map((t) => `body ${t}`).join(', ')
}

/**
 * Color-coded element outlines painted on the HOST PAGE (not the shadow root).
 * Because the target elements live in the page, we inject a <style> into the
 * page <head> rather than into the extension's shadow tree.
 *
 * Specificity note: `body div` (0,0,2) beats `body *` (0,0,1), so the container
 * and text colors correctly win where they apply and `all` only fills the rest —
 * regardless of source order.
 */
export function createOutlines(ctx: OverlayContext): Overlay<OutlineConfig> {
  const style = ctx.doc.createElement('style')
  style.id = STYLE_ID
  ;(ctx.doc.head ?? ctx.doc.documentElement).appendChild(style)

  return {
    update(cfg) {
      const rules: string[] = []

      if (cfg.containers) {
        rules.push(
          `${scoped(CONTAINER_TAGS)} { outline: 1px solid ${cfg.containerColor} !important; outline-offset: -1px !important; }`,
        )
      }
      if (cfg.text) {
        rules.push(
          `${scoped(TEXT_TAGS)} { outline: 1px solid ${cfg.textColor} !important; outline-offset: -1px !important; }`,
        )
      }
      if (cfg.all) {
        rules.push(
          `body * { outline: 1px solid ${cfg.allColor} !important; outline-offset: -1px !important; }`,
        )
      }

      // Empty when no flags are on.
      style.textContent = rules.join('\n')
    },
    destroy() {
      style.remove()
    },
  }
}
