import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import mdx from '@mdx-js/rollup'
import type { Heading, Nodes, Root, RootContent } from 'mdast'
import { gfmToMarkdown } from 'mdast-util-gfm'
import { toMarkdown } from 'mdast-util-to-markdown'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import remarkMdx from 'remark-mdx'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import type { Plugin } from 'vite'
import { parse as parseYaml } from 'yaml'
import { authors, categories, figureNames, postTabTitle, slugify } from '../src/blog-data.ts'
import { coverNames, coverOf } from '../src/covers.ts'
import { site } from '../src/site.ts'
import { siteLanguages, sourceLanguage } from '../src/site-language.ts'

/**
 * The blog's build step. Posts are MDX files in content/blog/<slug>.mdx:
 *
 * - @mdx-js/rollup compiles each one into a React component (the article body).
 * - virtual:blog/posts is the list of posts: frontmatter, reading time and the
 *   table of contents. It holds no body text, so the overview stays small.
 *   `translations` holds the same for each post's translations.
 * - virtual:blog/markdown is each post as plain Markdown, served to agents. English only.
 *
 * A translation is content/blog/<language>/<slug>.mdx, with the English post's slug. Its
 * frontmatter holds only the text (TRANSLATED_KEYS); dates, authors, categories and the
 * cover come from the English post, so they can't drift apart.
 *
 * Both virtual modules are built here, in Node, so the Worker never parses MDX.
 */

export const CONTENT_DIR = 'content/blog'
const POSTS_ID = 'virtual:blog/posts'
const MARKDOWN_ID = 'virtual:blog/markdown'
const BODIES_ID = 'virtual:blog/bodies'
const VIRTUAL_IDS = [POSTS_ID, MARKDOWN_ID, BODIES_ID]
// Only posts and their translations: the docs (vite/docs.ts) compile with their own plugins.
const POST_FILE = /\/content\/blog\/(?:[a-z]{2}\/)?[^/]+\.mdx$/u
const translationLanguages = siteLanguages.filter((language) => language !== sourceLanguage)
const TRANSLATED_KEYS = new Set(['title', 'description', 'seoTitle', 'cardTitle'])
const resolved = (id: string) => `\0${id}`

const WORDS_PER_MINUTE = 220
const MAX_TAB_TITLE = 60
const DATE = /^\d{4}-\d{2}-\d{2}$/u
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u
const WORD = /\S+/gu
// `{/* a comment */}`: the only expression a post may hold, since agents get no output for it.
// A JSON string, the only literal whose text is obvious.
const STRING_LITERAL = /^\s*"(?:[^"\\]|\\.)*"\s*$/u
const COMMENT = /^\s*\/\*[\s\S]*\*\/\s*$/u

interface Frontmatter {
  authors: string[]
  cardTitle?: string
  categories: string[]
  cover?: string
  description: string
  draft?: boolean
  featured?: boolean
  published: string
  seoTitle?: string
  title: string
  updated?: string
}

/** Gives every h2 and h3 an id, numbered when two headings share a text, so the contents can link to them. */
export function remarkHeadingIds() {
  return (tree: Root) => {
    const seen = new Map<string, number>()
    visit(tree, (node) => {
      if (node.type !== 'heading' || node.depth < 2 || node.depth > 3) {
        return
      }
      const base = slugify(textOf(node)) || 'section'
      const count = seen.get(base) ?? 0
      seen.set(base, count + 1)
      const id = count ? `${base}-${count + 1}` : base
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } }
    })
  }
}

export const remarkPlugins = [remarkFrontmatter, remarkGfm, remarkHeadingIds]

export function visit(node: Nodes, fn: (node: Nodes) => void) {
  fn(node)
  if ('children' in node) {
    for (const child of node.children) {
      visit(child, fn)
    }
  }
}

export function textOf(node: Nodes): string {
  if ('value' in node && (node.type === 'text' || node.type === 'inlineCode')) {
    return node.value
  }
  return 'children' in node ? node.children.map((child) => textOf(child as Nodes)).join('') : ''
}

export const parser = unified()
  .use(remarkParse)
  .use(remarkMdx)
  .use(remarkFrontmatter)
  .use(remarkGfm)

// ---- Components as Markdown ----

