import { site } from './site.ts'

/**
 * The docs: Mintlify-format MDX in docs/, rendered on this site at /docs. Mintlify's
 * agent writes the pages, so they stay valid for Mintlify too. This file holds what the
 * build (vite/docs.ts) and the pages share, without the pages themselves.
 */

export const DOCS_DIR = 'docs'
export const DOCS_PATH = '/docs'
/** The event the site header sends to open the docs' search (src/components/docs-search.tsx). */
export const OPEN_DOCS_SEARCH = 'arakun:docs-search'

/**
 * The Mintlify components a page may use. src/components/docs-mdx.tsx renders each one,
 * and the build fails on any other, so a page never ships with a part missing. To allow
 * another, build it there first, then add it here and in docs/.mintlify/AGENTS.md.
 */
export const docsComponents = [
  'Accordion',
  'AccordionGroup',
  'Card',
  'Check',
  'CodeGroup',
  'Columns',
  'Danger',
  'Frame',
  'Note',
  'ParamField',
  'Step',
  'Steps',
  'Tab',
  'Tabs',
  'Tip',
  'Warning',
] as const
export type DocsComponent = (typeof docsComponents)[number]

/**
 * The HTML a page may write as JSX, such as the docs home's layout. A `<video>` whose `src`
 * is an HLS manifest plays in the site's player; Mintlify plays it as a plain video.
 */
export const docsElements = [
  'a',
  'br',
  'div',
  'h1',
  'img',
  'kbd',
  'p',
  'span',
  'strong',
  'video',
] as const

/**
 * What each `{{variable}}` in docs/docs.json must say. They are the site's own facts,
 * so the build fails when the docs name another version or install URL.
 */
export const docsVariables: Record<string, string> = {
  version: site.version,
  installUrl: site.installUrl,
  installServerUrl: site.installServerUrl,
  privacyEmail: site.privacyEmail,
}

/** The URL of a docs page. The docs home is docs/index.mdx. */
export function docPath(slug: string, hash?: string) {
  const path = slug === 'index' ? DOCS_PATH : `${DOCS_PATH}/${slug}`
  return hash ? `${path}#${hash}` : path
}
