import type { SiteRecord, GlobalSettings } from './types'
import { DEFAULT_GLOBAL, DEFAULT_KEYMAP, cloneConfig } from './defaults'

// Persistence lives in chrome.storage.local:
//   - `global`        -> GlobalSettings (theme, keymap, custom presets)
//   - `site:<host>`   -> SiteRecord (per-domain overlay config + panel state)
// Content scripts have direct access with the "storage" permission.
//
// Every call is wrapped so a failing storage op never propagates. This tool is
// routinely reloaded while tabs stay open, which invalidates the extension
// context ("Extension context invalidated"); reads then fall back to defaults so
// boot() still completes, and writes are swallowed instead of throwing unhandled.

const GLOBAL_KEY = 'global'

export function siteKey(host: string): string {
  return `site:${host}`
}

export function currentHost(): string {
  return location.hostname || location.origin || 'unknown'
}

export async function loadSite(host: string): Promise<SiteRecord | null> {
  const key = siteKey(host)
  try {
    const out = await chrome.storage.local.get(key)
    return (out?.[key] as SiteRecord) ?? null
  } catch {
    return null
  }
}

export async function saveSite(host: string, record: SiteRecord): Promise<void> {
  try {
    await chrome.storage.local.set({ [siteKey(host)]: record })
  } catch {
    // context invalidated / quota — nothing actionable.
  }
}

export async function clearSite(host: string): Promise<void> {
  try {
    await chrome.storage.local.remove(siteKey(host))
  } catch {
    // ignore
  }
}

export async function loadGlobal(): Promise<GlobalSettings> {
  try {
    const out = await chrome.storage.local.get(GLOBAL_KEY)
    const stored = out?.[GLOBAL_KEY] as Partial<GlobalSettings> | undefined
    // Merge so new keymap actions / fields added in later versions get defaults.
    return {
      ...DEFAULT_GLOBAL,
      ...stored,
      keymap: { ...DEFAULT_KEYMAP, ...(stored?.keymap ?? {}) },
      customPresets: stored?.customPresets ?? [],
    }
  } catch {
    return cloneConfig(DEFAULT_GLOBAL)
  }
}

export async function saveGlobal(settings: GlobalSettings): Promise<void> {
  try {
    await chrome.storage.local.set({ [GLOBAL_KEY]: settings })
  } catch {
    // ignore
  }
}
