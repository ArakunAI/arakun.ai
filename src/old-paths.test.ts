import assert from 'node:assert/strict'
import { test } from 'node:test'
import { movedToDocs } from './old-paths.ts'

test('the changelog and its Markdown are in the docs', () => {
  assert.equal(movedToDocs('/changelog'), '/docs/changelog')
  assert.equal(movedToDocs('/changelog/'), '/docs/changelog')
  assert.equal(movedToDocs('/changelog.md'), '/docs/changelog.md')
})

test('any other path stays', () => {
  for (const path of ['/', '/changelogs', '/changelog/v1', '/nl/changelog', '/docs/changelog']) {
    assert.equal(movedToDocs(path), undefined, path)
  }
})
