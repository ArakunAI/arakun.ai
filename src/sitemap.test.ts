import assert from 'node:assert/strict'
import { test } from 'node:test'
import { site } from './site.ts'
import { liveLanguages } from './site-language.ts'
import { sitemapXml } from './sitemap.ts'

const xhtmlNamespace = /<urlset [^>]*xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml"/u

const xml = sitemapXml([
  { path: '/features', updated: '2026-12-01' },
  { path: '/changelog', updated: undefined },
])

const urlBlock = (path: string) => {
  const loc = `<loc>${site.url}${path}</loc>`
  return xml.split('<url>').find((block) => block.startsWith(loc))
}

test('a translated page is listed once per live language', () => {
  for (const language of liveLanguages) {
    const path = language === 'en' ? '/features' : `/${language}/features`
    assert.ok(urlBlock(path), path)
  }
})

test('each translation names every live language and x-default as alternates', () => {
  const block = urlBlock('/nl/features') ?? ''
  for (const language of liveLanguages) {
    const href = language === 'en' ? '/features' : `/${language}/features`
    assert.ok(
      block.includes(
        `<xhtml:link rel="alternate" hreflang="${language}" href="${site.url}${href}"/>`
      ),
      language
    )
  }
  assert.ok(
    block.includes(`<xhtml:link rel="alternate" hreflang="x-default" href="${site.url}/features"/>`)
  )
  assert.ok(block.includes('<lastmod>2026-12-01</lastmod>'))
})

test('a page in English only has no alternates', () => {
  const block = urlBlock('/changelog') ?? ''
  assert.ok(block)
  assert.ok(!block.includes('xhtml:link'))
  assert.ok(!xml.includes('/nl/changelog'))
})

test('the urlset declares the xhtml namespace', () => {
  assert.match(xml, xhtmlNamespace)
})
