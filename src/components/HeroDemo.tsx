import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { MOOD_EVENT } from './Celebrate'
import { HeroRaccoon } from './HeroRaccoon'

/**
 * The home hero's picture of the app at work, drawn in HTML so it is sharp at every size
 * and follows the theme. It only shows what Arakun does: sessions in the sidebar with
 * their state, the Needs you list, the open session's tasks and the Dynamic Island's
 * cards. The real captures further down the page show the same window.
 */

type State = 'work' | 'need' | 'done'

interface Session {
  agent: string
  id: string
  title: string
  worktree: string
}

const SESSIONS: Session[] = [
  {
    id: 'claude',
    agent: 'Claude Code',
    title: 'Rate limit POST /shorten',
    worktree: 'env/brave-otter',
  },
  { id: 'codex', agent: 'Codex', title: 'Fix the flaky upload test', worktree: 'env/quiet-heron' },
  { id: 'opencode', agent: 'OpenCode', title: 'Dark mode for settings', worktree: 'env/slow-lynx' },
]

const TASKS = [
  'Read the routes and the existing tests',
  'Write a rate-limit middleware',
  'Use it on POST /shorten',
  'Test the limit and the 429',
  'Run the tests',
]

interface Line {
  add?: number
  del?: number
  note?: string
  verb: string
  what: string
}

const LINES: Line[] = [
  { verb: 'Read', what: 'src/routes.ts' },
  { verb: 'Edit', what: 'src/rateLimit.ts', add: 27 },
  { verb: 'Edit', what: 'src/server.ts', add: 2, del: 1 },
  { verb: 'Edit', what: 'test/rateLimit.test.ts', add: 32 },
  { verb: 'Edit', what: 'README.md', add: 3 },
  { verb: 'Run', what: 'pnpm test', note: '5 passed' },
]

interface Frame {
  card?: 'need' | 'done'
  /** How long this frame holds, in ms. */
  hold: number
  states: Record<string, State>
  tasks: number
}

const working = { claude: 'work', codex: 'work', opencode: 'work' } as const
const codexWaits = { ...working, codex: 'need' } as const
const claudeDone = { ...codexWaits, claude: 'done' } as const

const FRAMES: Frame[] = [
  { hold: 1400, tasks: 0, states: working },
  { hold: 1000, tasks: 1, states: working },
  { hold: 1000, tasks: 2, states: working },
  { hold: 3000, tasks: 2, states: codexWaits, card: 'need' },
  { hold: 1000, tasks: 3, states: codexWaits },
  { hold: 1000, tasks: 4, states: codexWaits },
  { hold: 1100, tasks: 5, states: codexWaits },
  { hold: 4200, tasks: 5, states: claudeDone, card: 'done' },
]
/** What reduced motion shows: one done, one waiting, one at work. */
const STILL = FRAMES.length - 1

const spring = { type: 'spring', stiffness: 420, damping: 32 } as const

