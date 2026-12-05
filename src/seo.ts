import type { Author, PostMeta } from '#/blog'
import { authorPath, postAuthors, postCategories, postPath } from '#/blog'
import { currentLanguage } from '#/i18n'
import { ogImagePath } from '#/og-path'
import type { PageText } from '#/page-text'
import { siteDescription } from '#/page-text'
import { m } from '#/paraglide/messages'
import { agents, site } from '#/site'
import { hreflangAlternates, isIndexed, localizePath } from '#/site-language'

/** The one URL a page is known by: https, no www, no trailing slash except on the home page. */
export const pageUrl = (path: string) => `${site.url}${path}`

/**
 * The og: and twitter: tags that differ per page; the root route sets the rest.
 * The card itself comes from src/og-cards.ts: give a page a card there before
 * pointing its meta at it.
 */
export function pageMeta({
  path,
  title,
  description,
}: {
  path: string
  title: string
  description: string
}) {
  const language = currentLanguage()
  const image = `${site.url}${ogImagePath(path, language)}`
  return [
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: pageUrl(localizePath(path, language)) },
    { property: 'og:image', content: image },
    { property: 'og:image:alt', content: `${title}: ${description}` },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: image },
  ]
}

type JsonLd = Record<string, unknown>

/** The app itself, for search results that show software, in the page's language. */
const app = (): JsonLd => ({
  '@type': 'SoftwareApplication',
  name: site.name,
  description: siteDescription(),
  url: site.url,
  image: `${site.url}/brand/icon-512.png`,
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Linux, Windows, macOS',
  license: site.licenseUrl,
  downloadUrl: pageUrl(localizePath('/download', currentLanguage())),
  featureList: [
    m.ld_feature_agents({ agents: agents.map((agent) => agent.name).join(', ') }),
    m.ld_feature_native(),
    m.ld_feature_tools(),
    m.ld_feature_notices(),
    m.ld_feature_memory(),
  ],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
    url: pageUrl(localizePath('/download', currentLanguage())),
  },
})

export const softwareApplication = (): JsonLd => ({ '@context': 'https://schema.org', ...app() })

/** The site, so search engines show its name rather than its domain. */
export const website: JsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: site.name,
  url: site.url,
}

/**
 * Who makes Arakun, so answer engines can tie the app, the site and the GitHub
 * organization to one name.
 */
export const organization: JsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: site.name,
  url: site.url,
  logo: `${site.url}/brand/icon-512.png`,
  sameAs: [site.githubOrgUrl],
}

/** A blog author, as schema.org Person or Organization, linked to their page and profiles. */
function authorEntity(author: Author): JsonLd {
  return {
    '@type': author.type,
    name: author.name,
    url: pageUrl(localizePath(authorPath(author.id), currentLanguage())),
    description: author.bio,
    ...(author.type === 'Person' ? { jobTitle: author.role } : {}),
    ...(author.avatar ? { image: `${site.url}${author.avatar}` } : {}),
    sameAs: author.links.map((link) => link.url),
  }
}

/** Structured data for an author's page (ProfilePage). */
export function blogAuthor(author: Author): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: pageUrl(localizePath(authorPath(author.id), currentLanguage())),
    mainEntity: authorEntity(author),
  }
}

/** Structured data for a blog article (BlogPosting). */
export function blogPosting(post: PostMeta): JsonLd {
  const path = postPath(post.slug)
  const language = currentLanguage()
  const url = pageUrl(localizePath(path, language))
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    inLanguage: post.language,
    headline: post.title,
    description: post.description,
    datePublished: post.published,
    dateModified: post.updated,
    url,
    mainEntityOfPage: url,
    image: `${site.url}${ogImagePath(path, language)}`,
    author: postAuthors(post).map(authorEntity),
    articleSection: postCategories(post).map((category) => category.label),
    timeRequired: `PT${post.readingMinutes}M`,
    publisher: {
      '@type': 'Organization',
      name: site.name,
      url: site.url,
      sameAs: [site.githubOrgUrl],
      logo: {
        '@type': 'ImageObject',
        url: `${site.url}/brand/icon-512.png`,
        contentUrl: `${site.url}/brand/icon-512.png`,
        width: 512,
        height: 512,
      },
    },
  }
}

/** Home, then each step to the page. The last step is the page itself. */
function breadcrumbs(trail: { name: string; path: string }[]): JsonLd {
  const language = currentLanguage()
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: site.name, path: '/' }, ...trail].map((step, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: step.name,
      item: pageUrl(localizePath(step.path, language)),
    })),
  }
}

/**
 * Everything a page puts in its head: the tab title, the description search engines
 * show, the preview card, the canonical URL and structured data. Every route with a
 * page calls it, so no page goes out without a canonical or with the home description.
 *
 * `path` is the English path. A translated page also gets the canonical of its own
 * language, hreflang links to the others, and `noindex` until its language is live.
 */
export function pageHead({
  path,
  tabTitle,
  title,
  description,
  ogType,
  trail = [],
  jsonLd = [],
}: {
  path: string
  /** The <title>: what a search result and the browser tab show. */
  tabTitle: string
  /** The page's own title, for the preview card. */
  title: string
  description: string
  ogType?: 'website' | 'article' | 'profile'
  /** The breadcrumb steps between the home page and this page, this page last. */
  trail?: { name: string; path: string }[]
  jsonLd?: JsonLd[]
}) {
  const data = trail.length > 0 ? [...jsonLd, breadcrumbs(trail)] : jsonLd
  const language = currentLanguage()
  return {
    meta: [
      { title: tabTitle },
      { name: 'description', content: description },
      // Every page has a 1200 px preview card, so Google Discover may show it large.
      { name: 'robots', content: isIndexed(language) ? 'max-image-preview:large' : 'noindex' },
      ...(ogType ? [{ property: 'og:type', content: ogType }] : []),
      ...pageMeta({ path, title, description }),
    ],
    links: [
      { rel: 'canonical', href: pageUrl(localizePath(path, language)) },
      ...hreflangAlternates(path).map((alternate) => ({
        rel: 'alternate',
        hrefLang: alternate.hreflang,
        href: pageUrl(alternate.path),
      })),
    ],
    // \u003c keeps a "</script>" in a title from closing the tag early.
    scripts: data.map((item) => ({
      type: 'application/ld+json',
      children: JSON.stringify(item).replaceAll('<', '\\u003c'),
    })),
  }
}

/** What search results say about a page: its own description, or else its lead. */
export const pageDescription = (page: PageText) =>
  'description' in page ? page.description : page.lead

/** The head of an inner page from src/site.ts: Home, then the page, in its breadcrumbs. */
export function innerPageHead(page: PageText, jsonLd: JsonLd[] = []) {
  return pageHead({
    path: page.path,
    tabTitle: page.tab,
    title: page.title,
    description: pageDescription(page),
    trail: [{ name: page.label, path: page.path }],
    jsonLd,
  })
}
