import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isHlsManifest, streamPoster } from './hls.ts'

const stream = 'https://customer-abc.cloudflarestream.com/12c86b400bc3b235a82769e69eeca9a0'

test('a Cloudflare Stream manifest gets its sharp still as the poster', () => {
  assert.equal(
    streamPoster(`${stream}/manifest/video.m3u8`),
    `${stream}/thumbnails/thumbnail.jpg?height=720`
  )
})

test('any other video gets no poster from Stream', () => {
  assert.equal(streamPoster('https://example.com/manifest/video.m3u8'), undefined)
  assert.equal(streamPoster(`${stream}/manifest/video.mpd`), undefined)
  assert.equal(streamPoster(`https://evil.example/?u=${stream}/manifest/video.m3u8`), undefined)
})

test('a manifest is an .m3u8 address, with or without a query', () => {
  assert.ok(isHlsManifest(`${stream}/manifest/video.m3u8`))
  assert.ok(isHlsManifest('https://example.com/live.m3u8?token=1'))
  assert.ok(isHlsManifest('/videos/demo.m3u8#t=10'))
})

test('a plain video file is not a manifest', () => {
  assert.equal(isHlsManifest('/videos/demo.mp4'), false)
  assert.equal(isHlsManifest('/videos/demo.m3u8.mp4'), false)
  assert.equal(isHlsManifest(''), false)
})
