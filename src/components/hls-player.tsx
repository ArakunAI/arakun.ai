import type Hls from 'hls.js'
import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { formatTime, streamPoster } from '#/hls'
import { m } from '#/paraglide/messages'
import { RaccoonSvg } from './raccoon-art'

const HLS_TYPE = 'application/vnd.apple.mpegurl'
const SPEEDS = [1, 1.25, 1.5, 2]
/** How long the controls stay after the pointer stops, while the video plays. */
const CHROME_DELAY = 2600
const SEEK_STEP = 5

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

const captionTracks = (video: HTMLVideoElement) =>
  Array.from(video.textTracks).filter((t) => t.kind === 'subtitles' || t.kind === 'captions')

const ICONS = {
  play: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z',
  pause:
    'M7 4.5h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Zm7 0h3a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z',
  replay: 'M12 5V2.5L7.5 6 12 9.5V7a5.5 5.5 0 1 1-5.5 5.5h-2A7.5 7.5 0 1 0 12 5Z',
  volume:
    'M4 9.5h3.2L11.4 6a.6.6 0 0 1 1 .46v11.08a.6.6 0 0 1-1 .46L7.2 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Zm11.3-1.8a6 6 0 0 1 0 8.6l-1.4-1.42a4 4 0 0 0 0-5.76l1.4-1.42Zm2.9-2.9a10 10 0 0 1 0 14.4l-1.42-1.42a8 8 0 0 0 0-11.56l1.42-1.42Z',
  muted:
    'M4 9.5h3.2L11.4 6a.6.6 0 0 1 1 .46v11.08a.6.6 0 0 1-1 .46L7.2 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Zm11.1-.6L17 10.8l1.9-1.9 1.4 1.4-1.9 1.9 1.9 1.9-1.4 1.4-1.9-1.9-1.9 1.9-1.4-1.4 1.9-1.9-1.9-1.9 1.4-1.4Z',
  captions:
    'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5ZM5 7v10h14V7H5Zm2 3h10v2H7v-2Zm0 3h6v2H7v-2Zm8 0h2v2h-2v-2Z',
  pip: 'M4.5 4h15A1.5 1.5 0 0 1 21 5.5V11h-2V6H5v12h6v2H4.5A1.5 1.5 0 0 1 3 18.5v-13A1.5 1.5 0 0 1 4.5 4Zm9 9h7a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Z',
  expand: 'M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z',
  shrink: 'M8 4h2v6H4V8h4V4Zm6 0h2v4h4v2h-6V4ZM4 14h6v6H8v-4H4v-2Zm10 0h6v2h-4v4h-2v-6Z',
} as const

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={ICONS[name]} />
    </svg>
  )
}

/**
 * The mascot on the video, watching it load. Not `RaccoonSpot`: that is a `<div>`, which
 * can't sit in the start button.
 */
function Watcher() {
  return (
    <span aria-hidden="true" className="hls-watcher">
      <span className="rk rk-spot" data-mood="awake">
        <RaccoonSvg />
      </span>
    </span>
  )
}

interface Media {
  buffered: number
  captions: 'none' | 'off' | 'on'
  current: number
  duration: number
  ended: boolean
  muted: boolean
  paused: boolean
  rate: number
  volume: number
  waiting: boolean
}

const START: Media = {
  buffered: 0,
  captions: 'none',
  current: 0,
  duration: 0,
  ended: false,
  muted: false,
  paused: true,
  rate: 1,
  volume: 1,
  waiting: false,
}

/** How far the video has loaded past where it plays now. */
function bufferedAhead(video: HTMLVideoElement) {
  const { buffered, currentTime } = video
  let ahead = 0
  for (let i = 0; i < buffered.length; i += 1) {
    if (buffered.start(i) <= currentTime + 0.5) {
      ahead = Math.max(ahead, buffered.end(i))
    }
  }
  return ahead
}

function captionState(video: HTMLVideoElement): Media['captions'] {
  const tracks = captionTracks(video)
  if (tracks.length === 0) {
    return 'none'
  }
  return tracks.some((t) => t.mode === 'showing') ? 'on' : 'off'
}

function read(video: HTMLVideoElement): Omit<Media, 'waiting'> {
  return {
    buffered: bufferedAhead(video),
    captions: captionState(video),
    current: video.currentTime,
    duration: Number.isFinite(video.duration) ? video.duration : 0,
    ended: video.ended,
    muted: video.muted || video.volume === 0,
    paused: video.paused,
    rate: video.playbackRate,
    volume: video.volume,
  }
}

