// Announces the site's pages to IndexNow (https://www.indexnow.org/documentation), so
// Bing and the other engines that take part hear about a deploy without a webmaster
// account. It reads the URLs from the sitemap of the site that is already live.
//
// The docs are left out: they are another Worker with a sitemap and deploys of their own,
// so a deploy of this site changes none of their pages, and must not fail when their
// sitemap is down. After a docs deploy, run it with
// --sitemap https://arakun.ai/docs/sitemap.xml; the key covers the whole host.
//
//   node tools/indexnow.ts                      send every page in https://arakun.ai/sitemap.xml
//   node tools/indexnow.ts --dry-run            print what it would send; sends nothing
//   node tools/indexnow.ts --sitemap <url>      read another sitemap (a dev server's, say)
//
// CI runs it after the production deploy (.depot/workflows/ci.yml). The key is public:
// src/indexnow.ts.
import { parseArgs } from 'node:util'
import { indexNowEndpoint, indexNowKey, indexNowRequests, sitemapUrls } from '../src/indexnow.ts'
import { site } from '../src/site.ts'

const { values } = parseArgs({
  options: {
    'dry-run': { type: 'boolean', default: false },
    sitemap: { type: 'string', default: `${site.url}/sitemap.xml` },
  },
  strict: true,
})

const dryRun = values['dry-run']

async function get(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`)
  }
  return response.text()
}

const urls = sitemapUrls(await get(values.sitemap))
const requests = indexNowRequests(urls)
const count = requests.reduce((sum, request) => sum + request.urlList.length, 0)
if (count === 0) {
  throw new Error(`${values.sitemap} lists no URL on ${site.url}`)
}

if (dryRun) {
  console.log(
    `dry run: would POST ${count} URLs to ${indexNowEndpoint} in ${requests.length} request(s)`
  )
  for (const request of requests) {
    console.log(JSON.stringify({ ...request, urlList: undefined }))
    for (const url of request.urlList) {
      console.log(`  ${url}`)
    }
  }
  process.exit(0)
}

// The engine fetches this too. Failing here says what is wrong; its 403 doesn't.
const keyLocation = requests[0]?.keyLocation ?? ''
if ((await get(keyLocation)).trim() !== indexNowKey) {
  throw new Error(`${keyLocation} does not hold the key. Deploy the site first.`)
}

await Promise.all(
  requests.map(async (request) => {
    const response = await fetch(indexNowEndpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(20_000),
    })
    // 200 and 202 both mean the URLs were received (202: the key is still being checked).
    if (response.status !== 200 && response.status !== 202) {
      throw new Error(
        `IndexNow answered ${response.status}: ${(await response.text()).slice(0, 200)}`
      )
    }
    console.log(`IndexNow took ${request.urlList.length} URLs (${response.status})`)
  })
)
