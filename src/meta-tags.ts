export type MetaTag =
  { title: string } | { name: string; content: string } | { property: string; content: string }

const metaKey = (tag: MetaTag) => {
  if ('title' in tag) {
    return 'title'
  }
  return 'name' in tag ? `name:${tag.name}` : `property:${tag.property}`
}

/**
 * One tag per title, name and property: the site's tags first, then the page's. A later
 * tag replaces an earlier one and keeps its place, so a page's card replaces the home card.
 */
export function mergeMeta(...lists: MetaTag[][]): MetaTag[] {
  const tags = new Map<string, MetaTag>()
  for (const tag of lists.flat()) {
    tags.set(metaKey(tag), tag)
  }
  return [...tags.values()]
}
