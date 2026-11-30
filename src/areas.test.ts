import assert from 'node:assert/strict'
import { test } from 'node:test'
import { categoryOf } from './areas.ts'
import { notes } from './release-notes.ts'

test('every area in release-notes.ts has a category', () => {
  const unmapped = new Set<string>()
  for (const note of Object.values(notes)) {
    for (const [area] of note.changes) {
      if (categoryOf(area) === 'other') {
        unmapped.add(area)
      }
    }
  }
  assert.deepEqual([...unmapped], [], 'Add these area names to `names` in src/areas.ts.')
})

test('names match whatever their case', () => {
  assert.equal(categoryOf('github'), 'github')
  assert.equal(categoryOf(' Phone page '), 'platforms')
  assert.equal(categoryOf('Something new'), 'other')
})
