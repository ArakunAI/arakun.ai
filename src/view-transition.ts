/**
 * How a page change moves. The names are view transition types, and
 * `src/styles.css` holds the motion for each one.
 *
 * - `forward` and `back`: between sections, in the order of the top bar.
 * - `in` and `out`: down into a section (the blog to a post) and back up.
 * - `docs`: between docs pages, where the sidebar stays still.
 */
export type Move = 'back' | 'docs' | 'forward' | 'in' | 'out'

/** Every page change has this type too, so the styles leave other transitions alone. */
export const PAGE_CHANGE = 'page'

/** The same page with a new search, such as an area of the changelog: only its list moves. */
export const FILTER_CHANGE = 'filter'

interface Place {
  pathname: string
  searchStr?: string
}

/** The view transition types for a change of location, or `undefined` for none. */
export function typesBetween(from: Place, to: Place): string[] | undefined {
  const move = moveBetween(from.pathname, to.pathname)
  if (move) {
    return [PAGE_CHANGE, move]
  }
  // A jump to a heading keeps the path and the search, and does not move at all.
  if (from.pathname === to.pathname && (from.searchStr ?? '') !== (to.searchStr ?? '')) {
    return [FILTER_CHANGE]
  }
}

/** The sections from left to right in the top bar. Home is the brand, at the far left. */
const ORDER = ['', 'features', 'pro', 'blog', 'changelog', 'about', 'docs', 'download']

const parts = (pathname: string) => pathname.split('/').filter(Boolean)

/** The move from one path to another, or `undefined` when the page stays the same. */
export function moveBetween(from: string, to: string): Move | undefined {
  const a = parts(from)
  const b = parts(to)
  if (a.join('/') === b.join('/')) {
    return
  }
  const [sectionA = ''] = a
  const [sectionB = ''] = b
  if (sectionA === sectionB) {
    if (sectionA === 'docs') {
      return 'docs'
    }
    // Two pages at the same depth, such as two posts: the new one is the next thing to read.
    return b.length < a.length ? 'out' : 'in'
  }
  // A section the bar does not have, such as the privacy page, sits past its right end.
  const place = (section: string) => {
    const at = ORDER.indexOf(section)
    return at === -1 ? ORDER.length : at
  }
  return place(sectionB) < place(sectionA) ? 'back' : 'forward'
}

/**
 * The router's `defaultViewTransition`. It is off where the browser has no transition
 * types: there the router would cross-fade every change, a jump to a heading included.
 */
export function pageTransition() {
  if (!globalThis.CSS?.supports?.('selector(:active-view-transition-type(a))')) {
    return false
  }
  return {
    types: ({ fromLocation, toLocation }: { fromLocation?: Place; toLocation: Place }) => {
      const types = fromLocation && typesBetween(fromLocation, toLocation)
      if (!types || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return false as const
      }
      return types
    },
  }
}