export function HeroDemo() {
  const root = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [running, setRunning] = useState(false)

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
    let inView = false
    const update = () => setRunning(inView && document.visibilityState === 'visible')
    const seen = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      update()
    })
    seen.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      seen.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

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

  // A line per task, and the rest once every task is done.
  const logged = frame.tasks === TASKS.length ? LINES.length : frame.tasks
  const waiting = SESSIONS.filter((s) => frame.states[s.id] === 'need')
  const listed = SESSIONS.filter((s) => frame.states[s.id] !== 'need')
  const busy = SESSIONS.filter((s) => frame.states[s.id] === 'work')

  return (
    <LazyMotion features={domAnimation} strict>
      <figure
        aria-label="Arakun with three agents: Claude Code finishes its task, Codex waits for an answer, OpenCode keeps working, and the Dynamic Island says so."
        className="demo"
        ref={root}
      >
        <div aria-hidden="true" className="demo-stage">
          <m.div className="island" layout transition={spring}>
            <div className="island-bar">
              <span className="island-rk">
                <HeroRaccoon />
              </span>
              {/* A dot per busy session, as on the real island. */}
              <span className="island-dots">
                {busy.map((s) => (
                  <i key={s.id} />
                ))}
              </span>
            </div>
            <AnimatePresence initial={false} mode="wait">
              {frame.card ? (
                <m.div
                  animate={{ opacity: 1, height: 'auto' }}
                  className="island-card"
                  exit={{ opacity: 0, height: 0 }}
                  initial={{ opacity: 0, height: 0 }}
                  key={frame.card}
                  transition={spring}
                >
                  {frame.card === 'done' ? (
                    <p>
                      <b>Claude Code</b> finished in env/brave-otter. 4 files changed, the tests
                      pass.
                    </p>
                  ) : (
                    <p>
                      <b>Codex</b> needs you in env/quiet-heron: may it run{' '}
                      <code>pnpm add -D msw</code>?
                    </p>
                  )}
                  <span className="island-acts">
                    <span>Later</span>
                    <span data-main="true">View</span>
                  </span>
                </m.div>
              ) : null}
            </AnimatePresence>
          </m.div>

          <div className="win">
            <div className="win-bar">
              <span className="win-tab" data-on="true">
                <Mark state={frame.states.claude} />
                Rate limit POST /shorten
              </span>
              <span className="win-tab">Changes</span>
            </div>
            <aside className="win-side">
              <span className="win-search">Search</span>
              <AnimatePresence initial={false}>
                {waiting.length ? (
                  <m.div
                    animate={{ opacity: 1, height: 'auto' }}
                    className="win-group"
                    exit={{ opacity: 0, height: 0 }}
                    initial={{ opacity: 0, height: 0 }}
                    key="needs"
                    transition={spring}
                  >
                    <span className="win-head">Needs you · {waiting.length}</span>
                    {waiting.map((s) => (
                      <Row key={s.id} open={false} session={s} state="need" />
                    ))}
                  </m.div>
                ) : null}
              </AnimatePresence>
              <div className="win-group">
                <span className="win-head">shortlink</span>
                <AnimatePresence initial={false}>
                  {listed.map((s) => (
                    <m.div
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      initial={{ opacity: 0, height: 0 }}
                      key={s.id}
                      transition={spring}
                    >
                      <Row open={s.id === 'claude'} session={s} state={frame.states[s.id]} />
                    </m.div>
                  ))}
                </AnimatePresence>
              </div>
            </aside>
            <div className="win-chat">
              <p className="win-ask">
                Add rate limiting to POST /shorten: 20 requests a minute per client, 429 with
                Retry-After past that. Cover it with tests.
              </p>
              <div className="win-tasks">
                <span className="win-head">
                  Tasks <b>{frame.tasks}/5</b>
                </span>
                <ul>
                  {TASKS.map((task, i) => (
                    <li data-done={i < frame.tasks} key={task}>
                      {task}
                    </li>
                  ))}
                </ul>
              </div>
              <ul className="win-log">
                <AnimatePresence initial={false}>
                  {/* The last three, like a log that scrolls. */}
                  {LINES.slice(Math.max(0, logged - 3), logged).map((line) => (
                    <m.li
                      animate={{ opacity: 1, y: 0 }}
                      initial={{ opacity: 0, y: 8 }}
                      key={line.what}
                      transition={spring}
                    >
                      <span className="v">{line.verb}</span> <code>{line.what}</code>
                      {line.add ? <span className="add"> +{line.add}</span> : null}
                      {line.del ? <span className="del"> −{line.del}</span> : null}
                      {line.note ? <span className="add"> {line.note}</span> : null}
                    </m.li>
                  ))}
                </AnimatePresence>
              </ul>
              <div className="win-input">Ask, build, / for commands</div>
            </div>
          </div>
        </div>
      </figure>
    </LazyMotion>
  )
}

function Row({ session, state, open }: { session: Session; state: State; open: boolean }) {
  return (
    <div className="win-row" data-open={open}>
      <Mark state={state} />
      <span className="t">{session.title}</span>
      <span className="a">{session.agent}</span>
    </div>
  )
}

/** The sidebar's state marks: a ring while it works, ! when it needs you, a check when done. */
function Mark({ state }: { state: State }) {
  if (state === 'need') {
    return (
      <span className="mk" data-state="need">
        !
      </span>
    )
  }
  if (state === 'done') {
    return (
      <span className="mk" data-state="done">
        ✓
      </span>
    )
  }
  return <span className="mk" data-state="work" />
}
