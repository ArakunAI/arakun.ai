const MANIFEST = /\.m3u8(?:$|[?#])/u
const STREAM_MANIFEST =
  /^(?<video>https:\/\/[^/]+\.cloudflarestream\.com\/[^/]+)\/manifest\/video\.m3u8/u

/** Whether `src` is an HLS manifest, which a plain `<video>` can't play in every browser. */
export const isHlsManifest = (src: string) => MANIFEST.test(src)

/**
 * Cloudflare Stream serves a still for every video next to its manifest, so a Stream
 * video needs no poster of its own. Its default is 360p, which looks soft on a sharp screen.
 */
export function streamPoster(src: string) {
  const video = STREAM_MANIFEST.exec(src)?.groups?.video
  return video ? `${video}/thumbnails/thumbnail.jpg?height=720` : undefined
}

/**
 * A playback time as the player shows it: `1:02`, or `1:02:05` past an hour. A video whose
 * length the browser doesn't know yet reports NaN or Infinity; that reads as `0:00`.
 */
export function formatTime(seconds: number) {
  const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = String(whole % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
