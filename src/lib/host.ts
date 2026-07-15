// The single id of the extension's shadow-DOM host element. Every module that
// hit-tests against our own UI, or hides it to sample/screenshot the page
// underneath, must use THIS value — importing it keeps the (formerly five) call
// sites from silently drifting if the id ever changes.
export const HOST_ID = 'avemo-dev-root'

// Ref-counted visibility of the host. The eyedropper and the full-page
// screenshot both hide the host so a screen-sampling API sees only the page;
// naive save/restore of the inline `visibility` clobbers the other when they
// overlap (e.g. opening the eyedropper mid-capture), which could leave the whole
// UI stuck hidden. Counting the hides — and snapshotting the original value only
// on the first — makes overlapping callers safe.
let hideDepth = 0
let savedVis = ''

/**
 * Hide the extension UI (panel + overlays). Returns a release function that
 * reverses *this* caller's hide; the host only becomes visible again once every
 * outstanding hide has been released. Idempotent per returned releaser.
 */
export function hideHost(doc: Document = document): () => void {
  const host = doc.getElementById(HOST_ID)
  if (hideDepth === 0 && host) {
    savedVis = host.style.getPropertyValue('visibility')
    host.style.setProperty('visibility', 'hidden')
  }
  hideDepth++
  let released = false
  return () => {
    if (released) return
    released = true
    hideDepth = Math.max(0, hideDepth - 1)
    if (hideDepth === 0) {
      const h = doc.getElementById(HOST_ID)
      if (h) {
        if (savedVis) h.style.setProperty('visibility', savedVis)
        else h.style.removeProperty('visibility')
      }
    }
  }
}
