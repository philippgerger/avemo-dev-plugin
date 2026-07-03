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

/** Open the eyedropper; resolves to the picked #rrggbb, or null on cancel/unsupported. */
export async function pickColor(): Promise<string | null> {
  const Ctor = ctor()
  if (!Ctor) return null
  try {
    const res = await new Ctor().open()
    return res?.sRGBHex ?? null
  } catch {
    return null
  }
}
