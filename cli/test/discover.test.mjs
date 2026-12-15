import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanPageUrl, pickPages, sitemapUrls } from '../lib/discover.mjs'
import { redirectedToLogin } from '../lib/session.mjs'

const O = 'https://app.example.com'

test('cleanPageUrl keeps same-origin pages, drops hash and query', () => {
  assert.equal(cleanPageUrl('/projects?tab=1#top', O), `${O}/projects`)
  assert.equal(cleanPageUrl('/projects/', O), `${O}/projects`)
  assert.equal(cleanPageUrl('/', O), `${O}/`)
})
test('cleanPageUrl drops other sites, files and dangerous links', () => {
  assert.equal(cleanPageUrl('https://other.com/x', O), null)
  assert.equal(cleanPageUrl('mailto:a@b.c', O), null)
  assert.equal(cleanPageUrl('/files/brief.pdf', O), null)
  assert.equal(cleanPageUrl('/logout', O), null)
  assert.equal(cleanPageUrl('/settings/delete-account', O), null)
})
test('pickPages dedupes, puts menu links first, skips sign out by label', () => {
  const pages = pickPages(
    [
      { href: '/a', text: 'Footer A', nav: false },
      { href: '/b', text: 'Menu B', nav: true },
      { href: '/a#x', text: 'dup', nav: false },
      { href: '/x', text: 'Sign out', nav: true },
    ],
    O,
  )
  assert.deepEqual(pages.map((p) => p.url), [`${O}/b`, `${O}/a`])
})
test('sitemapUrls reads loc entries of this origin', () => {
  const xml = `<urlset><url><loc>${O}/one</loc></url><url><loc>https://x.com/no</loc></url></urlset>`
  assert.deepEqual(sitemapUrls(xml, O), [`${O}/one`])
})
test('redirectedToLogin only when we did not ask for the login page', () => {
  assert.equal(redirectedToLogin('https://a.com/profile', 'https://a.com/login?next=/profile'), true)
  assert.equal(redirectedToLogin('https://a.com/login', 'https://a.com/login'), false)
  assert.equal(redirectedToLogin('https://a.com/profile', 'https://a.com/profile'), false)
})
