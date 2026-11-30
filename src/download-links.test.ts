import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DOWNLOAD_FILES } from './download-links.ts'
import {
  downloadLabel,
  downloadPath,
  isBot,
  isDownloadFile,
  isLocalHost,
  posthogVisitor,
  refererOf,
  sectionFrom,
} from './download-links.ts'

test('every download link names a file the /dl route knows', () => {
  for (const platform of ['Linux', 'Linux arm64', 'Windows', 'macOS'] as const) {
    const file = downloadPath({ platform }).replace('/dl/', '')
    assert.ok(isDownloadFile(file), file)
    assert.equal(downloadLabel(file as keyof typeof DOWNLOAD_FILES), platform)
  }
  assert.equal(downloadPath({ server: 'arm64' }), '/dl/server-linux-arm64')
  assert.equal(downloadLabel('server-linux-x86_64'), 'Server x86_64')
  assert.equal(isDownloadFile('toString'), false)
  assert.equal(isDownloadFile('../install'), false)
})

test('only a data-section name passes as the section', () => {
  assert.equal(sectionFrom('hero'), 'hero')
  assert.equal(sectionFrom('install-lines'), 'install-lines')
  assert.equal(sectionFrom(null), null)
  assert.equal(sectionFrom('<script>'), null)
  assert.equal(sectionFrom('a'.repeat(41)), null)
})

test('our own page is kept as a path, another site only as its host', () => {
  const origin = 'https://arakun.dev'
  assert.deepEqual(refererOf('https://arakun.dev/download?x=1', origin), {
    page: '/download',
    referrerHost: null,
  })
  assert.deepEqual(refererOf('https://github.com/ArakunHQ/arakun?tab=readme', origin), {
    page: null,
    referrerHost: 'github.com',
  })
  assert.deepEqual(refererOf('not a url', origin), { page: null, referrerHost: null })
  assert.deepEqual(refererOf(null, origin), { page: null, referrerHost: null })
})

test('crawlers are not downloads, browsers and curl are', () => {
  assert.equal(
    isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
    true
  )
  assert.equal(isBot('Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)'), true)
  assert.equal(isBot('facebookexternalhit/1.1'), true)
  assert.equal(
    isBot('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'),
    false
  )
  assert.equal(isBot('curl/8.5.0'), false)
  assert.equal(isBot(null), false)
})

test('local hosts are told apart from the site', () => {
  assert.equal(isLocalHost('localhost'), true)
  assert.equal(isLocalHost('127.0.0.1'), true)
  assert.equal(isLocalHost('mild-swan.localhost'), true)
  assert.equal(isLocalHost('arakun.dev'), false)
  assert.equal(isLocalHost('demo.arakun.dev'), false)
})

test("the visitor comes from posthog-js' cookie, only when it is there", () => {
  const token = 'phc_test'
  const value = encodeURIComponent(
    JSON.stringify({
      distinct_id: 'abc-123',
      $sesid: [1_700_000_000_000, 'sess-9', 1_700_000_000_000],
    })
  )
  assert.deepEqual(posthogVisitor(`theme=dark; ph_${token}_posthog=${value}; other=1`, token), {
    distinctId: 'abc-123',
    sessionId: 'sess-9',
  })
  assert.deepEqual(posthogVisitor('theme=dark', token), {})
  assert.deepEqual(posthogVisitor(null, token), {})
  assert.deepEqual(posthogVisitor(`ph_${token}_posthog=%7Bbroken`, token), {})
  assert.deepEqual(posthogVisitor(`ph_${token}_posthog=${value}`, ''), {})
})
