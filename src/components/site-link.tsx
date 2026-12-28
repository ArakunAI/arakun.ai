import { Link, useRouter } from '@tanstack/react-router'
import type { ComponentProps } from 'react'
import { pageUrl } from '#/page-url'

/**
 * A link to a page on this site. It goes through the router, so the page change gets its
 * view transition (src/view-transition.ts) and no full reload. A plain `<a>` reloads the
 * document and skips the transition.
 *
 * Anything else stays a plain `<a>`: other sites, mail, a jump on the same page, the files
 * the server makes, such as /install.sh, and the docs, which another Worker serves.
 */
export function SiteLink({ href = '', ...props }: ComponentProps<'a'>) {
  const router = useRouter()
  const url = pageUrl(href)
  const [, , route] = url ? router.getMatchedRoutes(url.pathname) : []
  if (!(url && route?.options.component)) {
    return <a href={href} {...props} />
  }
  return (
    <Link
      // Exact, or a link to /blog would count as the current page on every post.
      activeOptions={{ exact: true }}
      hash={url.hash.slice(1) || undefined}
      // The path comes from content, so the router can't check it at compile time.
      to={url.pathname as '/'}
      {...props}
    />
  )
}
