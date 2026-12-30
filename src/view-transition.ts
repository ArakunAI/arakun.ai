import { siteLanguages, sourceLanguage } from './site-language.ts'

/**
 * How a page change moves. The names are view transition types, and
 * `src/styles.css` holds the motion for each one.
 *
 * - `forward` and `back`: between sections, in the order of the top bar.
 * - `in` and `out`: down into a section (the blog to a post) and back up.
 */
export type Move = 'back' | 'forward' | 'in' | 'out'

/** Every page change has this type too, so the styles leave other transitions alone. */
export const PAGE_CHANGE = 'page'

interface Place {
  pathname: string
}

/** The view transition types for a change of location, or `undefined` when the page stays. */
export function typesBetween(from: Place, to: Place): string[] | undefined {
  const move = moveBetween(from.pathname, to.pathname)
  if (move) {
    return [PAGE_CHANGE, move]
  }
}

/** The sections from left to right in the top bar. Home is the brand, at the far left. */
const ORDER = ['', 'features', 'pro', 'blog', 'about', 'download']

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

const prefixes = siteLanguages.filter((language) => language !== sourceLanguage)

/**
 * Gives a page change its types. A page change is a new document, and the browser carries
 * the old page into the new one itself (`@view-transition` in styles.css). It asks both
 * pages: the old one in `pageswap`, the new one in `pagereveal`, which fires before the
 * first paint. So this runs as a plain script in the head, not as a module, which would
 * load too late. It repeats `moveBetween`, on the path without its language; the test
 * checks that the two agree. A change that is no move, or a browser without transition
 * types, gets no transition. A transition the browser drops, as in a hidden tab, rejects
 * its `ready`; that is caught here so it is no error in the console.
 */
export const PAGE_TRANSITION_SCRIPT = `(function(){var order=${JSON.stringify(ORDER)},langs=${JSON.stringify(prefixes)};function parts(p){var a=p.split('/').filter(Boolean);if(langs.indexOf(a[0])>=0)a.shift();return a}function move(f,t){var a=parts(f),b=parts(t);if(a.join('/')===b.join('/'))return;var x=a[0]||'',y=b[0]||'';if(x===y)return b.length<a.length?'out':'in';function place(s){var i=order.indexOf(s);return i<0?order.length:i}return place(y)<place(x)?'back':'forward'}function mark(e,a){var v=e.viewTransition;if(!v)return;v.ready&&v.ready.catch(function(){});var m=a&&a.from&&a.entry&&v.types&&move(new URL(a.from.url).pathname,new URL(a.entry.url).pathname);if(!m){v.skipTransition();return}v.types.add('${PAGE_CHANGE}');v.types.add(m)}addEventListener('pageswap',function(e){mark(e,e.activation)});addEventListener('pagereveal',function(e){mark(e,window.navigation&&navigation.activation)})})()`

/**
 * Which links the browser may fetch ahead, once the pointer rests on one: the site's own
 * pages. Not `/dl`, which counts a download, the install scripts, which count an install,
 * or the docs, which are another Worker's. Browsers without speculation rules skip it.
 */
export const PREFETCH_RULES = JSON.stringify({
  prefetch: [
    {
      where: {
        and: [
          { href_matches: '/*' },
          { not: { href_matches: '/dl/*' } },
          { not: { href_matches: '/install*' } },
          { not: { href_matches: '/docs*' } },
          { not: { selector_matches: '[rel~=nofollow]' } },
        ],
      },
      eagerness: 'moderate',
    },
  ],
})
