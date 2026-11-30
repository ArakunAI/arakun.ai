import { createFileRoute } from '@tanstack/react-router'
import { docsFullMarkdown } from '#/markdown'

// Every docs page in one Markdown file, for tools that read the whole set at once.
const headers = {
  'content-type': 'text/markdown; charset=utf-8',
  'cache-control': 'public, max-age=3600',
}

export const Route = createFileRoute('/docs/llms-full.txt')({
  server: {
    handlers: {
      GET: () => new Response(docsFullMarkdown(), { headers }),
      HEAD: () => new Response(null, { headers }),
    },
  },
})