/* What each control does to the video. The buttons and the keys share them. */

function togglePlay(video: HTMLVideoElement) {
  if (video.paused || video.ended) {
    video.play().catch(() => undefined)
  } else {
    video.pause()
  }
}

function seekBy(video: HTMLVideoElement, seconds: number) {
  seekTo(video, video.currentTime + seconds)
}

function seekTo(video: HTMLVideoElement, seconds: number) {
  if (Number.isFinite(video.duration)) {
    video.currentTime = Math.min(Math.max(seconds, 0), video.duration)
  }
}

function toggleMute(video: HTMLVideoElement) {
  if (video.muted || video.volume === 0) {
    video.muted = false
    // Unmuting at volume zero would change nothing the reader can hear.
    video.volume = video.volume === 0 ? 0.6 : video.volume
  } else {
    video.muted = true
  }
}

function setVolume(video: HTMLVideoElement, value: number) {
  video.volume = value
  video.muted = value === 0
}

function cycleSpeed(video: HTMLVideoElement) {
  video.playbackRate = SPEEDS[(SPEEDS.indexOf(video.playbackRate) + 1) % SPEEDS.length] ?? 1
}

function toggleCaptions(video: HTMLVideoElement) {
  const tracks = captionTracks(video)
  const on = tracks.some((t) => t.mode === 'showing')
  tracks.forEach((t, i) => {
    // Showing every track at once would stack the languages; the first is the video's own.
    t.mode = !on && i === 0 ? 'showing' : 'disabled'
  })
}

function toggleFullscreen(frame: HTMLElement, video: HTMLVideoElement) {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => undefined)
  } else if (frame.requestFullscreen) {
    frame.requestFullscreen().catch(() => undefined)
  } else {
    // iPhone Safari can only make the video itself fill the screen.
    ;(video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.()
  }
}

function togglePip(video: HTMLVideoElement) {
  // Another player on the page may hold the window; pressing this one moves it here.
  if (document.pictureInPictureElement === video) {
    document.exitPictureInPicture().catch(() => undefined)
  } else {
    video.requestPictureInPicture().catch(() => undefined)
  }
}

/** The keys YouTube taught everyone, so the reader needs no list of them. */
const KEYS: Record<string, (video: HTMLVideoElement, frame: HTMLElement) => void> = {
  ' ': togglePlay,
  k: togglePlay,
  ArrowLeft: (video) => seekBy(video, -SEEK_STEP),
  ArrowRight: (video) => seekBy(video, SEEK_STEP),
  j: (video) => seekBy(video, -SEEK_STEP * 2),
  l: (video) => seekBy(video, SEEK_STEP * 2),
  m: toggleMute,
  f: (video, frame) => toggleFullscreen(frame, video),
  c: toggleCaptions,
}

/** The key to leave alone, because the focused control already does something with it. */
function ownsKey(target: HTMLElement, key: string) {
  if (key === ' ' || key === 'Enter') {
    // A slider does nothing with Space, so Space still plays and pauses there.
    return target.tagName === 'BUTTON'
  }
  return key.startsWith('Arrow') && target.classList.contains('hls-volume-range')
}

const NOTES = {
  idle: m.video_idle,
  loading: m.video_loading,
  failed: m.video_failed,
}

function StartButton({
  state,
  title,
  onStart,
}: {
  onStart: () => void
  state: keyof typeof NOTES
  title: string
}) {
  return (
    <button
      aria-busy={state === 'loading'}
      aria-label={m.video_play_title({ title })}
      className="hls-player-start"
      onClick={onStart}
      type="button"
    >
      <span className="hls-player-play">
        {state === 'loading' ? <Watcher /> : <Icon name="play" />}
      </span>
      <span className="hls-player-meta">
        <span className="hls-player-title">{title}</span>
        <span className="hls-player-note">{NOTES[state]()}</span>
      </span>
    </button>
  )
}

