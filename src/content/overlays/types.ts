// Contract every overlay renderer implements. The overlay-manager instantiates
// one renderer per overlay kind and calls `update()` whenever config, viewport,
// or scroll changes; `destroy()` on teardown.

export interface OverlayContext {
  /**
   * A fixed, full-viewport layer inside the extension's Shadow DOM
   * (`position: fixed; inset: 0; pointer-events: none`). Grid/baseline/row
   * renderers and the inspector's highlight draw their DOM in here, isolated
   * from the host page's CSS.
   */
  overlayLayer: HTMLElement
  /** The host page document — for outline page-style injection and inspector hit-testing. */
  doc: Document
}

export interface Overlay<C> {
  /** Apply or refresh with the latest config. Renderers own their own enable/disable
   *  based on config flags (e.g. `enabled`, or outlines' containers/text/all). */
  update(config: C): void
  /** Remove all DOM + listeners this renderer created. */
  destroy(): void
}

export type OverlayFactory<C> = (ctx: OverlayContext) => Overlay<C>
