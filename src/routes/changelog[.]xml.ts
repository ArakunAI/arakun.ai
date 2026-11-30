import { createFileRoute } from '@tanstack/react-router'
import { titleOf } from '#/changelog'
import type { Release } from '#/releases'
import { getReleases } from '#/releases'
import { pageUrl } from '#/seo'
import { pages, site } from '#/site'

/**
 * The changelog as an Atom feed, for feed readers. One entry per release, patches and
 * pre-releases too; nightlies are already left out by `releases.ts`. Each entry links
 * to its place on the changelog page.
 */

const XML_CHARS = /[<>&'"]/gu
const ENTITIES: Record<string, string> = {
  '<': '&lt;',
  '>': '&gt;',
  '&': '&amp;',
  "'": '&apos;',
  '"': '&quot;',
}
const xml = (text: string) => text.replace(XML_CHARS, (char) => ENTITIES[char] ?? char)

/** The entry's changes as HTML; Atom carries it escaped, so it is escaped twice. */
function contentOf(release: Release): string {
  const changes = release.note?.changes ?? []
  const list = changes.length
    ? `<ul>${changes.map(([area, change]) => `<li><strong>${xml(area)}:</strong> ${xml(change)}</li>`).join('')}</ul>`
    : ''
  const more = `<p><a href="${xml(release.url)}">${xml(release.tag)} on GitHub</a></p>`
  return xml(list + more)
}

function entryOf(release: Release, fallbackDate: string): string {
  const url = `${pageUrl(pages.changelog.path)}#${encodeURIComponent(release.tag)}`
  const date = release.publishedAt ?? fallbackDate
  return `  <entry>
    <id>${xml(url)}</id>
    <title>${xml(`${release.tag}: ${titleOf(release)}`)}</title>
    <link rel="alternate" type="text/html" href="${xml(url)}"/>
    <published>${date}</published>
    <updated>${date}</updated>
    <content type="html">${contentOf(release)}</content>
  </entry>`
}

async function feed() {
  const releases = await getReleases()
  // A feed needs an update time. Without any dates, the day the page last changed.
  const updated =
    releases.find((release) => release.publishedAt)?.publishedAt ??
    `${pages.changelog.updated}T00:00:00Z`
  const self = pageUrl('/changelog.xml')
  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${xml(self)}</id>
  <title>${xml(`${site.name} changelog`)}</title>
  <subtitle>${xml(pages.changelog.lead)}</subtitle>
  <link rel="self" type="application/atom+xml" href="${xml(self)}"/>
  <link rel="alternate" type="text/html" href="${xml(pageUrl(pages.changelog.path))}"/>
  <updated>${updated}</updated>
  <author><name>${xml(site.name)}</name><uri>${xml(site.url)}</uri></author>
  <icon>${xml(`${site.url}/brand/apple-touch-icon.png`)}</icon>
${releases.map((release) => entryOf(release, updated)).join('\n')}
</feed>
`
  return new Response(body, {
    headers: {
      'content-type': 'application/atom+xml; charset=utf-8',
      // Releases are read from GitHub at most every ten minutes; a reader needs no more.
      'cache-control': 'public, max-age=600',
    },
  })
}

export const Route = createFileRoute('/changelog.xml')({
  server: {
    handlers: {
      GET: feed,
      HEAD: async () => {
        const res = await feed()
        return new Response(null, { status: res.status, headers: res.headers })
      },
    },
  },
})
