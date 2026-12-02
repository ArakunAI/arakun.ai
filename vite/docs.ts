import { readdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import mdx from '@mdx-js/rollup'
import rehypeShiki from '@shikijs/rehype'
import * as lucide from 'lucide-static'
import type { Heading, Nodes, Root } from 'mdast'
import { createCssVariablesTheme } from 'shiki'
import type { Plugin } from 'vite'
import { parse as parseYaml } from 'yaml'
import {
  DOCS_DIR,
  DOCS_PATH,
  docsComponents,
  docsElements,
  docsVariables,
} from '../src/docs-data.ts'
import { docsImageSrcSet } from '../src/docs-images.ts'
import { site } from '../src/site.ts'
import type { MarkdownRenderers } from './blog.ts'
import { flatten, md, parser, remarkHeadingIds, remarkPlugins, textOf, visit } from './blog.ts'

/**
 * The docs' build step. Pages are Mintlify-format MDX in docs/, listed in docs/docs.json.
 * Mintlify's agent writes them and Mintlify still previews them, so the files stay as
 * Mintlify wants them, and this step turns them into pages of this site:
 *
 * - `{{variables}}` from docs.json are filled in, and must match src/site.ts.
 * - Links to `/<slug>` and images in `/images/` move under /docs.
 * - Every component, icon, link and page is checked, so a pull request from Mintlify's
 *   agent can't merge with something this site doesn't render.
 * - Code is highlighted here, with colors from the site's CSS variables.
 * - virtual:docs/pages is the navigation, titles and contents of each page, and
 *   virtual:docs/bodies loads each page's body.
 */

const PAGES_ID = 'virtual:docs/pages'
const BODIES_ID = 'virtual:docs/bodies'
const MARKDOWN_ID = 'virtual:docs/markdown'
const VIRTUAL_IDS = [PAGES_ID, BODIES_ID, MARKDOWN_ID]
const resolved = (id: string) => `\0${id}`

const DOC_FILE = /\/docs\/[^/]+\.mdx$/u
const VARIABLE = /\{\{\s*(?<name>\w+)\s*\}\}/gu
const PAGE_LINK = /(?<open>\]\(|href=")\/(?<slug>[a-z0-9-]+)(?<hash>#[\w-]+)?(?=[)"])/gu
const IMAGE = /(?<open>\]\(|src=")\/images\//gu
const SVG_SPACE = /\s*\n\s*/gu
const KEBAB = /-(?<letter>[a-z0-9])/gu
const FIRST = /^./u
const LEADING_SLASH = /^\//u
const SITE_LINK = /(?<open>\]\()\/docs\//gu
const LINE_START = /^/gmu
const BLANK_LINES = /\n\n+/gu
const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

interface DocsJson {
  navigation: { groups: { group: string; icon: string; pages: string[] }[] }
  variables: Record<string, string>
}

export interface DocsPageMeta {
  description: string
  /** A shorter name for the sidebar, Mintlify's `sidebarTitle`. */
  sidebarTitle?: string
  title: string
  toc: { depth: 2 | 3; id: string; text: string }[]
}

/** A lucide icon by its Mintlify name, such as "layout-panel-left", as one line of SVG. */
function icon(name: string, file: string): string {
  const key = name.replace(FIRST, (c) => c.toUpperCase()).replace(KEBAB, (_, c) => c.toUpperCase())
  const svg = (lucide as Record<string, string | undefined>)[key]
  if (typeof svg !== 'string') {
    throw new Error(`${file}: unknown icon "${name}". Use a name from https://lucide.dev/icons`)
  }
  return svg.replace(SVG_SPACE, ' ').trim()
}

async function readDocsJson(root: string): Promise<DocsJson> {
  const config: DocsJson = JSON.parse(await readFile(join(root, DOCS_DIR, 'docs.json'), 'utf8'))
  for (const [name, value] of Object.entries(config.variables)) {
    if (!(name in docsVariables)) {
      throw new Error(
        `docs/docs.json: the variable "${name}" has no match in src/site.ts. Add it to docsVariables in src/docs-data.ts`
      )
    }
    if (value !== docsVariables[name]) {
      throw new Error(
        `docs/docs.json: "${name}" is "${value}", but src/site.ts says "${docsVariables[name]}". Make them the same`
      )
    }
  }
  return config
}

/** The page as this site serves it: variables filled in, links and images under /docs. */
function prepare(
  source: string,
  variables: Record<string, string>,
  slugs: Set<string>,
  file: string
) {
  return source
    .replace(VARIABLE, (_, name: string) => {
      const value = variables[name]
      if (value === undefined) {
        throw new Error(`${file}: {{${name}}} is not a variable in docs/docs.json`)
      }
      return value
    })
    .replace(PAGE_LINK, (_, open: string, slug: string, hash = '') => {
      if (!slugs.has(slug)) {
        throw new Error(`${file}: the link to /${slug} goes to no page in docs/docs.json`)
      }
      return `${open}${DOCS_PATH}/${slug}${hash}`
    })
    .replace(IMAGE, `$<open>${DOCS_PATH}/images/`)
}

const allowed = new Set<string>([...docsComponents, ...docsElements])

type JsxAttributes = Extract<Nodes, { type: 'mdxJsxFlowElement' }>['attributes']

/** Points a screenshot at the site's smaller copies of it. Mintlify reads the source, not this. */
function addSrcSet(attributes: JsxAttributes) {
  const src = attributes.find((attr) => attr.type === 'mdxJsxAttribute' && attr.name === 'src')
  const srcSet = typeof src?.value === 'string' ? docsImageSrcSet(src.value) : undefined
  if (srcSet) {
    attributes.push(
      { type: 'mdxJsxAttribute', name: 'srcSet', value: srcSet },
      // The docs column is about 860px wide at most, beside the sidebar and contents.
      { type: 'mdxJsxAttribute', name: 'sizes', value: '(min-width: 1440px) 860px, 100vw' }
    )
  }
}

/** Gives a page's HTML what the site adds to it: smaller copies of a screenshot, the video player. */
function adaptElement(node: { attributes: JsxAttributes; name: string | null }) {
  if (node.name === 'img') {
    addSrcSet(node.attributes)
  }
  // MDX swaps components only for Markdown, never for HTML written as JSX, so the
  // site's player has to take over a <video> here.
  if (node.name === 'video') {
    node.name = 'Video'
  }
}

/** Fails on a component this site doesn't render, and turns a Card's icon name into its SVG. */
function remarkDocsComponents() {
  return (tree: Root, vfile: { path?: string }) => {
    const file = vfile.path?.slice(vfile.path.indexOf(`${DOCS_DIR}/`)) ?? DOCS_DIR
    visit(tree as Nodes, (node) => {
      if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement') {
        return
      }
      if (!(node.name && allowed.has(node.name))) {
        throw new Error(
          `${file}: <${node.name}> is not a component the docs can use. Use one of: ${docsComponents.join(', ')} (src/docs-data.ts)`
        )
      }
      for (const attr of node.attributes) {
        if (
          attr.type === 'mdxJsxAttribute' &&
          attr.name === 'icon' &&
          typeof attr.value === 'string'
        ) {
          attr.value = icon(attr.value, file)
        }
      }
      adaptElement(node)
    })
  }
}

