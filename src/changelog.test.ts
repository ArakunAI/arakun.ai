import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paceOf } from './changelog.ts'
import type { Release } from './releases.ts'

const release = (publishedAt: string | null, prerelease = false) =>
  ({ publishedAt, prerelease }) as Release

test('the pace counts calendar days from the first release to the newest, both included', () => {
  const releases = [release('2026-12-22T08:00:00Z'), release('2026-11-14T20:00:00Z')]
  assert.deepEqual(paceOf(releases), { releases: 2, days: 39 })
})

test('the pace leaves out pre-releases', () => {
  const releases = [release('2026-12-02T08:00:00Z', true), release('2026-12-01T08:00:00Z')]
  assert.deepEqual(paceOf(releases), { releases: 1, days: 1 })
})

test('there is no pace without dates', () => {
  assert.equal(paceOf([release(null)]), null)
})
