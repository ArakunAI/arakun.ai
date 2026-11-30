import { env } from 'cloudflare:workers'
import { captureServerEvent } from '@rivi-software/posthog-tanstack-start/server'
import type { DownloadFile } from '#/download-links'
import {
  downloadLabel,
  isBot,
  isLocalHost,
  posthogVisitor,
  refererOf,
  sectionFrom,
} from '#/download-links'

/**
 * Downloads, counted by the Worker. A count carries no cookie, IP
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

/** One download from a button on the site, with the page and the visit that led to it. */
export function countDownload(request: Request, download: { file: DownloadFile; version: string }) {
  if (skip(request)) {
    return
  }
  const url = new URL(request.url)
  const { page, referrerHost } = refererOf(request.headers.get('referer'), url.origin)
  const visitor = posthogVisitor(request.headers.get('cookie'), env.POSTHOG_PROJECT_TOKEN)
  captureServerEvent('download started', visitor.distinctId, {
    file: download.file,
    platform: downloadLabel(download.file),
    version: download.version,
    section: sectionFrom(url.searchParams.get('from')),
    page,
    referrer_host: referrerHost,
    // The site never makes person profiles (person_profiles: 'identified_only' in the browser).
    $process_person_profile: false,
    ...(visitor.sessionId ? { $session_id: visitor.sessionId } : {}),
  })
}
