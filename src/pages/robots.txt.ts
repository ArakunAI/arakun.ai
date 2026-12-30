import type { APIRoute } from 'astro'
import { site } from '#/site'

// Cloudflare puts its content signals above this. The Sitemap lines are ours: they are how
// crawlers find the sitemaps, this site's and the docs' own. A host has one robots.txt, so
// the docs can't name theirs.
// /dl/ redirects to a release file and counts it as a download (src/pages/dl/[file].ts).
const body = `User-agent: *
Allow: /
Disallow: /dl/

Sitemap: ${site.url}/sitemap.xml
Sitemap: ${site.docsUrl}/sitemap.xml
`

const headers = {
  'content-type': 'text/plain; charset=utf-8',
  'cache-control': 'public, max-age=3600',
}

export const GET: APIRoute = () => new Response(body, { headers })

export const HEAD: APIRoute = () => new Response(null, { headers })
