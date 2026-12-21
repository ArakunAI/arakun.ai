import type { PostMeta } from '#/blog'
import {
  activeAuthors,
  activeCategories,
  authorPath,
  categoryPath,
  localAuthor,
  localCategory,
  localPosts,
  postPath,
  postsByAuthor,
  postsInCategory,
} from '#/blog'
import { authors } from '#/blog-data'
import { topics } from '#/contact'
import { localRouteLabel, topicLabel } from '#/contact-text'
import { docsGroups, docsPages, groupOf } from '#/docs'
import { docPath } from '#/docs-data'
import { localPages } from '#/page-text'
import { m } from '#/paraglide/messages'
import { getLocale, overwriteGetLocale } from '#/paraglide/runtime'
import type { pages } from '#/site'
import { installCommands, site } from '#/site'
import type { SiteLanguage } from '#/site-language'
import { intlLocales, isTranslatedPage, siteLanguages, sourceLanguage } from '#/site-language'

// The plugin loads this file through Vite, so it gets the path rule from here rather than importing src itself.
export { ogImagePath } from '#/og-path'

/** A row in a scene's list; `on` lights the one the card is about. */
export interface SceneRow {
  note?: string
  on?: boolean
  text: string
}

/**
 * What a page's card draws on its stage, as data from the site. vite/og-scenes.ts
 * draws each kind. An image is a site path under public/ (`/blog/…`) or a path in
 * the repo (`assets/og/…`), PNG or JPEG. No version numbers: the
 * card is built at deploy and outlives the next release.
 */
export type Scene =
  | { kind: 'capture'; image: string; label: string }
  | { kind: 'download'; command: string; platforms: SceneRow[] }
  | { kind: 'list'; label: string; rows: SceneRow[]; peek?: string }
  | { kind: 'docs'; group: string; rows: SceneRow[] }
  | { kind: 'releases'; areas: string[] }
  | { kind: 'team'; people: { avatar: string; name: string; role: string }[] }

/**
 * One link preview card per page. The og plugin (vite/og.ts) renders each to
 * ogImagePath(path) at build time, and on request in dev. Routes point their
 * og:image at it with pageMeta (src/seo.ts). Only the plugin imports this file.
 */
export interface OgCard {
  /** A post cover from src/covers.ts, drawn instead of the large raccoon. */
  art?: string
  /** The install line, under the line. The home card only. */
  install?: string
  label: string[]
  /** The card of the page in this language; ogImagePath(path, language) is its file. */
  language: SiteLanguage
  line: string
  path: string
  scene?: Scene
  title: string
}

const section = (...parts: string[]) => [new URL(site.url).host, ...parts]

