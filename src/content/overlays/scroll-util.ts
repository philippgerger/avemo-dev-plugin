/**
 * Resolve the scroll offset of whatever actually scrolled, for the baseline/row
 * "scroll with page" mode. Handles both the document scroller (window / <html> /
 * <body>) and a page-level nested app-shell scroller (Gmail / Notion / Linear,
 * whose scroll events fire on an inner element and don't bubble to window).
 *
 * Small widget scrolls (a scroller shorter than half the viewport) return null so
 * a tiny inner scroll never yanks a full-viewport overlay. Pass `target = null` to
 * read the document scroller's current offset (used for the initial paint).
 */
export function resolveScrollTop(
  doc: Document,
  win: Window,
  target: EventTarget | null,
): number | null {
  const se = doc.scrollingElement as HTMLElement | null
  if (
    target == null ||
    target === doc ||
    target === win ||
    target === doc.documentElement ||
    target === doc.body
  ) {
    return se ? se.scrollTop : win.scrollY
  }
  if (target instanceof Element && target.clientHeight >= win.innerHeight * 0.5) {
    return (target as HTMLElement).scrollTop
  }
  return null
}
