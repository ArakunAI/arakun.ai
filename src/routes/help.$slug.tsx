import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { docPath } from '#/docs-path'

const SLUG = /^[a-z0-9-]+$/u

/**
 * Our support system links a help article as /help/<slug>, and the articles are the docs:
 * the slug leads to /docs/<slug>. The docs are another Worker's, so whether the page exists
 * is theirs to say.
 */
export const Route = createFileRoute('/help/$slug')({
  beforeLoad: ({ params }) => {
    if (!SLUG.test(params.slug)) {
      throw notFound()
    }
    throw redirect({ href: docPath(params.slug), reloadDocument: true, statusCode: 308 })
  },
})
