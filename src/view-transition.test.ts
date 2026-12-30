import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { moveBetween, PAGE_TRANSITION_SCRIPT, typesBetween } from './view-transition.ts'

test('sections move in the order of the top bar', () => {
  assert.equal(moveBetween('/', '/features'), 'forward')
  assert.equal(moveBetween('/features', '/blog'), 'forward')
  assert.equal(moveBetween('/blog', '/pro'), 'back')
  assert.equal(moveBetween('/about', '/'), 'back')
  assert.equal(moveBetween('/blog/a-post', '/download'), 'forward')
})

test('a page the bar does not have sits at its right end', () => {
  assert.equal(moveBetween('/download', '/privacy'), 'forward')
  assert.equal(moveBetween('/privacy', '/about'), 'back')
})

test('a section opens into its pages and closes back', () => {
  assert.equal(moveBetween('/blog', '/blog/a-post'), 'in')
  assert.equal(moveBetween('/blog/a-post', '/blog'), 'out')
  assert.equal(moveBetween('/blog/category/news', '/blog'), 'out')
  assert.equal(moveBetween('/blog/a-post', '/blog/another'), 'in')
})

test('the same page does not move', () => {
  assert.equal(moveBetween('/blog', '/blog'), undefined)
  assert.equal(moveBetween('/blog/', '/blog'), undefined)
})

test('a page change carries the page type and its move', () => {
  assert.deepEqual(typesBetween({ pathname: '/' }, { pathname: '/blog' }), ['page', 'forward'])
})

test('the same page with a new search does not move', () => {
  assert.equal(typesBetween({ pathname: '/contact' }, { pathname: '/contact' }), undefined)
})

/** What the head's script gives a change from one address to another: its types, or "skipped". */
function scriptTypes(from: string, to: string) {
  const handlers: Record<string, (event: unknown) => void> = {}
  const activation = {
    from: { url: `https://arakun.ai${from}` },
    entry: { url: `https://arakun.ai${to}` },
  }
  runInNewContext(PAGE_TRANSITION_SCRIPT, {
    URL,
    addEventListener: (name: string, handler: (event: unknown) => void) => {
      handlers[name] = handler
    },
    navigation: { activation },
    window: { navigation: { activation } },
  })
  const run = (name: string, event: object) => {
    const types = new Set<string>()
    let skipped = false
    const viewTransition = {
      types,
      skipTransition: () => {
        skipped = true
      },
    }
    handlers[name]?.({ ...event, viewTransition })
    return skipped ? 'skipped' : [...types]
  }
  return { old: run('pageswap', { activation }), fresh: run('pagereveal', {}) }
}

test("the head's script moves a page change as moveBetween says", () => {
  const paths = [
    '/',
    '/features',
    '/pro',
    '/blog',
    '/blog/a-post',
    '/blog/category/news',
    '/privacy',
  ]
  for (const from of paths) {
    for (const to of paths) {
      const expected = typesBetween({ pathname: from }, { pathname: to }) ?? 'skipped'
      assert.deepEqual(
        scriptTypes(from, to),
        { old: expected, fresh: expected },
        `${from} to ${to}`
      )
    }
  }
})

test("the head's script reads a path without its language", () => {
  assert.deepEqual(scriptTypes('/nl/features', '/nl/blog').fresh, ['page', 'forward'])
  assert.deepEqual(scriptTypes('/nl', '/es/blog/a-post').fresh, ['page', 'forward'])
  assert.equal(scriptTypes('/features', '/nl/features').fresh, 'skipped')
})
