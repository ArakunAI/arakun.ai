import { currentLanguage, rememberedLanguage } from '#/i18n'
import { inBrowser, pageScope } from '#/page-scope'
import { pageUrl } from '#/page-url'
import { localizePath, parsePath, sourceLanguage } from '#/site-language'

/** The English path of the page being rendered: /features on /nl/features. */
export const currentPath = (): string =>
  inBrowser ? (parsePath(location.pathname)?.path ?? location.pathname) : (pageScope()?.path ?? '/')

/**
 * A link's address in the visitor's language. A link from a Dutch page stays in Dutch,
 * unless the page it opens is English only. What follows the path stays: `?topic=help`, `#faq`. From an English-only page, such as the help
 * center, links follow the language the visitor picked in the switcher.
 *
 * Anything that is no page of this site stays as it is: other sites, mail, a jump on the
 * same page, the files the server makes, such as /install.sh, and the docs.
 */
export function linkHref(href: string): string {
  const url = pageUrl(href)
  if (!url) {
    return href
  }
  const here = currentLanguage()
  const language = here === sourceLanguage ? (rememberedLanguage() ?? here) : here
  return `${localizePath(url.pathname, language)}${url.search}${url.hash}`
}

/** Whether a link opens the page being rendered. Exact: /blog is not current on a post. */
export function isCurrentPage(href: string): boolean {
  const url = pageUrl(href)
  return url !== undefined && url.pathname === currentPath()
}
