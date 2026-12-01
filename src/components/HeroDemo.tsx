import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { WindowSession } from './app-window'
import {
  AppWindow,
  Beacon,
  FileChip,
  Prompt,
  Reply,
  TasksCard,
  ToolRow,
  TurnMeta,
  WorkedFor,
  WorkGroup,
} from './app-window'
import { MOOD_EVENT } from './Celebrate'
import { HeroRaccoon } from './HeroRaccoon'
import { RaccoonSvg } from './raccoon-art'

/**
 * The home hero's picture of the app at work: the real Arakun window (app-window.tsx)
 * with three agents in brave-otter, and the Dynamic Island over it. Claude Code works
 * through its plan and finishes, Codex stops to ask, OpenCode keeps going. Every frame
 * is a state the app shows; the last is the product shot further down the page.
 */

type Status = WindowSession['status']

const ASK =
  'Add rate limiting to POST /shorten: 20 requests a minute per client, 429 with Retry-After past that. Cover it with tests.'

const TASKS = [
  'Read the routes and the existing tests',
  'Write a rate limit middleware',
  'Use it on POST /shorten',
  'Test the limit, the 429 and per-client counts',
  'Run the tests',
]

interface Step {
  added?: number
  file?: boolean
  removed?: number
  verb: string
  what: string
}

/** Claude Code's tool calls, as its turn shows them. */
const STEPS: Step[] = [
  { verb: 'Read', what: 'src/server.ts', file: true },
  { verb: 'Write', what: 'src/rateLimit.ts', file: true, added: 27 },
  { verb: 'Edit', what: 'src/server.ts', file: true, added: 2, removed: 1 },
  { verb: 'Write', what: 'test/rateLimit.test.ts', file: true, added: 32 },
  { verb: 'Edit', what: 'README.md', file: true, added: 3 },
  { verb: 'Ran', what: 'npm test' },
]

interface Frame {
  card?: 'need' | 'done'
  /** How long this frame holds, in ms. */
  hold: number
  /** Claude Code's steps so far. */
  steps: number
  tasks: number
}

const FRAMES: Frame[] = [
  { hold: 1400, steps: 1, tasks: 0 },
  { hold: 1000, steps: 2, tasks: 1 },
  { hold: 1000, steps: 3, tasks: 2 },
  { hold: 3000, steps: 3, tasks: 2, card: 'need' },
  { hold: 1000, steps: 4, tasks: 3 },
  { hold: 1000, steps: 5, tasks: 4 },
  { hold: 1100, steps: 6, tasks: 4 },
  { hold: 4200, steps: 6, tasks: 5, card: 'done' },
]

/** What reduced motion shows: one done, one waiting, one at work. */
const STILL = FRAMES.length - 1

function sessions(frame: Frame, at: number): WindowSession[] {
  const done = frame.card === 'done'
  const shown = STEPS.slice(0, frame.steps)
  const codexWaits = at >= 3
  return [
    {
      id: 'claude',
      agent: 'claude',
      title: 'Rate limit POST /shorten',
      branch: 'main',
      status: done ? 'idle' : 'work',
      age: 'now',
      added: shown.reduce((n, s) => n + (s.added ?? 0), 0),
      removed: shown.reduce((n, s) => n + (s.removed ?? 0), 0),
    },
    {
      id: 'codex',
      agent: 'codex',
      title: 'Fix the flaky upload test',
      branch: 'quiet-heron',
      status: (codexWaits ? 'need' : 'work') as Status,
      age: '1m',
      added: 14,
      removed: 0,
    },
    {
      id: 'opencode',
      agent: 'opencode',
      title: 'Dark mode for settings',
      branch: 'slow-lynx',
      status: 'work',
      age: '3m',
      added: 41,
      removed: 3,
    },
  ]
}

