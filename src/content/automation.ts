import { captureFullPage } from '@/lib/screenshot'

// Start a full-page capture WITHOUT opening the panel. Chrome only opens extension UI from
// a real click or the real keyboard shortcut, so a script or an AI agent driving the page
// cannot press the "Capture full page" button. Instead the page (or the agent's JavaScript)
// dispatches a DOM event, and the content script, which sees the same DOM, answers through
// an attribute on <html>:
//
//   document.dispatchEvent(new CustomEvent('avemo-capture'))
//   document.documentElement.getAttribute('data-avemo-capture')
//     'running'  |  'done:<files>:<width>x<height>'  |  'error:<message>'
//
// What a page can do with this is limited to saving a PNG of ITSELF to the Downloads folder
// (nothing is sent anywhere), and captures are spaced out so a page cannot spam them.

export const CAPTURE_EVENT = 'avemo-capture'
export const RESULT_ATTR = 'data-avemo-capture'
const MIN_GAP_MS = 5000

export function installAutomation(doc: Document = document): void {
  let running = false
  let lastEnd = 0
  doc.addEventListener(CAPTURE_EVENT, async () => {
    const el = doc.documentElement
    if (running) return
    if (Date.now() - lastEnd < MIN_GAP_MS) {
      el.setAttribute(RESULT_ATTR, 'error:too soon after the last capture, wait a few seconds')
      return
    }
    running = true
    el.setAttribute(RESULT_ATTR, 'running')
    try {
      const res = await captureFullPage()
      el.setAttribute(
        RESULT_ATTR,
        res.ok ? `done:${res.files ?? 1}:${res.pixelWidth}x${res.pixelHeight}` : `error:${res.error ?? 'capture failed'}`,
      )
    } catch (e) {
      el.setAttribute(RESULT_ATTR, `error:${e instanceof Error ? e.message : String(e)}`)
    } finally {
      running = false
      lastEnd = Date.now()
    }
  })
}
