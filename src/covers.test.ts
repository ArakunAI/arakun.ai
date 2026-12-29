import assert from 'node:assert/strict'
import { test } from 'node:test'
import { barShare, coverNames, coverOf, covers } from './covers.ts'

test('coverOf finds a cover by name and nothing else', () => {
  assert.equal(coverOf('benchmark'), covers.benchmark)
  assert.equal(coverOf(undefined), undefined)
  assert.equal(coverOf('nope'), undefined)
  // A name from frontmatter must not reach the object's prototype.
  assert.equal(coverOf('toString'), undefined)
  assert.deepEqual(coverNames.sort(), [
    'architecture',
    'benchmark',
    'demo-day',
    'keychain',
    'review-diffs',
    'swarm',
    'telemetry',
  ])
})

test('barShare scales bars to the longest, with a floor so a tiny one still shows', () => {
  const bars = [
    { name: 'a', label: '1', value: 1 },
    { name: 'b', label: '50', value: 50 },
    { name: 'c', label: '100', value: 100 },
  ]
  assert.equal(barShare(bars[2], bars), 1)
  assert.equal(barShare(bars[1], bars), 0.5)
  assert.equal(barShare(bars[0], bars), 0.03)
})

test('every bar chart leads with a positive value and a player stays between 0 and 1', () => {
  for (const cover of Object.values(covers)) {
    if (cover.template === 'bars') {
      for (const chart of cover.charts) {
        assert.ok(
          chart.bars.every((bar) => bar.value > 0),
          chart.title
        )
      }
    }
    if (cover.template === 'player') {
      assert.ok(cover.progress >= 0 && cover.progress <= 1)
    }
  }
})
