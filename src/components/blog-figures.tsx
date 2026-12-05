import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { Children, isValidElement, useEffect, useId, useRef, useState } from 'react'
import type { AgentId, SessionStatus, WindowSession } from '#/components/app-window'
import { AppWindow, Beacon, Prompt, ToolRow, WorkedFor, WorkGroup } from '#/components/app-window'
import { RaccoonSvg } from '#/components/raccoon-art'
import { order, useReveal } from '#/components/use-reveal'
import { m } from '#/paraglide/messages'

// Figures a post can use to show the app at work. Each has a plain Markdown form in
// vite/blog.ts, and each reads right without JavaScript and with reduced motion: the
// server renders the finished scene, and useReveal only plays it for those who allow motion.

/** A caption under a figure: a bold title, then a muted line. */
function Caption({ title, caption }: { caption?: string; title?: string }) {
  if (!(title || caption)) {
    return null
  }
  return (
    <figcaption className="fig-caption">
      {title ? <span className="fig-title">{title}</span> : null}
      {caption ? <span className="fig-sub">{caption}</span> : null}
    </figcaption>
  )
}

type Breakout = 'wide' | 'full'

export interface MockStep {
  /** Lines added, shown in green, as the app's row does. */
  add?: number
  /** Lines removed, shown in red. */
  del?: number
  /** Only for the post's Markdown form: the app's row shows no result. */
  note?: string
  /** What the agent did, as the app words it: "Read", "Write", "Edit", "Ran", "Start", "Browse". */
  verb: string
  /** The file or command. */
  what: string
}

export interface MockSession {
  agent: string
  state: 'work' | 'need' | 'done'
  title: string
}

const AGENTS: Record<string, AgentId> = {
  'Claude Code': 'claude',
  Codex: 'codex',
  OpenCode: 'opencode',
}

const STATUS: Record<MockSession['state'], SessionStatus> = {
  work: 'work',
  need: 'need',
  done: 'idle',
}

/** Worktree names as the app makes them, for the other sessions' branches. */
const WORKTREES = ['quiet-heron', 'slow-lynx', 'calm-finch']

/** How long each step waits after the one before, in ms. */
const STEP_GAP = 450

/** The rows the app shows a file in a chip for. */
const FILE_VERBS = new Set(['Read', 'Write', 'Edit'])

/**
 * The Arakun window (app-window.tsx) running one session: the prompt, then the agent's
 * steps one by one as the app shows them. With `notify`, the turn then settles and the
 * Dynamic Island says the agent finished; without, it is still at work. It plays once as
 * it scrolls into view. Show only what the app really does.
 *
 * `<AppMock title="Rate limit POST /shorten" agent="Claude Code" worktree="env/brave-otter"
 *   ask="…" steps={[{ verb: "Write", what: "src/rateLimit.ts", add: 27 }]} notify="…" />`
 */
