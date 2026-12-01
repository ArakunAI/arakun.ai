import type { PostMeta } from '#/blog'
import {
  activeAuthors,
  activeCategories,
  authorPath,
  categoryPath,
  postPath,
  posts,
  postsByAuthor,
  postsInCategory,
} from '#/blog'
import { authors } from '#/blog-data'
import { routeLabel, topics } from '#/contact'
import { docsGroups, docsPages, groupOf } from '#/docs'
import { docPath } from '#/docs-data'
import { installCommands, pages, site } from '#/site'

// The plugin loads this file through Vite, so it gets the path rule from here rather than importing src itself.
export { hasOgThumb, ogImagePath, ogThumbPath, ogThumbWidth } from '#/seo'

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
  /** Cover art from vite/og-art.ts, drawn instead of the large raccoon. */
  art?: string
  /** The install line, under the line. The home card only. */
  install?: string
  label: string[]
  line: string
  path: string
  scene?: Scene
  title: string
}

const section = (...parts: string[]) => [new URL(site.url).host, ...parts]

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const postRows = (list: PostMeta[], count = 4): SceneRow[] =>
  list.slice(0, count).map((post, i) => ({
    text: post.cardTitle ?? post.title,
    note: day.format(new Date(post.published)),
    on: i === 0,
  }))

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

const scenes: Partial<Record<keyof typeof pages, Scene>> = {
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
  changelog: {
    kind: 'releases',
    areas: ['Agents', 'Sessions & tabs', 'GitHub', 'Fixes'],
  },
  blog: { kind: 'list', label: 'Latest posts', rows: postRows(posts) },
  about: {
    kind: 'team',
    people: (['karlo-aldrete', 'rik-visser'] as const).map((id) => ({
      avatar: authors[id].avatar,
      name: authors[id].name,
      role: authors[id].role,
    })),
  },
  contact: {
    kind: 'list',
    label: 'Where your message goes',
    rows: topics.map((topic, i) => ({ text: topic.label, note: routeLabel(topic), on: i === 0 })),
  },
  pro: {
    kind: 'list',
    label: 'Pro · Waitlist',
    rows: [
      { text: 'Cloud machines', note: 'soon', on: true },
      { text: 'Teams, end to end encrypted', note: 'soon' },
      { text: 'Linear delegation', note: 'soon' },
      { text: 'Higher limits', note: 'soon' },
    ],
  },
}

// The privacy page is about what the app sends, which the telemetry post's cover already draws.
const arts: Partial<Record<keyof typeof pages, string>> = { privacy: 'telemetry' }

export const ogCards: OgCard[] = [
  {
    path: '/',
    label: section(),
    title: site.name,
    line: site.line,
    install: installCommands.sh,
  },
  ...Object.entries(pages).map(([key, page]) => ({
    path: page.path,
    label: section(page.label),
    title: page.title,
    line: page.lead,
    scene: scenes[key as keyof typeof pages],
    art: arts[key as keyof typeof pages],
  })),
  ...posts.map((post) => ({
    path: postPath(post.slug),
    label: section(pages.blog.label, post.published),
    title: post.cardTitle ?? post.title,
    line: post.description,
    art: post.cover,
  })),
  ...activeCategories.map((category) => ({
    path: categoryPath(category.id),
    label: section(pages.blog.label),
    title: category.label,
    line: category.description,
    scene: {
      kind: 'list',
      label: `In ${category.label}`,
      rows: postRows(postsInCategory(category.id)),
    } satisfies Scene,
  })),
  ...activeAuthors.map((author) => ({
    path: authorPath(author.id),
    label: section(pages.blog.label, author.role),
    title: author.name,
    line: author.bio,
    scene: {
      kind: 'list',
      label: `By ${author.name}`,
      rows: postRows(postsByAuthor(author.id)),
      peek: author.avatar,
    } satisfies Scene,
  })),
  ...Object.entries(docsPages).map(([slug, page]) => {
    const group = groupOf(slug)
    return {
      path: docPath(slug),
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
