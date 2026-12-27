import { isDocsPath } from './docs-path.ts'
import { site } from './site.ts'

const siteOrigin = new URL(site.url).origin
const FILE = /\.[a-z0-9]+$/iu

/** The URL of a link to another page the router has, or `undefined` for any other link. */
export function pageUrl(href: string) {
  // A jump on the same page has no page change to animate.
  if (!href || href.startsWith('#')) {
    return
  }
  let url: URL
  try {
    url = new URL(href, siteOrigin)
  } catch {
    return
  }
  // The browser has no routes for the files the server makes, and no page has a dot in its
  // path. The docs are another Worker's, so only a full page load reaches them.
  if (url.origin !== siteOrigin || FILE.test(url.pathname) || isDocsPath(url.pathname)) {
    return
  }
  // A query string is rare here and the router would parse it as search params; reload instead.
  return url.search ? undefined : url
}