/** The open session's turn: live while Claude Code works, then as it settles. */
function Turn({ frame, at }: { frame: Frame; at: number }) {
  if (frame.card === 'done') {
    return (
      <>
        <Prompt>{ASK}</Prompt>
        <WorkedFor added={64} agent="claude" files={4} removed={1} time="1m 34s" />
        <TasksCard done={5} running={false} tasks={TASKS} />
        <Reply>
          <p>
            Done. <code>POST /shorten</code> now allows 20 requests a minute per client.
          </p>
          <ul>
            <li>
              <FileChip>src/rateLimit.ts</FileChip>: a small Hono middleware with a fixed window per
              client address. It sets <code>RateLimit-Limit</code> and{' '}
              <code>RateLimit-Remaining</code>, and past the limit answers <code>429</code> with{' '}
              <code>Retry-After</code>.
            </li>
            <li>
              <FileChip>src/server.ts</FileChip>: the route uses it; redirects stay unlimited.
            </li>
            <li>
              <FileChip>test/rateLimit.test.ts</FileChip>: the limit, the <code>429</code> and that
              clients count apart. All 5 tests pass.
            </li>
          </ul>
          <p>
            The counts live in memory, so they reset on restart and aren't shared between instances.
            If you run more than one, a store like Redis would be the next step.
          </p>
        </Reply>
        <TurnMeta>14:55 · 48.2k tokens</TurnMeta>
      </>
    )
  }
  const shown = STEPS.slice(0, frame.steps)
  return (
    <>
      <Prompt>{ASK}</Prompt>
      <Beacon agent="claude" time={`${12 + at * 11}s`} />
      <WorkGroup plan steps={shown}>
        <TasksCard done={frame.tasks} tasks={TASKS} />
        {shown.map((step) => (
          <ToolRow key={`${step.verb} ${step.what}`} {...step} />
        ))}
      </WorkGroup>
    </>
  )
}

const spring = { type: 'spring', stiffness: 420, damping: 32 } as const

/**
 * Where the raccoon is. It starts away from its seat on the island, peeks over the
 * window's edge once the window has landed, and hops onto the island when the first
 * agent finishes. Only one raccoon is ever on screen.
 */
type Seat = 'home' | 'away' | 'peek' | 'hop'

/** When the peek starts: after the window's entrance and the island's drop in styles.css. */
const PEEK_AT = 2100
/** The peek box in styles.css is 44px tall: the raccoon waits a little below its bottom edge. */
const PEEK_HIDDEN = 52
const PEEK_UP = 12
/** How high the hop arcs above its straight line to the island. */
const HOP_ARC = 64

/** The island's dot colors: working, waiting. */
type Dot = 'work' | 'need'

