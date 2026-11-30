import { createFileRoute, notFound } from '@tanstack/react-router'
import { DocsPage, loadDocsBody } from '#/components/docs'
import { docsPages, groupOf, isDocsPage } from '#/docs'
import { docPath } from '#/docs-data'
import { pageHead } from '#/seo'

const TRAILING_SLASHES = /\/+$/u

// Search results cut a title at about 60 characters, so a long one gets the short suffix.
const docsTabTitle = (topic: string) => {
  const long = `${topic} · Arakun documentation`
  return long.length > 60 ? `${topic} · Arakun docs` : long
}

/**
 * A docs page, from docs/<slug>.mdx. The pages kept the slugs they had on Mintlify, so
 * /docs/install was a redirect to docs.arakun.dev/install and is now the page itself.
 */
export const Route = createFileRoute('/docs/$')({
  loader: async ({ params }) => {
    const slug = (params._splat ?? '').replace(TRAILING_SLASHES, '')
    // The home is /docs, not /docs/index.
    if (!isDocsPage(slug) || slug === 'index') {
      throw notFound()
    }
    await loadDocsBody(slug)
    return { slug }
  },
  head: ({ loaderData }) => {
    const page = loaderData ? docsPages[loaderData.slug] : undefined
    if (!(loaderData && page)) {
      return {}
    }
    // An agent's page is named after the agent alone; the tab says what it is about.
    const topic =
      groupOf(loaderData.slug)?.group === 'Agents' ? `Use ${page.title} in Arakun` : page.title
    return pageHead({
      path: docPath(loaderData.slug),
      tabTitle: docsTabTitle(topic),
      title: page.title,
      description: page.description,
      ogType: 'article',
      trail: [
        { name: 'Docs', path: docPath('index') },
        { name: page.title, path: docPath(loaderData.slug) },
      ],
    })
  },
  component: DocsRoute,
})

function DocsRoute() {
  const { slug } = Route.useLoaderData()
  return <DocsPage slug={slug} />
}
