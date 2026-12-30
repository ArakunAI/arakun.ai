import type { ComponentProps } from 'react'
import { isCurrentPage, linkHref } from '#/site-links'

/**
 * A link to a page on this site, in the visitor's language (src/site-links.ts), marked
 * when it opens the page it is on. Any other link is a plain `<a>`.
 */
export function SiteLink({ href = '', ...props }: ComponentProps<'a'>) {
  const current = isCurrentPage(href)
  return (
    <a
      aria-current={current ? 'page' : undefined}
      data-status={current ? 'active' : undefined}
      href={linkHref(href)}
      {...props}
    />
  )
}
