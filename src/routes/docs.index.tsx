import { createFileRoute } from '@tanstack/react-router'
import { DocsPage, loadDocsBody } from '#/components/docs'
import { docsPages } from '#/docs'
import { docPath } from '#/docs-data'
import { pageHead } from '#/seo'

/** The docs home, from docs/index.mdx. */
export const Route = createFileRoute('/docs/')({
  loader: () => loadDocsBody('index'),
  head: () => {
    const page = docsPages.index
    return page
      ? pageHead({
          path: docPath('index'),
          tabTitle: 'Arakun documentation: run coding agents side by side',
          title: page.title,
          description: page.description,
          trail: [{ name: 'Docs', path: docPath('index') }],
        })
      : {}
  },
  component: () => <DocsPage slug="index" />,
})
