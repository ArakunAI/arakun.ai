import { createFileRoute } from '@tanstack/react-router'
import { searchDocs } from '#/docs-search'

// The docs' search (src/docs-search.ts), for the ⌘K dialog.
export const Route = createFileRoute('/api/docs/search')({
  server: {
    handlers: {
      POST: ({ request }) => searchDocs(request),
      GET: () => new Response('Use POST.', { status: 405, headers: { Allow: 'POST' } }),
    },
  },
})