export type Attrs = Record<string, unknown>
/** How each component reads as plain Markdown, from its props and its children's Markdown. */
export type MarkdownRenderers = Record<string, (attrs: Attrs, children: string) => string>
type JsxNode = Extract<Nodes, { type: 'mdxJsxFlowElement' | 'mdxJsxTextElement' }>

export function attributes(node: JsxNode, file: string): Attrs {
  const out: Attrs = {}
  for (const attr of node.attributes) {
    if (attr.type !== 'mdxJsxAttribute') {
      throw new Error(`${file}: spread attributes are not supported on <${node.name}>`)
    }
    if (attr.value === null || attr.value === undefined) {
      out[attr.name] = true
    } else if (typeof attr.value === 'string') {
      out[attr.name] = attr.value
    } else {
      // Attribute values are literals the post's author wrote, run here at build time.
      out[attr.name] = new Function(`return (${attr.value.value})`)()
    }
  }
  return out
}

interface FlowStep {
  label: string
  note?: string
}

interface LayerRow {
  items: string[]
  label: string
}

interface MockStep {
  add?: number
  del?: number
  note?: string
  verb: string
  what: string
}

interface MockSession {
  agent: string
  state: 'work' | 'need' | 'done'
  title: string
}

const sessionState = { work: 'working', need: 'needs you', done: 'done' }

interface TermLine {
  cmd?: string
  out?: string
}

interface ChartRow {
  label: string
  note?: string
  valueLabel: string
}

export const md = (nodes: RootContent[]) =>
  toMarkdown(
    { type: 'root', children: nodes },
    { bullet: '-', extensions: [gfmToMarkdown()] }
  ).trim()
export const raw = (value: string): RootContent => ({ type: 'html', value })

/** Each component the blog offers (src/components/blog-mdx.tsx), written as plain Markdown for agents. */
const asMarkdown: MarkdownRenderers = {
  AppMock: (a) =>
    [
      `**${a.title}** (${a.agent} in ${a.worktree})`,
      '',
      `> ${a.ask}`,
      '',
      ...(a.steps as MockStep[]).map(
        (step) =>
          `- ${step.verb} \`${step.what}\`${step.add ? ` +${step.add}` : ''}${step.del ? ` −${step.del}` : ''}${step.note ? ` (${step.note})` : ''}`
      ),
      ...(a.notify ? ['', `${a.agent} finished: ${a.notify}`] : []),
      ...((a.sessions as MockSession[] | undefined)?.length
        ? [
            '',
            'Other sessions:',
            ...(a.sessions as MockSession[]).map(
              (s) => `- ${s.title} (${s.agent}, ${sessionState[s.state]})`
            ),
          ]
        : []),
      ...(a.caption ? ['', `*${a.caption}*`] : []),
    ].join('\n'),
  BarChart: (a, _children) =>
    [
      `**${a.title}**${a.subtitle ? ` (${a.subtitle})` : ''}`,
      '',
      ...(a.rows as ChartRow[]).map(
        (row) => `- ${row.label}: ${row.valueLabel}${row.note ? ` (${row.note})` : ''}`
      ),
    ].join('\n'),
  BeforeAfter: (a) =>
    [
      `![${a.alt} (${a.beforeLabel ?? 'Before'})](${a.before})`,
      `![${a.alt} (${a.afterLabel ?? 'After'})](${a.after})`,
      ...(a.caption ? ['', `*${a.caption}*`] : []),
    ].join('\n'),
  Callout: (a, children) =>
    `> **${a.title ?? (a.tone === 'warning' ? 'Warning' : 'Note')}:** ${children.replaceAll('\n', '\n> ')}`,
  DataTable: (_a, children) => children,
  Figure: (a) => `![${a.alt}](${a.src})${a.caption ? `\n\n*${a.caption}*` : ''}`,
  Flow: (a) =>
    [
      `**${a.title}**${a.caption ? ` (${a.caption})` : ''}`,
      '',
      ...(a.steps as FlowStep[]).map(
        (step, index) => `${index + 1}. ${step.label}${step.note ? `: ${step.note}` : ''}`
      ),
    ].join('\n'),
  Layers: (a) =>
    [
      `**${a.title}**${a.caption ? ` (${a.caption})` : ''}`,
      '',
      ...(a.rows as LayerRow[]).map((row) => `- ${row.label}: ${row.items.join(', ')}`),
    ].join('\n'),
  HlsPlayer: (a) => `[Video: ${a.title}](${a.src})${a.caption ? `\n\n*${a.caption}*` : ''}`,
  Release: (a) => `[${site.name} ${a.version}](${site.releasesUrl}/tag/${a.version})`,
  Stat: (a) => `- **${a.value}** ${a.label}${a.note ? ` (${a.note})` : ''}`,
  StatGrid: (_a, children) => children.replaceAll('\n\n', '\n'),
  XPost: (a, children) =>
    `> ${children.replaceAll('\n', '\n> ')}\n>\n> ${a.author} (@${a.handle}), [${a.date} on X](${a.url})`,
  Tabs: (a, children) => `Tabs: ${(a.labels as string[]).join(', ')}\n\n${children}`,
  Terminal: (a) =>
    [
      // Four backticks, so output that holds a ``` fence stays inside the block.
      '````sh',
      ...(a.lines as TermLine[]).map((line) => (line.cmd ? `$ ${line.cmd}` : (line.out ?? ''))),
      '````',
      ...(a.caption ? ['', `*${a.caption}*`] : []),
    ].join('\n'),
  Video: (a) => `[Video: ${a.label}](${a.src})${a.caption ? `\n\n*${a.caption}*` : ''}`,
}
export const componentNames = Object.keys(asMarkdown)