export function AppMock({
  title,
  agent,
  worktree,
  ask,
  steps,
  sessions = [],
  notify,
  caption,
  breakout,
}: {
  agent: string
  ask: string
  breakout?: Breakout
  caption?: string
  /** The line under "<agent> finished" on the Dynamic Island's card, once the agent is done. */
  notify?: string
  /** Other sessions in the sidebar, below this one. */
  sessions?: MockSession[]
  steps: MockStep[]
  title: string
  worktree: string
}) {
  const ref = useReveal<HTMLElement>()
  // The server renders the end; while the steps play, the session is still at work.
  const [live, setLive] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!(el && notify)) {
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const watch = new MutationObserver(() => {
      const { enter } = el.dataset
      if (enter === 'armed') {
        setLive(true)
      } else if (enter === 'play') {
        clearTimeout(timer)
        timer = setTimeout(() => setLive(false), steps.length * STEP_GAP + 300)
      }
    })
    watch.observe(el, { attributeFilter: ['data-enter'] })
    return () => {
      watch.disconnect()
      clearTimeout(timer)
    }
  }, [ref, notify, steps.length])

  // A scene can repeat a step, such as two test runs, so a repeat gets its count in the key.
  const seen = new Map<string, number>()
  const keys = steps.map((step) => {
    const line = `${step.verb} ${step.what}`
    const count = (seen.get(line) ?? 0) + 1
    seen.set(line, count)
    return `${line} ${count}`
  })
  const added = steps.reduce((n, s) => n + (s.add ?? 0), 0)
  const removed = steps.reduce((n, s) => n + (s.del ?? 0), 0)
  const finished = Boolean(notify) && !live
  const me = AGENTS[agent] ?? 'claude'
  const project = worktree.split('/').pop() ?? worktree
  const list: WindowSession[] = [
    {
      id: 'open',
      agent: me,
      title,
      branch: 'main',
      status: finished ? 'idle' : 'work',
      age: 'now',
      added,
      removed,
    },
    ...sessions.map(
      (s, i): WindowSession => ({
        id: `s${i}`,
        agent: AGENTS[s.agent] ?? 'claude',
        title: s.title,
        branch: WORKTREES[i % WORKTREES.length],
        status: STATUS[s.state],
        age: `${i + 2}m`,
        added: 0,
        removed: 0,
      })
    ),
  ]
  const rows = steps.map((step, i) => (
    <div className="mock-step" key={keys[i]} style={order(i)}>
      <ToolRow
        added={step.add}
        file={FILE_VERBS.has(step.verb)}
        removed={step.del}
        verb={step.verb}
        what={step.what}
      />
    </div>
  ))
  const files = steps.filter((s) => s.verb === 'Write' || s.verb === 'Edit').length
  const done = { '--done': `${steps.length * STEP_GAP}ms` } as CSSProperties
  return (
    <figure className="mock-fig" data-breakout={breakout} ref={ref} style={done}>
      <div
        aria-label={`${agent} in ${worktree}: ${title}. ${steps.length} steps${notify ? `, then: ${agent} finished. ${notify}` : ''}.`}
        className="mock"
        role="img"
      >
        <AppWindow agent={me} files={files} open="open" project={project} sessions={list}>
          <Prompt>{ask}</Prompt>
          {finished ? (
            <WorkedFor added={added} agent={me} files={files} open removed={removed} time="52s" />
          ) : (
            <Beacon agent={me} time={`${steps.length * 6 + 4}s`} />
          )}
          <WorkGroup steps={steps}>{rows}</WorkGroup>
        </AppWindow>
        {/* Hangs from the window's top edge, as the island hangs from the screen's. */}
        {notify ? (
          <div aria-hidden="true" className="mock-island">
            <span className="mock-island-rk">
              <RaccoonSvg />
            </span>
            <span className="mock-island-t">
              <b>{agent} finished</b>
              <span>{notify}</span>
            </span>
          </div>
        ) : null}
      </div>
      <Caption caption={caption} />
    </figure>
  )
}

export interface TerminalLine {
  /** A command, typed after a "$" prompt. */
  cmd?: string
  /** What the command printed. New lines are kept. */
  out?: string
}

/** How long one character takes to type, and the pause after a command, in ms. */
const TYPE_MS = 28
const AFTER_CMD = 240
const AFTER_OUT = 160

/**
 * A terminal that types its commands and prints their output, once, as it scrolls into
 * view: `<Terminal title="zsh" lines={[{ cmd: "arakun --version" }, { out: "arakun 0.18.1" }]} />`.
 */
export function Terminal({
  title,
  lines,
  caption,
  breakout,
}: {
  breakout?: Breakout
  caption?: string
  lines: TerminalLine[]
  title?: string
}) {
  const ref = useReveal<HTMLElement>()
  // Each line starts when the one before it is done, so the timings are worked out here.
  let at = 0
  const timed = lines.map((line) => {
    const start = at
    if (line.cmd) {
      at += line.cmd.length * TYPE_MS + AFTER_CMD
    } else {
      at += AFTER_OUT
    }
    return { line, start }
  })
  return (
    <figure className="tty-fig" data-breakout={breakout} ref={ref}>
      <div className="tty">
        <div aria-hidden="true" className="tty-bar">
          <i />
          <i />
          <i />
          {title ? <span>{title}</span> : null}
        </div>
        <pre className="tty-body">
          {timed.map(({ line, start }) =>
            line.cmd ? (
              <span
                className="tty-cmd"
                key={`cmd-${start}`}
                style={
                  {
                    '--at': `${start}ms`,
                    '--chars': line.cmd.length,
                    '--for': `${line.cmd.length * TYPE_MS}ms`,
                  } as CSSProperties
                }
              >
                <span aria-hidden="true" className="tty-prompt">
                  {'$ '}
                </span>
                <span className="tty-typed">{line.cmd}</span>
                {'\n'}
              </span>
            ) : (
              <span
                className="tty-out"
                key={`out-${start}`}
                style={{ '--at': `${start}ms` } as CSSProperties}
              >
                {line.out}
                {'\n'}
              </span>
            )
          )}
        </pre>
      </div>
      <Caption caption={caption} />
    </figure>
  )
}

/**
 * Two images of the same size, compared with a slider: `<BeforeAfter before="…" after="…"
 * beforeLabel="Light" afterLabel="Dark" alt="…" width={1440} height={900} />`. The slider
 * is a range input, so it works with the keyboard and a screen reader as well as a pointer.
 */
