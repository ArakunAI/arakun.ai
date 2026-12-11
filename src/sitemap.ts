import { site } from './site.ts'
import { isTranslatedPage, liveLanguages, localizePath, sourceLanguage } from './site-language.ts'

export interface SitemapEntry {
  path: string
  updated: string | undefined
}

/**
 * A translated page's URL in each live language, plus x-default, as Google reads hreflang
 * from a sitemap. Languages that aren't live carry `noindex`, so they are left out.
 */
function alternateLinks(englishPath: string) {
  if (!isTranslatedPage(englishPath)) {
    return ''
  }
  return [
    ...liveLanguages.map((language) => [language, localizePath(englishPath, language)]),
    ['x-default', englishPath],
  ]
    .map(
      ([hreflang, path]) =>
        `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${site.url}${path}"/>`
    )
    .join('')
}

/** The sitemap: every entry, and each translated page once more per live language. */
export function sitemapXml(entries: SitemapEntry[]) {
  const urls = entries
    .flatMap((entry) => {
      const languages = isTranslatedPage(entry.path) ? liveLanguages : [sourceLanguage]
      const links = alternateLinks(entry.path)
      return languages.map(
        (language) =>
          `  <url><loc>${site.url}${localizePath(entry.path, language)}</loc>${entry.updated ? `<lastmod>${entry.updated}</lastmod>` : ''}${links}</url>`
      )
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`
}
