import { groups, pages } from 'virtual:docs/pages'

export { groups as docsGroups, pages as docsPages } from 'virtual:docs/pages'
export type { DocsPageMeta } from '../vite/docs'

/** Every page in the sidebar's order, for previous and next. */
const order = groups.flatMap((group) => group.pages)

export const isDocsPage = (slug: string) => Object.hasOwn(pages, slug)

/** The sidebar group a page is in. */
export const groupOf = (slug: string) => groups.find((group) => group.pages.includes(slug))

/** The pages before and after this one in the sidebar. */
export function neighbours(slug: string) {
  const index = order.indexOf(slug)
  return { prev: order[index - 1], next: order[index + 1] }
}
