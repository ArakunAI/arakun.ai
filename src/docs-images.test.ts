import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { docsImageSrcSet, sharedCaptures } from './docs-images.ts'

const root = new URL('../', import.meta.url)

test('a shared capture is the same file in the docs and on the site', () => {
  for (const name of sharedCaptures) {
    const docs = readFileSync(new URL(`docs/images/${name}.webp`, root))
    const site = readFileSync(new URL(`public/img/${name}.webp`, root))
    assert.ok(docs.equals(site), `docs/images/${name}.webp differs from public/img/${name}.webp`)
    for (const width of [720, 1440]) {
      assert.ok(existsSync(new URL(`public/img/${name}-${width}.webp`, root)))
    }
  }
})

test('only a shared capture gets a srcset', () => {
  assert.equal(
    docsImageSrcSet('/docs/images/app-dark.webp'),
    '/img/app-dark-720.webp 719w, /img/app-dark-1440.webp 1438w, /docs/images/app-dark.webp 2876w'
  )
  assert.equal(docsImageSrcSet('/docs/images/raccoon-dark.svg'), undefined)
  assert.equal(docsImageSrcSet('/docs/images/other.webp'), undefined)
})