const quote = (label: string) => (_a: unknown, children: string) =>
  `**${label}:** ${children}`.replace(LINE_START, '> ')
const titled = (a: Record<string, unknown>, children: string) => `**${a.title}**\n\n${children}`
const inline = (_a: unknown, children: string) => children

/** Each component and element the docs use, as plain Markdown for agents (`/docs/<slug>.md`). */
const docsMarkdown: MarkdownRenderers = {
  Accordion: titled,
  AccordionGroup: inline,
  Card: (a, children) =>
    `- [${a.title}](${a.href})${children ? `: ${children.replace(BLANK_LINES, ' ')}` : ''}`,
  Check: quote('Check'),
  CodeGroup: inline,
  Columns: (_a, children) => children.replace(BLANK_LINES, '\n'),
  Danger: quote('Danger'),
  Frame: inline,
  Note: quote('Note'),
  ParamField: (a, children) => {
    const meta = [a.type, a.required ? 'required' : undefined].filter(Boolean).join(', ')
    const name = a.path ?? a.query ?? a.body ?? a.header
    return `- \`${name}\`${meta ? ` (${meta})` : ''}: ${children.replace(BLANK_LINES, ' ')}`
  },
  Step: titled,
  Steps: inline,
  Tab: titled,
  Tabs: inline,
  Tip: quote('Tip'),
  Warning: quote('Warning'),
  a: (a, children) => `[${children}](${a.href})`,
  br: () => '\n',
  div: inline,
  h1: (_a, children) => `# ${children}`,
  // One picture is enough: the dark theme's copy of an image is left out.
  img: (a) =>
    String(a.className ?? '').includes('dark:block') ? '' : `![${a.alt ?? ''}](${a.src})`,
  kbd: (_a, children) => `\`${children}\``,
  p: inline,
  span: inline,
  strong: (_a, children) => `**${children}**`,
  video: (a) => `[Video: ${a.title ?? a.src}](${a.src})`,
}

