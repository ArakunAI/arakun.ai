import { env } from 'cloudflare:workers'
import { captureServerEvent } from '@rivi-software/posthog-tanstack-start/server'
import type { DownloadFile } from '#/download-links'
import {
  downloadLabel,
  installClient,
  isBot,
  isLocalHost,
  posthogVisitor,
  refererOf,
  sectionFrom,
} from '#/download-links'
import { languageOfPath } from '#/site-language'

/**
 * Downloads and install scripts, counted by the Worker. A count carries no cookie, IP
 * address or user agent: the Worker sends it, so PostHog only sees Cloudflare. That is
 * why it needs no consent, like the server's error reports (the privacy page says so).
 * A visitor who accepted analytics has PostHog's cookie, and then the count joins their
 * visit, so a funnel can run from a page to the download.
 *
 * PostHog is imported statically, unlike in src/waitlist.ts: only server handlers import
 * this module, and the count must register its waitUntil before the response goes out.
 */

// Counts from a developer's machine or a crawler are not downloads.
function skip(request: Request): boolean {
  return isLocalHost(new URL(request.url).hostname) || isBot(request.headers.get('user-agent'))
}

/**
 * One download of a release file. `site`: a button on a page, which knows the page and
 * the visit. `install script`: the archive the install line downloads, which knows the
 * program that fetched it.
 */
export function countDownload(
  request: Request,
  download: { file: DownloadFile | null; asset?: string; version: string },
  via: 'site' | 'install script'
) {
  if (skip(request)) {
    return
  }
  const common = {
    file: download.file,
    platform: download.file ? downloadLabel(download.file) : null,
    version: download.version,
    via,
  }
  if (via === 'install script') {
    captureServerEvent('download started', undefined, {
      ...common,
      asset: download.asset ?? null,
      client: installClient(request.headers.get('user-agent')),
    })
    return
  }
  const url = new URL(request.url)
  const { page, referrerHost } = refererOf(request.headers.get('referer'), url.origin)
  const visitor = posthogVisitor(request.headers.get('cookie'), env.POSTHOG_PROJECT_TOKEN)
  captureServerEvent('download started', visitor.distinctId, {
    ...common,
    section: sectionFrom(url.searchParams.get('from')),
    page,
    // The page the button was on, as browser events carry it (src/analytics.ts).
    site_language: page ? languageOfPath(page) : null,
    referrer_host: referrerHost,
    // The site never makes person profiles (person_profiles: 'identified_only' in the browser).
    $process_person_profile: false,
    ...(visitor.sessionId ? { $session_id: visitor.sessionId } : {}),
  })
}

export type InstallScript = 'sh' | 'server' | 'ps1'

export function countInstall(request: Request, script: InstallScript) {
  if (skip(request)) {
    return
  }
  captureServerEvent('install script fetched', undefined, {
    script,
    client: installClient(request.headers.get('user-agent')),
  })
}