export function BeforeAfter({
  before,
  after,
  beforeLabel = m.blog_before(),
  afterLabel = m.blog_after(),
  alt,
  width,
  height,
  caption,
  breakout,
}: {
  after: string
  afterLabel?: string
  /** What both images show; each label is added to it. */
  alt: string
  before: string
  beforeLabel?: string
  breakout?: Breakout
  caption?: string
  height: number
  width: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <figure className="ba-fig" data-breakout={breakout}>
      <div className="ba" ref={ref} style={{ '--pos': '50%' } as CSSProperties}>
        <img
          alt={`${alt} (${beforeLabel})`}
          decoding="async"
          height={height}
          loading="lazy"
          src={before}
          suppressHydrationWarning
          width={width}
        />
        <img
          alt={`${alt} (${afterLabel})`}
          className="ba-after"
          decoding="async"
          height={height}
          loading="lazy"
          src={after}
          suppressHydrationWarning
          width={width}
        />
        <span aria-hidden="true" className="ba-label mono-label" data-side="before">
          {beforeLabel}
        </span>
        <span aria-hidden="true" className="ba-label mono-label" data-side="after">
          {afterLabel}
        </span>
        <span aria-hidden="true" className="ba-handle" />
        <input
          aria-label={m.blog_before_after_range({ before: beforeLabel, after: afterLabel })}
          className="ba-range"
          defaultValue={50}
          max={100}
          min={0}
          onInput={(event) =>
            ref.current?.style.setProperty('--pos', `${event.currentTarget.value}%`)
          }
          type="range"
        />
      </div>
      <Caption caption={caption} />
    </figure>
  )
}

/**
 * The same thing several ways, one tab each, such as an install command per system.
 * Put one code block per tab inside: `<Tabs labels={["macOS", "Linux"]}>…</Tabs>`.
 * Without JavaScript only the first tab shows.
 */
export function Tabs({ labels, children }: { children: ReactNode; labels: string[] }) {
  const id = useId()
  const [open, setOpen] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const panels = Children.toArray(children).filter(isValidElement)

  const move = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) {
      return
    }
    event.preventDefault()
    const next = (open + step + labels.length) % labels.length
    setOpen(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="tabs">
      <div className="tabs-list" onKeyDown={move} role="tablist">
        {labels.map((label, i) => (
          <button
            aria-controls={`${id}-panel-${i}`}
            aria-selected={i === open}
            className="tabs-tab"
            id={`${id}-tab-${i}`}
            key={label}
            onClick={() => setOpen(i)}
            ref={(el) => {
              tabs.current[i] = el
            }}
            role="tab"
            tabIndex={i === open ? 0 : -1}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {panels.map((panel, i) => (
        <div
          aria-labelledby={`${id}-tab-${i}`}
          className="tabs-panel"
          hidden={i !== open}
          id={`${id}-panel-${i}`}
          key={labels[i] ?? i}
          role="tabpanel"
        >
          {panel}
        </div>
      ))}
    </div>
  )
}

/**
 * A short, silent clip of the app, for a scene a coded mock can't show honestly. It plays
 * on a loop only while it is on screen and the tab is visible; with reduced motion it
 * waits for a click. Keep it under about 2 MB: WebM, with an MP4 for Safari.
 */
export function Video({
  src,
  mp4,
  poster,
  width,
  height,
  label,
  caption,
  breakout,
}: {
  breakout?: Breakout
  caption?: string
  height: number
  /** What the clip shows, for screen readers. */
  label: string
  mp4?: string
  poster: string
  src: string
  width: number
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const [still, setStill] = useState(false)
  useEffect(() => {
    const video = ref.current
    if (!video) {
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStill(true)
      return
    }
    let inView = false
    const update = () => {
      if (inView && document.visibilityState === 'visible') {
        // A pause() while play() is pending rejects with AbortError; that is not a failure.
        video.play().catch((error: Error) => error.name !== 'AbortError' && setStill(true))
      } else {
        video.pause()
      }
    }
    const seen = new IntersectionObserver(
      ([entry]) => {
        inView = Boolean(entry?.isIntersecting)
        update()
      },
      { threshold: 0.5 }
    )
    seen.observe(video)
    document.addEventListener('visibilitychange', update)
    return () => {
      seen.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return (
    <figure className="blog-figure" data-breakout={breakout}>
      <video
        aria-label={label}
        className="blog-video"
        controls={still}
        height={height}
        loop
        muted
        playsInline
        poster={poster}
        preload="none"
        ref={ref}
        width={width}
      >
        <source src={src} type="video/webm" />
        {mp4 ? <source src={mp4} type="video/mp4" /> : null}
      </video>
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}