/** A page as Markdown: its title and description, then its body, with links on arakun.dev. */
function pageMarkdown(
  prepared: string,
  meta: { description: string; title: string },
  file: string
) {
  const tree = parser.parse(prepared)
  const body = md(flatten(tree.children, file, docsMarkdown)).replace(
    SITE_LINK,
    `$<open>${site.url}${DOCS_PATH}/`
  )
  return `# ${meta.title}\n\n> ${meta.description}\n\n${body}\n`
}

async function readPages(root: string) {
  const config = await readDocsJson(root)
  const slugs = new Set(config.navigation.groups.flatMap((group) => group.pages))
  const files = (await readdir(join(root, DOCS_DIR))).filter((name) => name.endsWith('.mdx'))
  for (const name of files) {
    if (!slugs.has(name.slice(0, -'.mdx'.length))) {
      throw new Error(`docs/${name} is in no group in docs/docs.json, so no one can reach it`)
    }
  }
  const markdown: Record<string, string> = {}
  const read = async (slug: string): Promise<[string, DocsPageMeta]> => {
    const file = `${DOCS_DIR}/${slug}.mdx`
    if (!files.includes(`${slug}.mdx`)) {
      throw new Error(`docs/docs.json lists "${slug}", but ${file} does not exist`)
    }
    const source = await readFile(join(root, file), 'utf8')
    const tree = parser.parse(source)
    remarkHeadingIds()(tree)
    const yaml = tree.children.find((node) => node.type === 'yaml')
    const fm = (yaml ? parseYaml(yaml.value) : {}) ?? {}
    for (const key of ['title', 'description']) {
      if (typeof fm[key] !== 'string' || !fm[key]) {
        throw new Error(`${file}: frontmatter needs "${key}"`)
      }
    }
    const toc: DocsPageMeta['toc'] = []
    visit(tree as Nodes, (node) => {
      if (node.type === 'heading' && (node.depth === 2 || node.depth === 3)) {
        const text = textOf(node as Heading).replace(
          VARIABLE,
          (_, name: string) => config.variables[name] ?? ''
        )
        toc.push({ depth: node.depth, id: String(node.data?.hProperties?.id), text })
      }
    })
    markdown[slug] = pageMarkdown(prepare(source, config.variables, slugs, file), fm, file)
    return [
      slug,
      {
        title: fm.title,
        sidebarTitle: typeof fm.sidebarTitle === 'string' ? fm.sidebarTitle : undefined,
        description: fm.description,
        toc,
      },
    ]
  }
  const pages = Object.fromEntries(await Promise.all([...slugs].map(read)))
  const groups = config.navigation.groups.map((group) => ({
    group: group.group,
    icon: icon(group.icon, 'docs/docs.json'),
    pages: group.pages,
  }))
  return { config, groups, markdown, pages, slugs }
}

/** Serves docs/images at /docs/images: from the folder while writing, as files in a build. */
function docsImages(): Plugin {
  let root = process.cwd()
  const dir = () => join(root, DOCS_DIR, 'images')
  return {
    name: 'arakun:docs-images',
    configResolved(config) {
      ;({ root } = config)
    },
    configureServer(server) {
      server.middlewares.use(`${DOCS_PATH}/images`, async (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0] ?? '').replace(
          LEADING_SLASH,
          ''
        )
        const type = IMAGE_TYPES[extname(name)]
        if (!type || name.includes('..') || name.includes('/')) {
          return next()
        }
        try {
          const body = await readFile(join(dir(), name))
          res.setHeader('Content-Type', type)
          res.end(body)
        } catch {
          next()
        }
      })
    },
    async generateBundle() {
      if (this.environment.name !== 'client') {
        return
      }
      const names = (await readdir(dir())).filter((name) => IMAGE_TYPES[extname(name)])
      const sources = await Promise.all(names.map((name) => readFile(join(dir(), name))))
      for (const [index, name] of names.entries()) {
        this.emitFile({
          type: 'asset',
          fileName: `${DOCS_PATH.slice(1)}/images/${name}`,
          source: sources[index],
        })
      }
    },
  }
}

