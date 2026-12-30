import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeMeta } from './meta-tags.ts'

test("a page's tag replaces the site's tag of the same name or property", () => {
  const merged = mergeMeta(
    [
      { title: 'Site' },
      { name: 'description', content: 'site' },
      { property: 'og:title', content: 'Site' },
    ],
    [{ title: 'Page' }, { property: 'og:title', content: 'Page' }]
  )
  assert.deepEqual(merged, [
    { title: 'Page' },
    { name: 'description', content: 'site' },
    { property: 'og:title', content: 'Page' },
  ])
})

test('a name and a property with the same value are two tags', () => {
  const merged = mergeMeta([
    { name: 'robots', content: 'noindex' },
    { property: 'robots', content: 'x' },
  ])
  assert.equal(merged.length, 2)
})

test("a tag only the page has comes after the site's", () => {
  const merged = mergeMeta(
    [{ name: 'twitter:card', content: 'summary_large_image' }],
    [{ name: 'robots', content: 'noindex' }]
  )
  assert.deepEqual(
    merged.map((tag) => ('name' in tag ? tag.name : '')),
    ['twitter:card', 'robots']
  )
})
