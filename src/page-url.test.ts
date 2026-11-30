import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageUrl } from './page-url.ts'

const path = (href: string) => {
  const url = pageUrl(href)
  return url && url.pathname + url.hash
}

test('a page on this site goes through the router', () => {
  assert.equal(path('/docs/install'), '/docs/install')
  assert.equal(path('/docs/install#check-your-setup'), '/docs/install#check-your-setup')
  assert.equal(path('https://arakun.dev/privacy'), '/privacy')
})

test('other sites, mail and jumps on the page stay plain links', () => {
  assert.equal(pageUrl('https://github.com/ArakunHQ/arakun'), undefined)
  assert.equal(pageUrl('https://arakun.dev.example.com/'), undefined)
  assert.equal(pageUrl('mailto:hi@example.com'), undefined)
  assert.equal(pageUrl('#features'), undefined)
  assert.equal(pageUrl(''), undefined)
})

test('files the server makes stay plain links', () => {
  assert.equal(pageUrl('/install.sh'), undefined)
  assert.equal(pageUrl('/docs/llms.txt'), undefined)
  assert.equal(pageUrl('https://arakun.dev/sitemap.xml'), undefined)
})

test('a link with a query string reloads the page', () => {
  assert.equal(pageUrl('/download?platform=linux'), undefined)
})
