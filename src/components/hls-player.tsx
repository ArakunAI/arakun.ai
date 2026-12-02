import type Hls from 'hls.js'
import { useEffect, useRef, useState } from 'react'
import { streamPoster } from '#/hls'

const HLS_TYPE = 'application/vnd.apple.mpegurl'

/**
 * Starts the stream in `video`. Safari and recent Chrome play HLS themselves; the other
 * browsers get hls.js, which loads only now, so a page with a player that no one plays
 * doesn't pay for it.
 */
async function attach(
  video: HTMLVideoElement,
  src: string,
  onFail: () => void,
  stillWanted: () => boolean
) {
  if (video.canPlayType(HLS_TYPE)) {
    video.src = src
    return
  }
  // Only a click calls this, so the Worker never needs hls.js; the guard keeps it out of its bundle.
  if (import.meta.env.SSR) {
    return
  }
  const { default: HlsJs } = await import('hls.js')
  if (!stillWanted()) {
    return
  }
  if (!HlsJs.isSupported()) {
    throw new Error('This browser cannot play HLS')
  }
  // Without the cap, a small player still fetches the 1080p stream.
  const hls = new HlsJs({ capLevelToPlayerSize: true })
  hls.on(HlsJs.Events.ERROR, (_event, data) => {
    if (data.fatal) {
      hls.destroy()
      onFail()
    }
  })
  hls.loadSource(src)
  hls.attachMedia(video)
  return hls
}

/**
 * A video streamed over HLS, with sound and the browser's own controls:
 * `<HlsPlayer src="https://…/video.m3u8" title="…" />`.
 * Nothing streams until the reader presses play. A Cloudflare Stream video gets its poster
 * from Stream; any other source should pass `poster`.
 */
export function HlsPlayer({
  src,
  title,
  poster = streamPoster(src),
  caption,
  ratio = '16 / 9',
}: {
  caption?: string
  /** An image shown before the video plays. */
  poster?: string
  /** The video's width to its height, as CSS writes it. */
  ratio?: string
  /** The HLS manifest, ending in .m3u8. */
  src: string
  /** What the video is, for screen readers and the play button. */
  title: string
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'failed'>('idle')
  const video = useRef<HTMLVideoElement>(null)
  const hls = useRef<Hls | undefined>(undefined)
  const mounted = useRef<boolean>(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      hls.current?.destroy()
      hls.current = undefined
    }
  }, [])
  // The button the reader pressed goes away, so focus moves to the video and its controls.
  useEffect(() => {
    if (state === 'playing') {
      video.current?.focus()
    }
  }, [state])

  const start = async () => {
    const element = video.current
    if (!element || state === 'loading') {
      return
    }
    setState('loading')
    const fail = () => setState('failed')
    try {
      hls.current?.destroy()
      const attached = await attach(element, src, fail, () => mounted.current)
      // The reader may leave the page while hls.js loads. Then nothing may keep streaming,
      // or start the sound, on a video no one can see.
      if (!mounted.current) {
        attached?.destroy()
        element.removeAttribute('src')
        return
      }
      hls.current = attached
      setState('playing')
      // The click that started this may have expired while hls.js loaded. Then the
      // browser blocks play(), and the reader presses play in the controls instead.
      await element.play().catch((error: Error) => {
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
          throw error
        }
      })
    } catch {
      fail()
    }
  }

  return (
    <figure className="hls-player" data-state={state}>
      <div className="hls-player-frame" style={{ aspectRatio: ratio }}>
        {/* biome-ignore lint/a11y/useMediaCaption: captions come in the HLS manifest, and the browser or hls.js shows them. */}
        <video
          aria-label={title}
          className="hls-player-video"
          controls={state === 'playing'}
          onError={() => state === 'playing' && setState('failed')}
          playsInline
          poster={poster}
          preload="none"
          ref={video}
        />
        {state === 'playing' ? null : (
          <button
            aria-busy={state === 'loading'}
            aria-label={`Play the video: ${title}`}
            className="hls-player-start"
            onClick={start}
            type="button"
          >
            <span className="hls-player-play">
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
              </svg>
            </span>
            <span className="hls-player-label">
              {state === 'loading' ? 'Loading the video…' : 'Play the video'}
            </span>
            {state === 'failed' ? (
              <span className="hls-player-note">The video did not load. Press to try again.</span>
            ) : null}
          </button>
        )}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}
