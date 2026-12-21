import { site } from './site.ts'

/**
 * IndexNow tells Bing, Yandex and the other engines that take part which URLs changed,
 * so they don't wait for a crawl. The key is public by design: the engine reads it back
 * from `keyLocation` to check that we own the host, so it lives here and not in a secret.
 * To change it, rename `src/routes/<key>[.]txt.ts` too; the test checks both match.
 */
export const indexNowKey = 'f038a69eebaf4d35e14e20aa7949daa2'

export const indexNowEndpoint = 'https://api.indexnow.org/indexnow'

export const indexNowKeyPath = `/${indexNowKey}.txt`

/** One request takes at most this many URLs. */
export const indexNowBatchSize = 10_000

export interface IndexNowRequest {
  host: string
  key: string
  keyLocation: string
  urlList: string[]
}

const xmlEntities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

const decodeXml = (text: string) =>
  text.replace(/&(?<name>amp|lt|gt|quot|apos);/gu, (_, name: string) => xmlEntities[name] ?? '')

const locPattern = /<loc>\s*(?<url>[^<]+?)\s*<\/loc>/gu

/**
 * The page URLs of a sitemap, in order and without repeats. `<xhtml:link href>` entries
 * (the hreflang alternates) are not read: every one of them is also a `<loc>`.
 */
export function sitemapUrls(xml: string) {
  const urls = [...xml.matchAll(locPattern)].map((match) => decodeXml(match.groups?.url ?? ''))
  return [...new Set(urls)]
}

/**
 * The requests that announce `urls`. IndexNow only accepts URLs on the host that serves
 * the key, so anything else is left out. Large lists are split in batches.
 */
export function indexNowRequests(urls: string[], origin = site.url): IndexNowRequest[] {
  const { host } = new URL(origin)
  const own = urls.filter((url) => URL.canParse(url) && new URL(url).host === host)
  const requests: IndexNowRequest[] = []
  for (let start = 0; start < own.length; start += indexNowBatchSize) {
    requests.push({
      host,
      key: indexNowKey,
      keyLocation: `${origin}${indexNowKeyPath}`,
      urlList: own.slice(start, start + indexNowBatchSize),
    })
  }
  return requests
}