export function HeroDemo() {
  const root = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [running, setRunning] = useState(false)
  const [seat, setSeat] = useState<Seat>('home')
  const [hop, setHop] = useState({ x: 0, y: 0, scale: 1 })
  const peeker = useRef<HTMLDivElement>(null)
  const perch = useRef<HTMLSpanElement>(null)

  // Plays only while on screen and while the tab is visible.
  useEffect(() => {
    const el = root.current
    if (!el) {
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAt(STILL)
      return
    }
    setSeat('away')
    const peek = setTimeout(() => setSeat('peek'), PEEK_AT)
    let inView = false
    const update = () => setRunning(inView && document.visibilityState === 'visible')
    const seen = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      update()
    })
    seen.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(peek)
      seen.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  // The hero's ambient light rests while the demo does.
  useEffect(() => {
    root.current?.closest('.hero')?.toggleAttribute('data-resting', !running)
  }, [running])

  useEffect(() => {
    if (!running) {
      return
    }
    const timer = setTimeout(() => setAt((i) => (i + 1) % FRAMES.length), FRAMES[at].hold)
    return () => clearTimeout(timer)
  }, [at, running])

  const frame = FRAMES[at]

  // The raccoon in the island reacts to its cards.
  useEffect(() => {
    if (frame.card) {
      dispatchEvent(
        new CustomEvent(MOOD_EVENT, { detail: frame.card === 'done' ? 'happy' : 'hello' })
      )
    }
  }, [frame.card])

  // The first finished agent calls the raccoon over to its seat.
  useEffect(() => {
    if (frame.card !== 'done' || seat !== 'peek') {
      return
    }
    const from = peeker.current?.getBoundingClientRect()
    const to = perch.current?.getBoundingClientRect()
    if (!(from && to)) {
      setSeat('home')
      return
    }
    setHop({
      x: to.left + to.width / 2 - (from.left + from.width / 2),
      y: to.top + to.height / 2 - (from.top + from.height / 2),
      scale: to.width / from.width,
    })
    setSeat('hop')
  }, [frame.card, seat])

  const landed = () => {
    if (seat === 'hop') {
      setSeat('home')
      dispatchEvent(new CustomEvent(MOOD_EVENT, { detail: 'happy' }))
    }
  }

  const list = sessions(frame, at)
  // A dot per session at work or waiting, as on the real island.
  const dots: Dot[] = list.flatMap((s): Dot[] => (s.status === 'idle' ? [] : [s.status]))

  return (
    <LazyMotion features={domAnimation} strict>
      <figure
        aria-label="Arakun with three agents: Claude Code finishes its task, Codex waits for your decision, OpenCode keeps working, and the Dynamic Island says so."
        className="demo"
        ref={root}
      >
        <div aria-hidden="true" className="demo-stage">
          <m.div className="island" data-card={frame.card ?? 'none'} layout transition={spring}>
            <div className="island-bar">
              <span className="island-rk" data-away={seat !== 'home'} ref={perch}>
                <HeroRaccoon />
              </span>
              <AnimatePresence initial={false} mode="wait">
                {frame.card ? (
                  <m.div
                    animate={{ opacity: 1 }}
                    className="island-text"
                    exit={{ opacity: 0 }}
                    initial={{ opacity: 0 }}
                    key={frame.card}
                    transition={{ duration: 0.2 }}
                  >
                    {frame.card === 'done' ? (
                      <>
                        <b>Claude Code finished</b>
                        <span>Done. POST /shorten now allows 20 requests a minute per client.</span>
                      </>
                    ) : (
                      <>
                        <b>Codex needs your decision</b>
                        <span>pnpm add -D msw</span>
                      </>
                    )}
                  </m.div>
                ) : (
                  <span className="island-dots" key="dots">
                    {dots.map((dot, i) => (
                      // The dots only change in place, so their order is their key.
                      // biome-ignore lint/suspicious/noArrayIndexKey: see above
                      <i data-dot={dot} key={i} />
                    ))}
                  </span>
                )}
              </AnimatePresence>
            </div>
          </m.div>
          {seat === 'home' ? null : (
            <div className="peek">
              <m.div
                animate={
                  seat === 'hop'
                    ? {
                        x: [0, hop.x * 0.5, hop.x],
                        y: [PEEK_UP, PEEK_UP + hop.y - HOP_ARC, PEEK_UP + hop.y],
                        scale: [1, 0.85, hop.scale],
                      }
                    : { y: seat === 'peek' ? PEEK_UP : PEEK_HIDDEN }
                }
                className="peek-rk"
                initial={{ y: PEEK_HIDDEN }}
                onAnimationComplete={landed}
                ref={peeker}
                transition={
                  seat === 'hop'
                    ? { duration: 0.7, ease: [0.3, 0, 0.3, 1], times: [0, 0.45, 1] }
                    : { type: 'spring', stiffness: 260, damping: 18 }
                }
              >
                <RaccoonSvg />
              </m.div>
            </div>
          )}
          <div className="win">
            <AppWindow files={Math.min(frame.steps, 5) - 1} open="claude" sessions={list}>
              <Turn at={at} frame={frame} />
            </AppWindow>
          </div>
        </div>
      </figure>
    </LazyMotion>
  )
}