/** One node as plain Markdown, or null for one agents don't need (imports, frontmatter, comments). */
function flattenNode(
  node: RootContent,
  file: string,
  renderers: MarkdownRenderers
): RootContent | null {
  if (node.type === 'mdxjsEsm' || node.type === 'yaml') {
    return null
  }
  if (node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') {
    if (COMMENT.test(node.value)) {
      return null
    }
    // A quoted string, such as {"`"} to write a backtick in a <kbd>, is just its text.
    if (STRING_LITERAL.test(node.value)) {
      return { type: 'text', value: JSON.parse(node.value.trim()) as string }
    }
    // The agent Markdown could not show what the expression renders, so a page never uses one.
    throw new Error(
      `${file}: {${node.value}} is an expression. Write the text out, or use a component.`
    )
  }
  if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
    const render = node.name ? renderers[node.name] : undefined
    if (!render) {
      throw new Error(
        `${file}: <${node.name}> has no Markdown form. Use one of: ${Object.keys(renderers).join(', ')}`
      )
    }
    const children = md(flatten(node.children as RootContent[], file, renderers))
    return raw(render(attributes(node, file), children))
  }
  if ('children' in node) {
    return {
      ...node,
      children: flatten(node.children as RootContent[], file, renderers),
    } as RootContent
  }
  return node
}

/** Replaces JSX, imports and expressions with plain Markdown, depth first. */
export function flatten(
  nodes: RootContent[],
  file: string,
  renderers: MarkdownRenderers = asMarkdown
): RootContent[] {
  return nodes.map((node) => flattenNode(node, file, renderers)).filter((node) => node !== null)
}

// ---- Reading the posts ----

/** A real day written as YYYY-MM-DD: 2026-02-30 fails, because it does not read back the same. */
function isDate(value: string) {
  return DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)
}

/** A cover names one in src/covers.ts, so a typo fails the build instead of showing the raccoon. */
function checkCover(cover: string | undefined, file: string) {
  if (cover !== undefined && !coverOf(cover)) {
    throw new Error(
      `${file}: unknown cover "${cover}". Use one of: ${coverNames.join(', ')} (src/covers.ts)`
    )
  }
}

/** Search results cut a title after about 60 characters, so a long one needs a shorter seoTitle. */
function checkTabTitle(fm: Partial<Frontmatter>, file: string) {
  const tab = postTabTitle(fm.seoTitle ?? String(fm.title))
  if (tab.length > MAX_TAB_TITLE) {
    throw new Error(
      `${file}: the title "${tab}" is ${tab.length} characters, over ${MAX_TAB_TITLE}. Add a shorter "seoTitle"`
    )
  }
}

