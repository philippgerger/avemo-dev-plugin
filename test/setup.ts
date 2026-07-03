// Minimal in-memory chrome.storage.local + runtime mock so the Pinia store and
// storage layer run under vitest without a real extension environment.

const mem: Record<string, unknown> = {}

function get(keys: unknown): Promise<Record<string, unknown>> {
  if (keys == null) return Promise.resolve({ ...mem })
  if (typeof keys === 'string') return Promise.resolve(keys in mem ? { [keys]: mem[keys] } : {})
  if (Array.isArray(keys)) {
    const out: Record<string, unknown> = {}
    for (const k of keys) if (k in mem) out[k] = mem[k]
    return Promise.resolve(out)
  }
  const out: Record<string, unknown> = { ...(keys as Record<string, unknown>) }
  for (const k of Object.keys(keys as Record<string, unknown>)) if (k in mem) out[k] = mem[k]
  return Promise.resolve(out)
}

function set(obj: Record<string, unknown>): Promise<void> {
  Object.assign(mem, obj)
  return Promise.resolve()
}

function remove(key: string): Promise<void> {
  delete mem[key]
  return Promise.resolve()
}

;(globalThis as unknown as { chrome: unknown }).chrome = {
  storage: { local: { get, set, remove } },
  runtime: { onMessage: { addListener() {} }, sendMessage() {} },
  action: { onClicked: { addListener() {} } },
  commands: { onCommand: { addListener() {} } },
  tabs: { query: () => Promise.resolve([]), sendMessage: () => Promise.resolve() },
}

export function resetChromeStorage(): void {
  for (const k of Object.keys(mem)) delete mem[k]
}
