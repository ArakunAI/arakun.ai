import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { DOWNLOAD_FILES } from './download-links.ts'
import {
  downloadLabel,
  downloadPath,
  installClient,
  isBot,
  isDownloadFile,
  isLocalHost,
  posthogVisitor,
  refererOf,
  releaseDownload,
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

test('the install client is named, never sent as the user agent', () => {
  assert.equal(installClient('curl/8.5.0'), 'curl')
  assert.equal(installClient('Wget/1.21.4'), 'wget')
  assert.equal(
    installClient(
      'Mozilla/5.0 (Windows NT 10.0; Microsoft Windows 10.0.22631; en-US) PowerShell/7.4.6'
    ),
    'powershell'
  )
  assert.equal(
    installClient(
      'Mozilla/5.0 (Windows NT; Windows NT 10.0; en-US) WindowsPowerShell/5.1.22621.4391'
    ),
    'powershell'
  )
  assert.equal(installClient('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Firefox/133.0'), 'browser')
  assert.equal(installClient('Go-http-client/1.1'), 'other')
  assert.equal(installClient(null), 'other')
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

test('a release asset maps to the file the site counts', () => {
  assert.deepEqual(releaseDownload('v0.34.0', 'arakun-v0.34.0-linux-x86_64.tar.gz'), {
    file: 'linux-x86_64',
    version: '0.34.0',
  })
  assert.deepEqual(releaseDownload('v0.34.0', 'arakun-server-v0.34.0-linux-arm64.tar.gz'), {
    file: 'server-linux-arm64',
    version: '0.34.0',
  })
  assert.deepEqual(releaseDownload('v0.34.0', 'arakun-v0.34.0-windows-x86_64.zip'), {
    file: 'windows-x86_64',
    version: '0.34.0',
  })
  // Nightly tags have no v.
  assert.deepEqual(
    releaseDownload(
      '0.9.1-nightly.202611201136',
      'arakun-0.9.1-nightly.202611201136-macos-arm64.dmg'
    ),
    { file: 'macos-arm64', version: '0.9.1-nightly.202611201136' }
  )
  // Unknown but safe: it still downloads, counted without a file.
  assert.deepEqual(releaseDownload('v0.34.0', 'arakun-v0.34.0-freebsd-x86_64.tar.gz'), {
    file: null,
    version: '0.34.0',
  })
  // Another version's file is not this release's download.
  assert.equal(releaseDownload('v0.34.0', 'arakun-v0.33.0-linux-x86_64.tar.gz')?.file, null)
  assert.equal(releaseDownload('..', 'x'), null)
  assert.equal(releaseDownload('v0.34.0', '../../evil'), null)
  assert.equal(releaseDownload('v0.34.0', '.hidden'), null)
})
