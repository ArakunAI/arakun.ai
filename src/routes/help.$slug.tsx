import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { isDocsPage } from '#/docs'

/**
 * Our support system links a help article as /help/<slug>, and the articles are the docs:
 * a docs page's slug leads to it at /docs/<slug>. Anything else is not a page.
 */
export const Route = createFileRoute('/help/$slug')({
  beforeLoad: ({ params }) => {
    if (!isDocsPage(params.slug)) {
      throw notFound()
    }
    throw redirect({ to: '/docs/$', params: { _splat: params.slug }, statusCode: 308 })
  },
})
