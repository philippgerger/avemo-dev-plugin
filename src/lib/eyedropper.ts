import { hideHost } from './host'

// Thin wrapper over the native EyeDropper API (Chrome 95+). It isn't in the TS
// DOM lib, so it's read via a locally-typed cast.
interface EyeDropperResult {
  sRGBHex: string
}
interface EyeDropperInstance {
  open(): Promise<EyeDropperResult>
}
type EyeDropperCtor = new () => EyeDropperInstance

function ctor(): EyeDropperCtor | undefined {
  return (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper
}

export function eyedropperSupported(): boolean {
  return typeof ctor() === 'function'
}

// Our whole UI (panel + overlay grids/rulers) lives inside the host element. The
// EyeDropper samples the *rendered* screen, so we hide the host while it's open —
// otherwise a grid line or the panel itself would be picked instead of the page
// underneath. hideHost() is ref-counted so this stays correct even if a full-page
// capture is hiding the host at the same time.

/** Open the eyedropper; resolves to the picked #rrggbb, or null on cancel/unsupported. */
export async function pickColor(): Promise<string | null> {
  const Ctor = ctor()
  if (!Ctor) return null
  // Hide synchronously (preserves the click's user activation) — it repaints
  // long before the user moves to a pixel and clicks.
  const releaseHost = hideHost()
  try {
    const res = await new Ctor().open()
    return res?.sRGBHex ?? null
  } catch {
    return null
  } finally {
    releaseHost()
  }
}
