/**
 * The docs are a site of their own (ArakunAI/docs), a Worker on the route arakun.ai/docs*.
 * They share this site's address but not its router, so a link to them loads a new page:
 * src/page-url.ts keeps them out of the router.
 */
export const DOCS_PATH = '/docs'

/** The path of a docs page. The docs home is `index`. */
export const docPath = (slug: string) => (slug === 'index' ? DOCS_PATH : `${DOCS_PATH}/${slug}`)

/** Whether a path on arakun.ai belongs to the docs. */
export const isDocsPath = (pathname: string) =>
  pathname === DOCS_PATH || pathname.startsWith(`${DOCS_PATH}/`)
