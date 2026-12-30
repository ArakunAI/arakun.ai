import type { PostHogBrowserConfig } from '@rivi-software/posthog-tanstack-start/browser'
import type { Latest } from '#/releases'

/**
 * What the server knows and the browser needs: the layout writes it into the page as
 * JSON (src/layouts/Site.astro), and scripts and islands read it here. Islands share no
 * React context, so this is how the same facts reach each of them.
 */
export interface SiteData {
  /** The release the page offers. */
  latest: Latest
  /** PostHog's settings from the Worker's vars. Null turns PostHog off. */
  posthog: PostHogBrowserConfig | null
  /** The origin of our support system (Supsys), for /help/tickets. Null where there is none. */
  supportUrl: string | null
}

export const SITE_DATA_ID = 'site-data'

let data: SiteData | null | undefined

/** The page's data, in the browser. Null on a page without the site's layout. */
export function siteData(): SiteData | null {
  if (data === undefined) {
    const text = document.querySelector(`#${SITE_DATA_ID}`)?.textContent
    data = text ? (JSON.parse(text) as SiteData) : null
  }
  return data
}
