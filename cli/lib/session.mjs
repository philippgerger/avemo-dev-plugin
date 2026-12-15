// Saved logins. One file per site (host name) with the browser's cookies and local storage,
// written by `capture --login <url>` and used automatically by every later capture of that
// host. It is a secret like a browser profile: it lives only in the user's config folder,
// readable by the owner only, and is never written into a project.
import os from 'node:os'
import path from 'node:path'
import { existsSync } from 'node:fs'

export const SESSION_DIR =
  process.env.CAPTURE_SESSION_DIR || path.join(os.homedir(), '.config', 'avemo-capture', 'sessions')

export const sessionFile = (host) => path.join(SESSION_DIR, `${host}.json`)
export const hasSession = (host) => existsSync(sessionFile(host))

// A page that sent us to a sign-in screen instead of the content we asked for.
const LOGINISH = /\/(log-?in|sign-?in|signin|sso|auth|authenticate|session\/new)(\/|$|\?)/i
export function redirectedToLogin(requestedUrl, finalUrl) {
  try {
    const req = new URL(requestedUrl)
    const fin = new URL(finalUrl)
    return LOGINISH.test(fin.pathname + '/') && !LOGINISH.test(req.pathname + '/')
  } catch {
    return false
  }
}
