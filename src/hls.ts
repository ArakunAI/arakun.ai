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