function check(fm: Partial<Frontmatter>, file: string): Frontmatter {
  const fail = (message: string): never => {
    throw new Error(`${file}: ${message}`)
  }
  for (const key of ['title', 'description', 'published'] as const) {
    if (typeof fm[key] !== 'string' || !fm[key]) {
      fail(`frontmatter needs "${key}"`)
    }
  }
  for (const key of ['published', 'updated'] as const) {
    if (fm[key] !== undefined && !isDate(String(fm[key]))) {
      fail(`"${key}" must be a date written as YYYY-MM-DD`)
    }
  }
  if (!Array.isArray(fm.authors) || fm.authors.length === 0) {
    fail('frontmatter needs "authors", a list of ids from src/blog-data.ts')
  }
  for (const id of fm.authors ?? []) {
    if (!Object.hasOwn(authors, id)) {
      fail(`unknown author "${id}". Add it to authors in src/blog-data.ts`)
    }
  }
  if (!Array.isArray(fm.categories) || fm.categories.length === 0) {
    fail('frontmatter needs "categories", a list of ids from src/blog-data.ts')
  }
  for (const id of fm.categories ?? []) {
    if (!Object.hasOwn(categories, id)) {
      fail(`unknown category "${id}". Add it to categories in src/blog-data.ts`)
    }
  }
  checkCover(fm.cover, file)
  checkTabTitle(fm, file)
  return fm as Frontmatter
}

