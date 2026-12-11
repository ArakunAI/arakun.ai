/**
 * The URL rules for the site's languages. English, the source language, keeps the URLs it
 * always had; every other language puts its code in front: /features is /nl/features in
 * Dutch. Only translated pages have those URLs. The docs and the changelog stay English.
 * See agents/adr/0002-translate-the-site-through-poeditor.md and
 * agents/adr/0004-translate-the-blog.md.
 */

/** Every language the site has a message file for (messages/<language>.json). */
export const siteLanguages = ['en', 'nl', 'es'] as const

export type SiteLanguage = (typeof siteLanguages)[number]

/** The language the site is written in. Its pages have no prefix. */
export const sourceLanguage: SiteLanguage = 'en'

/**
 * The languages offered in the switcher and the sitemap, and open to search engines. A
 * language goes here by hand, after a person has read all of it, and stays.
 */
export const liveLanguages: readonly SiteLanguage[] = ['en', 'nl', 'es']

/** Each language by its own name, as the switcher shows it. */
export const languageNames: Record<SiteLanguage, string> = {
  en: 'English',
  nl: 'Nederlands',
  es: 'Español',
}

const translatedPaths = new Set([
  '/',
  '/features',
  '/download',
  '/pro',
  '/about',
  '/contact',
  '/privacy',
  '/blog',
])
const translatedPrefixes = ['/beta/', '/blog/']

const withoutTrailingSlash = (path: string) =>
  path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path

/** Whether a page, by its English path, is offered in every site language. */
export function isTranslatedPage(path: string): boolean {
  const page = withoutTrailingSlash(path)
  return translatedPaths.has(page) || translatedPrefixes.some((prefix) => page.startsWith(prefix))
}

export const isSiteLanguage = (value: string): value is SiteLanguage =>
  (siteLanguages as readonly string[]).includes(value)

/**
 * Splits a URL path into its language and the English path the router knows. Null when
 * the path names a language but no page in it, such as /nl/changelog.
 */
export function parsePath(path: string): { language: SiteLanguage; path: string } | null {
  const [, first = '', ...rest] = path.split('/')
  if (first === sourceLanguage || !isSiteLanguage(first)) {
    return { language: sourceLanguage, path }
  }
  const page = `/${rest.join('/')}`
  return isTranslatedPage(page) ? { language: first, path: page } : null
}

/** The language of the page at a URL path. A path with no page falls back to English. */
export const languageOfPath = (path: string): SiteLanguage =>
  parsePath(path)?.language ?? sourceLanguage

/**
 * The path of a page in a language. A page that exists in English only keeps its path, so a
 * link to the changelog from a Dutch page opens the English changelog.
 */
export function localizePath(path: string, language: SiteLanguage): string {
  // A path that already has a prefix is no translated page, so it stays as it is too.
  if (language === sourceLanguage || !isTranslatedPage(path)) {
    return path
  }
  return path === '/' ? `/${language}` : `/${language}${path}`
}

/**
 * The hreflang links of a translated page: one per language and `x-default` for visitors
 * whose language the site doesn't have.
 */
export function hreflangAlternates(path: string): { hreflang: string; path: string }[] {
  if (!isTranslatedPage(path)) {
    return []
  }
  return [
    ...siteLanguages.map((language) => ({
      hreflang: language,
      path: localizePath(path, language),
    })),
    { hreflang: 'x-default', path: localizePath(path, sourceLanguage) },
  ]
}

/** Whether search engines may index pages in a language. The rest get `noindex`. */
export const isIndexed = (language: SiteLanguage) => liveLanguages.includes(language)

/** The locale `Intl` formats dates and numbers with on a page in each language. */
export const intlLocales: Record<SiteLanguage, string> = {
  en: 'en-US',
  nl: 'nl-NL',
  es: 'es-ES',
}
