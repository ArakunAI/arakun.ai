import { createFileRoute } from '@tanstack/react-router'
import { askDocs } from '#/docs-search'

// The docs' assistant (src/docs-search.ts), for "Ask" in the ⌘K dialog.
export const Route = createFileRoute('/api/docs/ask')({
  server: {
    handlers: {
      POST: ({ request }) => askDocs(request),
      GET: () => new Response('Use POST.', { status: 405, headers: { Allow: 'POST' } }),
    },
  },
})
