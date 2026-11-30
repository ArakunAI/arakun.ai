import type { Platform } from './site.ts'

/**
 * Every download on the site goes through `/dl/<file>` (src/routes/dl.$file.ts), which
 * counts it on the server and redirects to the file on GitHub. A click on a link straight
 * to GitHub could only be counted in the browser, after the cookie banner, so most
 * downloads went uncounted. This module holds what both sides need, and nothing that
 * runs only in the Worker, so `node --test` can check it.
 */

export type ServerArch = 'x86_64' | 'arm64'

export const DOWNLOAD_FILES = {
  'linux-x86_64': { kind: 'app', platform: 'Linux' },
  'linux-arm64': { kind: 'app', platform: 'Linux arm64' },
  'windows-x86_64': { kind: 'app', platform: 'Windows' },
  'macos-arm64': { kind: 'app', platform: 'macOS' },
  'server-linux-x86_64': { kind: 'server', arch: 'x86_64' },
  'server-linux-arm64': { kind: 'server', arch: 'arm64' },
} as const satisfies Record<
  string,
  { kind: 'app'; platform: Platform } | { kind: 'server'; arch: ServerArch }
>

export type DownloadFile = keyof typeof DOWNLOAD_FILES

export function isDownloadFile(value: string): value is DownloadFile {
  return Object.hasOwn(DOWNLOAD_FILES, value)
}

const APP_FILES = {
  Linux: 'linux-x86_64',
  'Linux arm64': 'linux-arm64',
  Windows: 'windows-x86_64',
  macOS: 'macos-arm64',
} as const satisfies Record<Platform, DownloadFile>

const SERVER_FILES = {
  x86_64: 'server-linux-x86_64',
  arm64: 'server-linux-arm64',
} as const satisfies Record<ServerArch, DownloadFile>

/** The site's link for a download: the app for a platform, or arakun-server for an architecture. */
export function downloadPath(
  target: { platform: Platform } | { server: ServerArch }
): `/dl/${DownloadFile}` {
  return `/dl/${'platform' in target ? APP_FILES[target.platform] : SERVER_FILES[target.server]}`
}

/** The name events give the download, the same as the button says. */
export function downloadLabel(file: DownloadFile): string {
  const spec = DOWNLOAD_FILES[file]
  return spec.kind === 'app' ? spec.platform : `Server ${spec.arch}`
}

// A `data-section` name. Anything else in `?from=` is dropped, so the link can't carry
// a stranger's text into the events.
const SECTION = /^[a-z0-9-]{1,40}$/u

export function sectionFrom(value: string | null): string | null {
  return value && SECTION.test(value) ? value : null
}

/**
 * Where the visitor came from: the path of our own page, or only the host of another
 * site, never its full address.
 */
export function refererOf(
  referer: string | null,
  origin: string
): { page: string | null; referrerHost: string | null } {
  if (!referer) {
    return { page: null, referrerHost: null }
  }
  try {
    const url = new URL(referer)
    return url.origin === origin
      ? { page: url.pathname, referrerHost: null }
      : { page: null, referrerHost: url.hostname }
  } catch {
    return { page: null, referrerHost: null }
  }
}

// Crawlers and link previews follow links too. They aren't downloads.
const BOT =
  /bot\b|bot\/|crawl|spider|slurp|preview|scrape|facebookexternalhit|headless|lighthouse|monitor/iu

export function isBot(userAgent: string | null): boolean {
  return userAgent !== null && BOT.test(userAgent)
}

/** A run on a developer's machine, whose events would mix with real visitors'. */
export function isLocalHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.localhost')
  )
}

/**
 * The visitor's PostHog id and session, from the cookie posthog-js keeps. The cookie
 * only exists once the visitor accepted analytics, so without consent this is empty and
 * the count stays anonymous.
 */
export function posthogVisitor(
  cookieHeader: string | null,
  token: string
): { distinctId?: string; sessionId?: string } {
  if (!(cookieHeader && token)) {
    return {}
  }
  const name = `ph_${token}_posthog`
  for (const part of cookieHeader.split(';')) {
    const at = part.indexOf('=')
    if (at === -1 || part.slice(0, at).trim() !== name) {
      continue
    }
    try {
      const state: unknown = JSON.parse(decodeURIComponent(part.slice(at + 1).trim()))
      if (typeof state !== 'object' || state === null) {
        return {}
      }
      const { distinct_id: distinctId, $sesid: sesid } = state as Record<string, unknown>
      const sessionId = Array.isArray(sesid) ? sesid[1] : undefined
      return {
        distinctId: typeof distinctId === 'string' && distinctId ? distinctId : undefined,
        sessionId: typeof sessionId === 'string' && sessionId ? sessionId : undefined,
      }
    } catch {
      return {}
    }
  }
  return {}
}

/** Never cached, so every download reaches the Worker and is counted. */
export function downloadRedirect(location: string): Response {
  return new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store' } })
}
