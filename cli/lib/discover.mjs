// Page discovery: from the links found on a site, pick the pages worth capturing.

// Links that do something when opened (sign out, delete ...) or are not pages.
const DANGEROUS = /(log[\s-]?out|sign[\s-]?out|delete|remove|unsubscribe|revoke|disconnect|deactivate|cancel[\s-]?account)/i
const FILE_EXT = /\.(pdf|png|jpe?g|gif|svg|webp|ico|zip|mp4|mov|mp3|csv|xlsx?|docx?|pptx?|xml|json|txt)$/i

/** A clean page URL on the same origin (no hash, no query), or null if it is not a page to capture. */
export function cleanPageUrl(href, origin) {
  let u
  try {
    u = new URL(href, origin)
  } catch {
    return null
  }
  if (u.origin !== origin) return null
  if (!/^https?:$/.test(u.protocol)) return null
  const p = u.pathname.replace(/\/+$/, '') || '/'
  if (DANGEROUS.test(p) || FILE_EXT.test(p)) return null
  return origin + (p === '/' ? '/' : p)
}

/**
 * links: [{ href, text, nav }] as found on a page. Returns unique pages in order, menu
 * links first, each with a short label.
 */
export function pickPages(links, origin) {
  const seen = new Map()
  const order = [...links].sort((x, y) => Number(!!y.nav) - Number(!!x.nav))
  for (const l of order) {
    if (DANGEROUS.test(l.text ?? '')) continue
    const url = cleanPageUrl(l.href, origin)
    if (!url || seen.has(url)) continue
    seen.set(url, { url, label: (l.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 60), nav: !!l.nav })
  }
  return [...seen.values()]
}

/** URLs from a sitemap.xml body. */
export function sitemapUrls(xml, origin) {
  const out = []
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const url = cleanPageUrl(m[1], origin)
    if (url) out.push(url)
  }
  return out
}