function Scrubber({
  media,
  onSeek,
  onHover,
}: {
  media: Media
  onHover: (hovering: boolean) => void
  onSeek: (seconds: number) => void
}) {
  const [hover, setHover] = useState<number | undefined>(undefined)
  const { current, duration } = media
  const played = duration > 0 ? current / duration : 0
  const buffered = duration > 0 ? Math.min(media.buffered / duration, 1) : 0

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setHover(Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1))
    onHover(true)
  }
  const onLeave = () => {
    setHover(undefined)
    onHover(false)
  }

  return (
    <div
      className="hls-scrub"
      onPointerLeave={onLeave}
      onPointerMove={onMove}
      style={{ '--played': played, '--buffered': buffered, '--hover': hover ?? 0 } as CSSProperties}
    >
      <span aria-hidden="true" className="hls-scrub-track">
        <span className="hls-scrub-buffered" />
        <span className="hls-scrub-played" />
      </span>
      {hover !== undefined && duration > 0 ? (
        <span aria-hidden="true" className="hls-scrub-tip">
          {formatTime(hover * duration)}
        </span>
      ) : null}
      <input
        aria-label={m.video_seek()}
        aria-valuetext={m.video_position({
          current: formatTime(current),
          duration: formatTime(duration),
        })}
        className="hls-scrub-range"
        max={duration}
        min={0}
        onChange={(event) => onSeek(Number(event.currentTarget.value))}
        step="any"
        type="range"
        value={current}
      />
    </div>
  )
}

function Controls({
  media,
  full,
  pipSupported,
  run,
  onHover,
  toggleRef,
}: {
  full: boolean
  media: Media
  onHover: (hovering: boolean) => void
  pipSupported: boolean
  run: (action: (video: HTMLVideoElement, frame: HTMLElement) => void) => void
  toggleRef: RefObject<HTMLButtonElement | null>
}) {
  let toggle: { icon: keyof typeof ICONS; label: string } = {
    icon: 'pause',
    label: m.video_pause(),
  }
  if (media.ended) {
    toggle = { icon: 'replay', label: m.video_replay() }
  } else if (media.paused) {
    toggle = { icon: 'play', label: m.video_play() }
  }
  const level = media.muted ? 0 : media.volume

  return (
    <div className="hls-controls">
      <Scrubber
        media={media}
        onHover={onHover}
        onSeek={(seconds) => run((video) => seekTo(video, seconds))}
      />
      <div className="hls-bar">
        <button
          aria-label={toggle.label}
          className="hls-button"
          onClick={() => run(togglePlay)}
          ref={toggleRef}
          type="button"
        >
          <Icon name={toggle.icon} />
        </button>
        <div className="hls-volume">
          <button
            aria-label={media.muted ? m.video_unmute() : m.video_mute()}
            className="hls-button"
            onClick={() => run(toggleMute)}
            type="button"
          >
            <Icon name={media.muted ? 'muted' : 'volume'} />
          </button>
          <input
            aria-label={m.video_volume()}
            aria-valuetext={`${Math.round(level * 100)}%`}
            className="hls-volume-range"
            max={1}
            min={0}
            onChange={(event) => {
              const value = Number(event.currentTarget.value)
              run((video) => setVolume(video, value))
            }}
            step={0.05}
            style={{ '--level': level } as CSSProperties}
            type="range"
            value={level}
          />
        </div>
        <span className="hls-time">
          {formatTime(media.current)}
          <span className="hls-time-total"> / {formatTime(media.duration)}</span>
        </span>
        <span className="hls-bar-gap" />
        <button
          aria-label={m.video_speed({ rate: media.rate })}
          className="hls-button hls-speed"
          onClick={() => run(cycleSpeed)}
          type="button"
        >
          {media.rate}×
        </button>
        {media.captions === 'none' ? null : (
          <button
            aria-label={m.video_captions()}
            aria-pressed={media.captions === 'on'}
            className="hls-button"
            onClick={() => run(toggleCaptions)}
            type="button"
          >
            <Icon name="captions" />
          </button>
        )}
        {pipSupported ? (
          <button
            aria-label={m.video_pip()}
            className="hls-button hls-pip"
            onClick={() => run(togglePip)}
            type="button"
          >
            <Icon name="pip" />
          </button>
        ) : null}
        <button
          aria-label={full ? m.video_full_exit() : m.video_full()}
          className="hls-button"
          onClick={() => run((video, frame) => toggleFullscreen(frame, video))}
          type="button"
        >
          <Icon name={full ? 'shrink' : 'expand'} />
        </button>
      </div>
    </div>
  )
}

