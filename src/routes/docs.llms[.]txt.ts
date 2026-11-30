import { createFileRoute } from '@tanstack/react-router'
import { docsGroups, docsPages } from '#/docs'
import { site } from '#/site'

// The docs' own index for AI tools (llmstxt.org), at the URL Mintlify served it from:
// docs.arakun.dev/llms.txt now redirects here. Each page links to its Markdown.
const body = `# ${site.name} docs

> ${docsPages.index?.description ?? site.description}

Every page is also one Markdown file: add .md to its URL. All of them in one file: ${site.docsUrl}/llms-full.txt

${docsGroups
  .map(
    (group) =>
      `## ${group.group}\n\n${group.pages
        .map((slug) => {
          const page = docsPages[slug]
          const url = slug === 'index' ? `${site.docsUrl}.md` : `${site.docsUrl}/${slug}.md`
          return page ? `- [${page.title}](${url}): ${page.description}` : ''
        })
        .filter(Boolean)
        .join('\n')}`
  )
  .join('\n\n')}
`

const headers = {
  'content-type': 'text/markdown; charset=utf-8',
  'cache-control': 'public, max-age=3600',
}

export const Route = createFileRoute('/docs/llms.txt')({
  server: {
    handlers: {
      GET: () => new Response(body, { headers }),
      HEAD: () => new Response(null, { headers }),
    },
  },
})