const postRows = (list: PostMeta[], count = 4): SceneRow[] => {
  const day = new Intl.DateTimeFormat(intlLocales[getLocale()], {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return list.slice(0, count).map((post, i) => ({
    text: post.cardTitle ?? post.title,
    note: day.format(new Date(post.published)),
    on: i === 0,
  }))
}

const versionPrefix = /^arakun-v[^-]+-/u
/** A file name without the version: arakun-v0.34.0-linux-x86_64.tar.gz is linux-x86_64.tar.gz. */
const buildName = (url: string) => (url.split('/').at(-1) ?? '').replace(versionPrefix, '')

/** Up to `count` pages of a docs group, a window around `slug` when the group is longer. */
function docsRows(pagesInGroup: string[], slug: string, count = 7): SceneRow[] {
  const at = Math.max(0, pagesInGroup.indexOf(slug))
  const start = Math.min(Math.max(0, at - 2), Math.max(0, pagesInGroup.length - count))
  return pagesInGroup.slice(start, start + count).map((page) => ({
    text: docsPages[page]?.title ?? page,
    on: page === slug,
  }))
}

/** Built per language: the pro scene's rows are translated. */
const scenes = (): Partial<Record<keyof typeof pages, Scene>> => ({
  // public/img/app-dark-720.webp as PNG, which the renderer can read.
  features: { kind: 'capture', image: 'assets/og/app-dark.png', label: 'Arakun' },
  download: {
    kind: 'download',
    command: installCommands.sh,
    platforms: Object.entries(site.downloads).map(([name, url]) => ({
      text: name,
      note: buildName(url),
    })),
  },
  claudeDesktopApp: { kind: 'capture', image: 'assets/og/app-dark.png', label: 'Arakun' },
  claudeGui: { kind: 'capture', image: 'assets/og/app-dark.png', label: 'Arakun' },
  claudeLinux: { kind: 'capture', image: 'assets/og/app-dark.png', label: 'Arakun' },
  claudeWorktrees: { kind: 'capture', image: 'assets/og/app-dark.png', label: 'Arakun' },
  changelog: {
    kind: 'releases',
    areas: ['Agents', 'Sessions & tabs', 'GitHub', 'Fixes'],
  },
  blog: { kind: 'list', label: m.blog_card_latest(), rows: postRows(localPosts()) },
  about: {
    kind: 'team',
    people: (['karlo-aldrete', 'rik-visser'] as const)
      .map((id) => localAuthor(authors[id]))
      .map((author) => ({ avatar: author.avatar ?? '', name: author.name, role: author.role })),
  },
  help: {
    kind: 'list',
    label: m.help_card_label(),
    rows: docsGroups.slice(0, 4).map((group, i) => ({
      text: group.group,
      note: String(group.pages.length),
      on: i === 0,
    })),
  },
  contact: {
    kind: 'list',
    label: m.contact_card_label(),
    rows: topics.map((topic, i) => ({
      text: topicLabel(topic.id),
      note: localRouteLabel(topic),
      on: i === 0,
    })),
  },
  pro: {
    kind: 'list',
    label: m.pro_card_label(),
    rows: [
      { text: m.pro_cloud_name(), note: m.pro_soon(), on: true },
      { text: m.pro_card_teams(), note: m.pro_soon() },
      { text: m.pro_linear_name(), note: m.pro_soon() },
      { text: m.pro_limits_name(), note: m.pro_soon() },
    ],
  },
})

// The privacy page is about what the app sends, which the telemetry post's cover already draws.
const arts: Partial<Record<keyof typeof pages, string>> = { privacy: 'telemetry' }

/** The cards of the posts, the categories and the authors, in the language getLocale gives. */
function blogCards(language: SiteLanguage): OgCard[] {
  const blog = localPages().blog.label
  return [
    ...localPosts().map((post) => ({
      path: postPath(post.slug),
      language,
      label: section(blog, post.published),
      title: post.cardTitle ?? post.title,
      line: post.description,
      art: post.cover,
    })),
    ...activeCategories.map(localCategory).map((category) => ({
      path: categoryPath(category.id),
      language,
      label: section(blog),
      title: category.label,
      line: category.description,
      scene: {
        kind: 'list',
        label: m.blog_card_in({ category: category.label }),
        rows: postRows(postsInCategory(category.id)),
      } satisfies Scene,
    })),
    ...activeAuthors.map(localAuthor).map((author) => ({
      path: authorPath(author.id),
      language,
      label: section(blog, author.role),
      title: author.name,
      line: author.bio,
      scene: {
        kind: 'list',
        label: m.blog_card_by({ name: author.name }),
        rows: postRows(postsByAuthor(author.id)),
        peek: author.avatar,
      } satisfies Scene,
    })),
  ]
}

/**
 * The cards of the home page, the inner pages and the blog in one language. Message functions ask
 * Paraglide's getLocale for the language; outside a request nothing else sets it, so the
 * cards set it while they are built. Building is synchronous, so nothing else runs between.
 */
function pageCards(language: SiteLanguage): OgCard[] {
  overwriteGetLocale(() => language)
  try {
    const scene = scenes()
    return [
      {
        path: '/',
        language,
        label: section(),
        title: site.name,
        line: m.site_line(),
        install: installCommands.sh,
      },
      ...Object.entries(localPages()).map(([key, page]) => ({
        path: page.path,
        language,
        label: section(page.label),
        title: page.title,
        line: page.lead,
        scene: scene[key as keyof typeof pages],
        art: arts[key as keyof typeof pages],
      })),
      ...blogCards(language),
    ].filter((card) => language === sourceLanguage || isTranslatedPage(card.path))
  } finally {
    overwriteGetLocale(() => sourceLanguage)
  }
}

export const ogCards: OgCard[] = [
  ...siteLanguages.flatMap(pageCards),
  ...Object.entries(docsPages).map(([slug, page]) => {
    const group = groupOf(slug)
    return {
      path: docPath(slug),
      language: sourceLanguage,
      label: section('Docs', ...(slug === 'index' ? [] : [group?.group ?? ''])),
      title: page.title,
      line: page.description,
      // The docs home shows the groups; a page shows its group with itself lit.
      scene: (slug === 'index'
        ? {
            kind: 'docs',
            group: 'Docs',
            rows: docsGroups.slice(0, 7).map((g, i) => ({
              text: g.group,
              note: String(g.pages.length),
              on: i === 0,
            })),
          }
        : {
            kind: 'docs',
            group: group?.group ?? 'Docs',
            rows: docsRows(group?.pages ?? [slug], slug),
          }) satisfies Scene,
    }
  }),
]