/**
 * A video streamed over HLS, in the site's own player:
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
  const [media, setMedia] = useState<Media>(START)
  const [awake, setAwake] = useState(true)
  const [scrubbing, setScrubbing] = useState(false)
  const [full, setFull] = useState(false)
  const [pip, setPip] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const toggleButton = useRef<HTMLButtonElement>(null)
  const hls = useRef<Hls | undefined>(undefined)
  const mounted = useRef<boolean>(true)
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const touch = useRef<boolean>(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(idle.current)
      hls.current?.destroy()
      hls.current = undefined
    }
  }, [])

  useEffect(() => {
    setPip(document.pictureInPictureEnabled === true)
    const onFullscreen = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => document.removeEventListener('fullscreenchange', onFullscreen)
  }, [])

  const sync = useCallback(() => {
    const element = video.current
    if (element) {
      setMedia((current) => ({ ...current, ...read(element) }))
    }
  }, [])
  const setWaiting = (waiting: boolean) => setMedia((current) => ({ ...current, waiting }))

  // Captions arrive with the manifest, after the video starts.
  useEffect(() => {
    const tracks = video.current?.textTracks
    if (state !== 'playing' || !tracks) {
      return
    }
    tracks.addEventListener('addtrack', sync)
    tracks.addEventListener('change', sync)
    return () => {
      tracks.removeEventListener('addtrack', sync)
      tracks.removeEventListener('change', sync)
    }
  }, [state, sync])

  // The button the reader pressed goes away, so focus moves to the one that pauses.
  useEffect(() => {
    if (state === 'playing') {
      toggleButton.current?.focus({ preventScroll: true })
    }
  }, [state])

  // The controls step aside while the video plays and the pointer rests.
  const wake = useCallback(() => {
    setAwake(true)
    clearTimeout(idle.current)
    idle.current = setTimeout(() => setAwake(false), CHROME_DELAY)
  }, [])

  const run = (action: (video: HTMLVideoElement, frame: HTMLElement) => void) => {
    if (video.current && frame.current) {
      action(video.current, frame.current)
      wake()
    }
  }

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
      wake()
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

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const action = KEYS[event.key]
    if (
      state !== 'playing' ||
      !action ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      ownsKey(event.target as HTMLElement, event.key)
    ) {
      return
    }
    event.preventDefault()
    run(action)
  }

  const playing = state === 'playing'
  const shown = !playing || awake || scrubbing || media.paused
  // A touch screen has no hover, so a tap on hidden controls brings them back instead of pausing.
  const onVideoClick = () => {
    if (touch.current && !shown) {
      wake()
    } else {
      run(togglePlay)
    }
  }

  return (
    <figure className="hls-player" data-state={state}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the keys are shortcuts; every one has a button in the controls too. */}
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above, once the frame takes focus. */}
      <div
        className="hls-player-frame"
        data-chrome={shown ? 'shown' : 'hidden'}
        data-full={full}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          touch.current = event.pointerType !== 'mouse'
        }}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setAwake(false)}
        onPointerMove={playing ? wake : undefined}
        ref={frame}
        style={{ aspectRatio: full ? undefined : ratio }}
        tabIndex={playing ? -1 : undefined}
      >
        {/* biome-ignore lint/a11y/useMediaCaption: captions come in the HLS manifest, and the player shows them. */}
        <video
          aria-label={title}
          className="hls-player-video"
          onClick={playing ? onVideoClick : undefined}
          onDoubleClick={playing ? () => run((v, f) => toggleFullscreen(f, v)) : undefined}
          onDurationChange={sync}
          onEnded={sync}
          onError={() => playing && setState('failed')}
          onLoadedMetadata={sync}
          onPause={sync}
          onPlay={sync}
          onPlaying={() => setWaiting(false)}
          onProgress={sync}
          onRateChange={sync}
          onSeeked={() => setWaiting(false)}
          onTimeUpdate={sync}
          onVolumeChange={sync}
          onWaiting={() => setWaiting(true)}
          playsInline
          poster={poster}
          preload="none"
          ref={video}
        />
        {playing ? (
          <>
            {media.waiting && !media.paused ? <Watcher /> : null}
            <Controls
              full={full}
              media={media}
              onHover={setScrubbing}
              pipSupported={pip}
              run={run}
              toggleRef={toggleButton}
            />
          </>
        ) : (
          <StartButton onStart={start} state={state} title={title} />
        )}
      </div>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}