/**
 * The pages, read once and again after an edit: every page needs the list of pages, and
 * reading all of them for each one would make the build quadratic.
 */
function pageReader() {
  let root = process.cwd()
  let cached: ReturnType<typeof readPages> | undefined
  return {
    setRoot(value: string) {
      root = value
    },
    get root() {
      return root
    },
    read() {
      cached ??= readPages(root)
      return cached
    },
    forget(file: string) {
      if (file.includes(`/${DOCS_DIR}/`)) {
        cached = undefined
      }
    },
  }
}

/**
 * The virtual modules. The og card renderer (vite/og.ts) uses this part alone, without
 * MDX, to make a card for each page.
 */
export function docsContent(reader = pageReader()): Plugin {
  return {
    name: 'arakun:docs-content',
    configResolved(config) {
      reader.setRoot(config.root)
    },
    watchChange: (file) => reader.forget(file),
    configureServer(server) {
      server.watcher.on('all', (_event, file) => reader.forget(file))
    },
    resolveId(id) {
      return VIRTUAL_IDS.includes(id) ? resolved(id) : undefined
    },
    async load(id) {
      if (!VIRTUAL_IDS.some((name) => id === resolved(name))) {
        return
      }
      const { groups, markdown, pages } = await reader.read()
      this.addWatchFile(join(reader.root, DOCS_DIR, 'docs.json'))
      for (const slug of Object.keys(pages)) {
        this.addWatchFile(join(reader.root, DOCS_DIR, `${slug}.mdx`))
      }
      if (id === resolved(MARKDOWN_ID)) {
        return `export const markdown = ${JSON.stringify(markdown)}`
      }
      if (id === resolved(BODIES_ID)) {
        // One chunk per page, loaded when someone opens it.
        const entries = Object.keys(pages).map(
          (slug) =>
            `${JSON.stringify(slug)}: () => import(${JSON.stringify(`/${DOCS_DIR}/${slug}.mdx`)})`
        )
        return `export const bodies = {${entries.join(',\n')}}`
      }
      return `export const groups = ${JSON.stringify(groups)}\nexport const pages = ${JSON.stringify(pages)}`
    },
  }
}

/** The title after the language (```sh macOS) names a tab in a CodeGroup. */
const codeTitle = {
  pre(
    this: { options: { lang: string; meta?: { __raw?: string } } },
    node: { properties: Record<string, unknown> }
  ) {
    node.properties.dataTitle = this.options.meta?.__raw || undefined
    node.properties.dataLang = this.options.lang
  },
}

/** Everything the site needs for the docs: the checks, the MDX compiler and the virtual modules. */
export function docs(): Plugin[] {
  const reader = pageReader()
  return [
    {
      name: 'arakun:docs-prepare',
      enforce: 'pre',
      async transform(code, id) {
        if (!DOC_FILE.test(id)) {
          return
        }
        const { config, slugs } = await reader.read()
        const prepared = prepare(
          code,
          config.variables,
          slugs,
          id.slice(id.indexOf(`${DOCS_DIR}/`))
        )
        // The swaps stay inside a line, so the lines still match the source and no map is needed.
        return { code: prepared, map: null }
      },
    },
    {
      enforce: 'pre',
      ...mdx({
        include: DOC_FILE,
        remarkPlugins: [...remarkPlugins, remarkDocsComponents],
        rehypePlugins: [
          [
            rehypeShiki,
            {
              theme: createCssVariablesTheme({ name: 'site', variablePrefix: '--code-' }),
              transformers: [codeTitle],
            },
          ],
        ],
      }),
    } as Plugin,
    docsContent(reader),
    docsImages(),
  ]
}
