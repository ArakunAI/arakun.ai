import assert from 'node:assert/strict'
import { test } from 'node:test'
import { titleFrom } from './release-title.ts'

test('a release is named by the heading at the top of its notes', () => {
  assert.equal(titleFrom('## Smoother drawing.\n\n- **App:** It is smooth.'), 'Smoother drawing')
  assert.equal(
    titleFrom('<!--\nHow to write it\n-->\n\n## The `arakun` command\r\n'),
    'The arakun command'
  )
})

test('notes without a written title have none', () => {
  assert.equal(titleFrom("## What's Changed\n- a pull request"), null)
  assert.equal(titleFrom('**Full Changelog**: https://github.com/a/b/commits/v1\n\n## Later'), null)
  assert.equal(titleFrom('<!-- never closed\n## Hidden'), null)
  assert.equal(titleFrom(''), null)
})
