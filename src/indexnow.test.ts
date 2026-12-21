import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import {
  indexNowBatchSize,
  indexNowKey,
  indexNowKeyPath,
  indexNowRequests,
  sitemapUrls,
} from './indexnow.ts'
import { site } from './site.ts'
import { sitemapXml } from './sitemap.ts'

const keyPattern = /^[0-9a-f]{8,128}$/u

test('the key is 8 to 128 hexadecimal characters', () => {
  assert.match(indexNowKey, keyPattern)
  assert.equal(indexNowKeyPath, `/${indexNowKey}.txt`)
})

test('a route serves the key file, named after the key', () => {
  const routes = readdirSync(new URL('./routes/', import.meta.url))
  assert.ok(routes.includes(`${indexNowKey}[.]txt.ts`))
})

test('sitemapUrls reads each loc once and skips the hreflang links', () => {
  const xml = sitemapXml([
    { path: '/features', updated: '2026-12-01' },
    { path: '/changelog', updated: undefined },
  ])
  const urls = sitemapUrls(xml)
  assert.ok(urls.includes(`${site.url}/features`))
  assert.ok(urls.includes(`${site.url}/changelog`))
  assert.equal(new Set(urls).size, urls.length)
  assert.ok(urls.every((url) => url.startsWith(`${site.url}/`)))
})

test('sitemapUrls decodes XML entities and drops repeats', () => {
  const xml =
    '<urlset><url><loc> https://arakun.ai/a?x=1&amp;y=2 </loc></url><url><loc>https://arakun.ai/a?x=1&amp;y=2</loc></url></urlset>'
  assert.deepEqual(sitemapUrls(xml), ['https://arakun.ai/a?x=1&y=2'])
})

test('the request names the host, the key and where the key is served', () => {
  const [request, ...rest] = indexNowRequests([`${site.url}/`, `${site.url}/features`])
  assert.equal(rest.length, 0)
  assert.deepEqual(request, {
    host: 'arakun.ai',
    key: indexNowKey,
    keyLocation: `https://arakun.ai/${indexNowKey}.txt`,
    urlList: [`${site.url}/`, `${site.url}/features`],
  })
})

test('URLs on another host are left out, because IndexNow rejects them', () => {
  const [request] = indexNowRequests([
    `${site.url}/about`,
    'https://docs.arakun.dev/intro',
    'not a url',
  ])
  assert.deepEqual(request?.urlList, [`${site.url}/about`])
})

test('no URL on the host means no request', () => {
  assert.deepEqual(indexNowRequests(['https://example.com/']), [])
})

test('a long list is split into batches of at most the IndexNow limit', () => {
  const urls = Array.from({ length: indexNowBatchSize + 5 }, (_, i) => `${site.url}/p/${i}`)
  const requests = indexNowRequests(urls)
  assert.deepEqual(
    requests.map((request) => request.urlList.length),
    [indexNowBatchSize, 5]
  )
})
