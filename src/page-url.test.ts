import assert from 'node:assert/strict'
import { test } from 'node:test'
import { docPath } from './docs-path.ts'
import { pageUrl } from './page-url.ts'
import { site } from './site.ts'

const path = (href: string) => {
  const url = pageUrl(href)
  return url && url.pathname + url.hash
}

test('a page on this site goes through the router', () => {
  assert.equal(path('/features'), '/features')
  assert.equal(path('/features#agents'), '/features#agents')
  assert.equal(path('https://arakun.ai/privacy'), '/privacy')
})

test('other sites, mail and jumps on the page stay plain links', () => {
  assert.equal(pageUrl('https://github.com/ArakunAI/arakun'), undefined)
  assert.equal(pageUrl('https://arakun.ai.example.com/'), undefined)
  assert.equal(pageUrl('mailto:hi@example.com'), undefined)
  assert.equal(pageUrl('#features'), undefined)
  assert.equal(pageUrl(''), undefined)
})

test('a link to the docs loads the page, since another Worker serves them', () => {
  for (const href of [
    docPath('index'),
    docPath('install'),
    '/docs/',
    '/docs/install#check-your-setup',
    '/docs/llms.txt',
    site.docsUrl,
    `${site.docsUrl}/phone-remote`,
  ]) {
    assert.equal(pageUrl(href), undefined, href)
  }
  // Only the docs, not a page whose name starts the same.
  assert.equal(path('/docs-and-more'), '/docs-and-more')
})

test('files the server makes stay plain links', () => {
  assert.equal(pageUrl('/install.sh'), undefined)
  assert.equal(pageUrl('https://arakun.ai/sitemap.xml'), undefined)
})

test('a link with a query string reloads the page', () => {
  assert.equal(pageUrl('/download?platform=linux'), undefined)
})
