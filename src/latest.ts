import { inBrowser, pageScope } from '#/page-scope'
import type { Latest } from '#/releases'
import { site } from '#/site'
import { siteData } from '#/site-data'

/** The release in `site.ts`, for when GitHub cannot be reached. */
export const fallbackLatest: Latest = {
  version: site.version,
  downloads: site.downloads,
  server: {},
  publishedAt: null,
  recentReleases: null,
}

/**
 * The release every page offers: the hero, the download buttons and the footer. The
 * server reads it from GitHub once per request (src/layouts/Site.astro); the browser
 * reads what the server wrote into the page, so both render the same version.
 */
export const latest = (): Latest =>
  (inBrowser ? siteData()?.latest : pageScope()?.latest) ?? fallbackLatest
