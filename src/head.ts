import type { MetaTag } from '#/meta-tags'
import { siteDescription } from '#/page-text'
import { m } from '#/paraglide/messages'
import type { pageHead } from '#/seo'
import { pageMeta } from '#/seo'
import { site } from '#/site'

/** What a page puts in its head: the result of `pageHead` or `innerPageHead` (src/seo.ts). */
export type PageHead = ReturnType<typeof pageHead>

/** The tags every page has. A page's own head (pageHead) replaces the ones it also sets. */
export function siteMeta(): MetaTag[] {
  const title = `${site.name} · ${m.site_title()}`
  return [
    { title },
    { name: 'description', content: siteDescription() },
    { property: 'og:site_name', content: site.name },
    { property: 'og:type', content: 'website' },
    { property: 'og:image:width', content: '1200' },
    { property: 'og:image:height', content: '630' },
    { name: 'twitter:card', content: 'summary_large_image' },
    // The home card. A page that doesn't set its own keeps this one.
    ...pageMeta({ path: '/', title, description: siteDescription() }),
    { name: 'theme-color', content: '#0b0b0b' },
  ]
}