/** What the build works out from a post's text: its contents, reading time and Markdown. */
function readBody(tree: Root, file: string) {
  const toc = tree.children
    .filter((node): node is Heading => node.type === 'heading' && node.depth === 2)
    .map((node) => ({ id: String(node.data?.hProperties?.id), text: textOf(node) }))

  let figures = false
  visit(tree, (node) => {
    if (
      (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') &&
      (figureNames as readonly (string | null)[]).includes(node.name)
    ) {
      figures = true
    }
  })

  const body = md(flatten(tree.children, file))
  const words = body.match(WORD)?.length ?? 0
  return {
    body,
    figures,
    readingMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    toc,
  }
}

async function parseFile(root: string, file: string) {
  const tree = parser.parse(await readFile(join(root, file), 'utf8'))
  remarkHeadingIds()(tree)
  const yaml = tree.children.find((node) => node.type === 'yaml')
  // The core schema keeps dates as text, the way the site compares and prints them.
  const fm: Partial<Frontmatter> = (yaml ? parseYaml(yaml.value, { schema: 'core' }) : {}) ?? {}
  return { tree, fm }
}

async function readPost(root: string, name: string) {
  const slug = name.slice(0, -'.mdx'.length)
  const file = `${CONTENT_DIR}/${name}`
  if (!SLUG.test(slug)) {
    throw new Error(`${file}: the file name is the URL, so use lower case words joined by "-"`)
  }
  const parsed = await parseFile(root, file)
  const { tree } = parsed
  const fm = check(parsed.fm, file)
  const { body, figures, readingMinutes, toc } = readBody(tree, file)
  return {
    meta: {
      slug,
      title: fm.title,
      cardTitle: fm.cardTitle,
      seoTitle: fm.seoTitle,
      cover: fm.cover,
      description: fm.description,
      published: fm.published,
      updated: fm.updated ?? fm.published,
      authors: fm.authors,
      categories: fm.categories,
      featured: fm.featured === true,
      figures,
      draft: fm.draft === true,
      readingMinutes,
      toc,
    },
    body,
  }
}

/** A translation's text, checked against the English post it translates. */
async function readTranslation(root: string, language: string, name: string, slugs: Set<string>) {
  const slug = name.slice(0, -'.mdx'.length)
  const file = `${CONTENT_DIR}/${language}/${name}`
  if (!slugs.has(slug)) {
    throw new Error(`${file}: there is no ${CONTENT_DIR}/${name} for it to translate`)
  }
  const { tree, fm } = await parseFile(root, file)
  for (const key of Object.keys(fm)) {
    if (!TRANSLATED_KEYS.has(key)) {
      throw new Error(
        `${file}: "${key}" comes from the English post. A translation sets only ${[...TRANSLATED_KEYS].join(', ')}`
      )
    }
  }
  for (const key of ['title', 'description'] as const) {
    if (typeof fm[key] !== 'string' || !fm[key]) {
      throw new Error(`${file}: frontmatter needs "${key}"`)
    }
  }
  checkTabTitle(fm, file)
  const { figures, readingMinutes, toc } = readBody(tree, file)
  return {
    slug,
    title: fm.title as string,
    description: fm.description as string,
    seoTitle: fm.seoTitle,
    cardTitle: fm.cardTitle,
    figures,
    readingMinutes,
    toc,
  }
}

const mdxFiles = async (dir: string) => {
  try {
    return (await readdir(dir)).filter((name) => name.endsWith('.mdx'))
  } catch {
    // A language with no translated post has no folder.
    return []
  }
}

async function readPosts(root: string, includeDrafts: boolean) {
  const names = await mdxFiles(join(root, CONTENT_DIR))
  const posts = (await Promise.all(names.map((name) => readPost(root, name))))
    .filter((post) => includeDrafts || !post.meta.draft)
    .sort((a, b) => b.meta.published.localeCompare(a.meta.published))
  const all = new Set(names.map((name) => name.slice(0, -'.mdx'.length)))
  const published = new Set(posts.map((post) => post.meta.slug))
  const translations = Object.fromEntries(
    await Promise.all(
      translationLanguages.map(async (language) => {
        const files = await mdxFiles(join(root, CONTENT_DIR, language))
        const read = await Promise.all(
          files.map((name) => readTranslation(root, language, name, all))
        )
        // A draft's translation stays out of a build with it.
        const kept = read.filter((translation) => published.has(translation.slug))
        return [language, Object.fromEntries(kept.map((t) => [t.slug, t]))] as const
      })
    )
  )
  return { posts, translations }
}

/**
 * The virtual modules. The og card renderer uses this part alone, without MDX, and
 * passes `drafts` itself, since its own Vite runner always looks like a dev server.
 */
export function blogContent({ drafts }: { drafts?: boolean } = {}): Plugin {
  let root = process.cwd()
  let includeDrafts = drafts ?? true
  return {
    name: 'arakun:blog-content',
    configResolved(config) {
      ;({ root } = config)
      // Drafts show while writing, never in a build that could ship.
      includeDrafts = drafts ?? config.command === 'serve'
    },
    resolveId(id) {
      return VIRTUAL_IDS.includes(id) ? resolved(id) : undefined
    },
    async load(id) {
      if (!VIRTUAL_IDS.some((name) => id === resolved(name))) {
        return
      }
      const { posts, translations } = await readPosts(root, includeDrafts)
      for (const name of await mdxFiles(join(root, CONTENT_DIR))) {
        this.addWatchFile(join(root, CONTENT_DIR, name))
      }
      for (const language of translationLanguages) {
        for (const name of await mdxFiles(join(root, CONTENT_DIR, language))) {
          this.addWatchFile(join(root, CONTENT_DIR, language, name))
        }
      }
      if (id === resolved(BODIES_ID)) {
        // One chunk per post and translation, and none for a draft in a build, so its text
        // never ships. A translation's key is <language>/<slug>.
        const body = (key: string) =>
          `${JSON.stringify(key)}: () => import(${JSON.stringify(`/${CONTENT_DIR}/${key}.mdx`)})`
        const entries = [
          ...posts.map(({ meta }) => body(meta.slug)),
          ...Object.entries(translations).flatMap(([language, bySlug]) =>
            Object.keys(bySlug).map((slug) => body(`${language}/${slug}`))
          ),
        ]
        return `export const bodies = {${entries.join(',\n')}}`
      }
      if (id === resolved(POSTS_ID)) {
        return `export const posts = ${JSON.stringify(posts.map((post) => post.meta))}
export const translations = ${JSON.stringify(translations)}`
      }
      return `export const markdown = ${JSON.stringify(Object.fromEntries(posts.map((post) => [post.meta.slug, post.body])))}`
    },
    configureServer(server) {
      const dir = join(root, CONTENT_DIR)
      // A post added, changed or removed: rebuild the lists that come from the posts.
      const refresh = (file: string) => {
        if (!(file.startsWith(dir) && file.endsWith('.mdx'))) {
          return
        }
        for (const environment of Object.values(server.environments)) {
          for (const id of VIRTUAL_IDS) {
            const mod = environment.moduleGraph.getModuleById(resolved(id))
            if (mod) {
              environment.moduleGraph.invalidateModule(mod)
            }
          }
        }
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.add(dir)
      server.watcher.on('add', refresh)
      server.watcher.on('change', refresh)
      server.watcher.on('unlink', refresh)
    },
  }
}

/** Everything the site needs for the blog: the MDX compiler and the virtual modules. */
export function blog(): Plugin[] {
  return [
    {
      enforce: 'pre',
      ...mdx({ remarkPlugins, include: POST_FILE }),
    } as Plugin,
    blogContent(),
  ]
}
