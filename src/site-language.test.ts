import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  hreflangAlternates,
  isIndexed,
  isTranslatedPage,
  languageOfPath,
  liveLanguages,
  localizePath,
  parsePath,
  siteLanguages,
  sourceLanguage,
} from './site-language.ts'

test('an English page keeps its URL', () => {
  assert.deepEqual(parsePath('/'), { language: 'en', path: '/' })
  assert.deepEqual(parsePath('/features'), { language: 'en', path: '/features' })
  assert.deepEqual(parsePath('/blog/some-post'), { language: 'en', path: '/blog/some-post' })
})

test('a Dutch page is its English path under /nl', () => {
  assert.deepEqual(parsePath('/nl'), { language: 'nl', path: '/' })
  assert.deepEqual(parsePath('/nl/'), { language: 'nl', path: '/' })
  assert.deepEqual(parsePath('/nl/features'), { language: 'nl', path: '/features' })
  assert.deepEqual(parsePath('/nl/beta/abc123'), { language: 'nl', path: '/beta/abc123' })
})

test('a Spanish page is its English path under /es', () => {
  assert.deepEqual(parsePath('/es'), { language: 'es', path: '/' })
  assert.deepEqual(parsePath('/es/download'), { language: 'es', path: '/download' })
  assert.equal(parsePath('/es/changelog'), null)
  assert.equal(localizePath('/pro', 'es'), '/es/pro')
})

test('a trailing slash stays for the router to handle', () => {
  assert.deepEqual(parsePath('/nl/features/'), { language: 'nl', path: '/features/' })
})

test('the blog is translated, with its posts, authors and categories', () => {
  assert.deepEqual(parsePath('/nl/blog'), { language: 'nl', path: '/blog' })
  assert.deepEqual(parsePath('/es/blog/some-post'), { language: 'es', path: '/blog/some-post' })
  assert.deepEqual(parsePath('/nl/blog/author/rik-visser'), {
    language: 'nl',
    path: '/blog/author/rik-visser',
  })
  assert.equal(localizePath('/blog/some-post', 'es'), '/es/blog/some-post')
})

test('the docs and changelog have no Dutch page', () => {
  assert.equal(parsePath('/nl/docs/install'), null)
  assert.equal(parsePath('/nl/changelog'), null)
})

test('English has no prefix, and an unknown prefix is just a path', () => {
  assert.deepEqual(parsePath('/en/features'), { language: 'en', path: '/en/features' })
  assert.deepEqual(parsePath('/de/features'), { language: 'en', path: '/de/features' })
  // Only a whole segment is a prefix.
  assert.deepEqual(parsePath('/nlx'), { language: 'en', path: '/nlx' })
})

test('the language of a path falls back to English', () => {
  assert.equal(languageOfPath('/nl/pro'), 'nl')
  assert.equal(languageOfPath('/pro'), 'en')
  assert.equal(languageOfPath('/nl/changelog'), 'en')
})

test('translated pages', () => {
  for (const path of [
    '/',
    '/features',
    '/download',
    '/pro',
    '/about',
    '/contact',
    '/privacy',
    '/blog',
  ]) {
    assert.ok(isTranslatedPage(path), path)
  }
  assert.ok(isTranslatedPage('/beta/abc123'))
  assert.ok(isTranslatedPage('/features/'))
  assert.ok(isTranslatedPage('/blog/some-post'))
  for (const path of ['/blogs', '/docs/install', '/changelog', '/vote', '/beta', '/install']) {
    assert.ok(!isTranslatedPage(path), path)
  }
})

test('a link keeps the language only for translated pages', () => {
  assert.equal(localizePath('/', 'nl'), '/nl')
  assert.equal(localizePath('/features', 'nl'), '/nl/features')
  assert.equal(localizePath('/blog', 'nl'), '/nl/blog')
  assert.equal(localizePath('/docs/install', 'nl'), '/docs/install')
  assert.equal(localizePath('/changelog', 'nl'), '/changelog')
  assert.equal(localizePath('/features', 'en'), '/features')
})

test('a link that already has its language is left alone', () => {
  assert.equal(localizePath('/nl/features', 'nl'), '/nl/features')
  assert.equal(localizePath('/nl', 'nl'), '/nl')
})

test('localizing undoes parsing', () => {
  for (const href of [
    '/',
    '/features',
    '/nl',
    '/nl/features',
    '/nl/blog',
    '/changelog',
    '/nl/beta/x',
  ]) {
    const parsed = parsePath(href)
    assert.ok(parsed)
    assert.equal(localizePath(parsed.path, parsed.language), href)
  }
})

test('hreflang links name every language and English as the default', () => {
  assert.deepEqual(hreflangAlternates('/features'), [
    { hreflang: 'en', path: '/features' },
    { hreflang: 'nl', path: '/nl/features' },
    { hreflang: 'es', path: '/es/features' },
    { hreflang: 'x-default', path: '/features' },
  ])
  assert.deepEqual(hreflangAlternates('/'), [
    { hreflang: 'en', path: '/' },
    { hreflang: 'nl', path: '/nl' },
    { hreflang: 'es', path: '/es' },
    { hreflang: 'x-default', path: '/' },
  ])
})

test('a page that exists in English only has no hreflang links', () => {
  assert.deepEqual(hreflangAlternates('/changelog'), [])
})

test('only live languages are open to search engines', () => {
  assert.ok(liveLanguages.includes(sourceLanguage))
  for (const language of siteLanguages) {
    assert.equal(isIndexed(language), liveLanguages.includes(language), language)
  }
})
