import assert from 'node:assert/strict'
import { test } from 'node:test'
import { moveBetween } from './view-transition.ts'

test('sections move in the order of the top bar', () => {
  assert.equal(moveBetween('/', '/features'), 'forward')
  assert.equal(moveBetween('/features', '/blog'), 'forward')
  assert.equal(moveBetween('/changelog', '/pro'), 'back')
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

test('docs pages have their own move', () => {
  assert.equal(moveBetween('/docs', '/docs/install'), 'docs')
  assert.equal(moveBetween('/docs/install', '/docs/agents/claude'), 'docs')
  assert.equal(moveBetween('/docs/install', '/blog'), 'back')
})

test('the same page does not move', () => {
  assert.equal(moveBetween('/blog', '/blog'), undefined)
  assert.equal(moveBetween('/blog/', '/blog'), undefined)
})
