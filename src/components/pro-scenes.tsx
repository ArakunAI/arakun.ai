import { AnimatePresence, domAnimation, LazyMotion, m } from 'motion/react'
import type { RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'

/**
 * The Pro page's pictures of features that are not out yet, drawn in HTML like the home
 * hero's demo. Each shows only what the app's cloud Worker plans to do, and carries a
 * "Preview" label so nobody takes it for a capture.
 */

const spring = { type: 'spring', stiffness: 420, damping: 32 } as const
const enter = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: spring,
} as const

/**
 * Steps through `holds` (ms per frame) in a loop, only while the scene is on screen and
 * the tab is visible. With reduced motion it shows frame `still` and stays there.
 */
function useLoop(holds: number[], still: number): [number, RefObject<HTMLElement | null>] {
  const root = useRef<HTMLElement>(null)
  const [at, setAt] = useState(0)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    const el = root.current
    if (!el) {
      return
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAt(still)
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
  }, [still])

  useEffect(() => {
    if (!running) {
      return
    }
    const timer = setTimeout(() => setAt((i) => (i + 1) % holds.length), holds[at])
    return () => clearTimeout(timer)
  }, [at, running, holds])

  return [at, root]
}

function Preview() {
  return <span className="pv-tag">Preview</span>
}

/* Cloud machines: close the lid, prompt from the phone, the machine wakes, works, sleeps. */

type Machine = 'asleep' | 'waking' | 'running' | 'done'

interface LidFrame {
  closed: boolean
  hold: number
  machine: Machine
  /** 0: nothing on the phone, 1: prompt typed, 2: prompt sent, 3: the reply is in. */
  phone: 0 | 1 | 2 | 3
  tasks: number
}

const LID: LidFrame[] = [
  { hold: 1600, closed: false, phone: 0, machine: 'asleep', tasks: 0 },
  { hold: 1300, closed: true, phone: 0, machine: 'asleep', tasks: 0 },
  { hold: 1300, closed: true, phone: 1, machine: 'asleep', tasks: 0 },
  { hold: 1200, closed: true, phone: 2, machine: 'waking', tasks: 0 },
  { hold: 900, closed: true, phone: 2, machine: 'running', tasks: 1 },
  { hold: 900, closed: true, phone: 2, machine: 'running', tasks: 2 },
  { hold: 900, closed: true, phone: 2, machine: 'running', tasks: 3 },
  { hold: 3400, closed: true, phone: 3, machine: 'done', tasks: 3 },
  { hold: 1800, closed: true, phone: 3, machine: 'asleep', tasks: 3 },
]
const LID_HOLDS = LID.map((f) => f.hold)
/** Reduced motion: the moment the work is done. */
const LID_STILL = 7

const PROMPT = 'Add rate limiting to POST /shorten, with tests.'
const LID_TASKS = ['Write the rate-limit middleware', 'Use it on POST /shorten', 'Run the tests']
const MACHINE_LABEL: Record<Machine, string> = {
  asleep: 'Asleep',
  waking: 'Waking up',
  running: 'Working',
  done: 'Done',
}

export function LidScene() {
  const [at, root] = useLoop(LID_HOLDS, LID_STILL)
  const f = LID[at]
  return (
    <LazyMotion features={domAnimation} strict>
      <figure
        aria-label="Preview of cloud machines: you close your laptop and send a prompt from your phone. A cloud machine wakes up, the agent does the work, tells your phone it is done, and the machine goes back to sleep."
        className="pv lid"
        ref={root}
      >
        <Preview />
        <div aria-hidden="true" className="lid-stage">
          <div className="lid-cloud" data-machine={f.machine}>
            <div className="lid-head">
              <span className="lid-name">
                <i className="lid-dot" />
                Cloud machine
              </span>
              <span className="lid-state">{MACHINE_LABEL[f.machine]}</span>
            </div>
            <p className="lid-ask">{PROMPT}</p>
            <ul className="lid-tasks">
              {LID_TASKS.map((task, i) => (
                <li data-done={i < f.tasks} key={task}>
                  {task}
                </li>
              ))}
            </ul>
            <AnimatePresence initial={false}>
              {f.machine === 'done' ? (
                <m.div className="lid-card" key="done" {...enter}>
                  <m.img
                    alt=""
                    animate={{ scale: 1, rotate: 0 }}
                    height={28}
                    initial={{ scale: 0.4, rotate: -12 }}
                    src="/brand/app-icon.svg"
                    transition={{ ...spring, delay: 0.1 }}
                    width={28}
                  />
                  <p>
                    <b>Claude Code</b> finished. 4 files changed, the tests pass.
                  </p>
                </m.div>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="lid-laptop" data-closed={f.closed}>
            <div className="lid-screen">
              <span />
              <span />
              <span />
            </div>
            <div className="lid-base" />
            <span className="lid-cap">{f.closed ? 'Laptop · closed' : 'Your laptop'}</span>
          </div>

          <div className="lid-phone">
            <div className="lid-chat">
              <AnimatePresence initial={false}>
                {f.phone >= 1 ? (
                  <m.p className="lid-bubble" data-sent={f.phone >= 2} key="ask" {...enter}>
                    {PROMPT}
                  </m.p>
                ) : null}
                {f.phone === 3 ? (
                  <m.p className="lid-bubble" data-from="arakun" key="reply" {...enter}>
                    Done. The tests pass.
                  </m.p>
                ) : null}
              </AnimatePresence>
            </div>
            <span className="lid-cap">Your phone</span>
          </div>

          {/* The prompt travels from the phone up to the machine. */}
          <span className="lid-wire">
            {f.phone === 2 && f.machine === 'waking' ? (
              <m.i
                animate={{ top: '0%', opacity: [0, 1, 1, 0] }}
                initial={{ top: '100%', opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
              />
            ) : null}
          </span>
        </div>
      </figure>
    </LazyMotion>
  )
}

/* Teams: a shared channel for people and their agents, sealed end to end. */

interface Message {
  agent?: boolean
  /** What the relay holds instead of the message. */
  sealed: string
  text: string
  who: string
}

const MESSAGES: Message[] = [
  {
    who: 'Maya',
    text: 'The upload test failed on main again.',
    sealed: '9f3a c1e0 77b2 4d18',
  },
  {
    who: 'Codex · Jonas',
    agent: true,
    text: 'On it in env/quiet-heron.',
    sealed: 'e27c 0b95 a4f1 3c6d',
  },
  {
    who: 'Codex · Jonas',
    agent: true,
    text: 'Fixed: the test waited on a real timer. 1 file changed, the tests pass.',
    sealed: '5a0e 91cf d283 7be4',
  },
  { who: 'Jonas', text: 'Read the diff. Merging.', sealed: 'c8d1 26a7 f04b 9e53' },
]
const TEAM_HOLDS = [900, 1300, 1300, 2000, 3600]
const TEAM_STILL = MESSAGES.length

export function TeamScene() {
  const [at, root] = useLoop(TEAM_HOLDS, TEAM_STILL)
  const shown = MESSAGES.slice(0, at)
  const last = shown.at(-1)
  return (
    <LazyMotion features={domAnimation} strict>
      <figure
        aria-label="Preview of a team channel: two people and an agent fix a failing test together. Messages are end to end encrypted, so the relay only holds sealed text."
        className="pv team"
        ref={root}
      >
        <Preview />
        <div aria-hidden="true" className="team-stage">
          <div className="team-head">
            <span># shortlink</span>
            <span className="team-lock">End to end encrypted</span>
          </div>
          <ul className="team-log">
            <AnimatePresence initial={false}>
              {shown.map((msg) => (
                <m.li data-agent={msg.agent} key={msg.sealed} {...enter}>
                  <span className="who">{msg.who}</span>
                  <p>{msg.text}</p>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="team-relay">
            <span className="mono-label">The relay holds</span>
            <code>{last ? last.sealed : '····'}</code>
            <span className="team-nokey">no key</span>
          </div>
        </div>
      </figure>
    </LazyMotion>
  )
}

/* Linear delegation: assign the issue to Arakun, the plan and progress come back. */

const PLAN = [
  'Add a rate-limit middleware',
  'Use it on POST /shorten',
  'Test the limit and the 429',
]
// 0: unassigned, 1: assigned, 2: plan posted, 3–5: steps done, 6: finished.
const LINEAR_HOLDS = [1200, 1100, 1400, 900, 900, 900, 3400]
const LINEAR_STILL = LINEAR_HOLDS.length - 1

function linearStatus(at: number) {
  if (at === 0) {
    return 'Todo'
  }
  return at < LINEAR_STILL ? 'In Progress' : 'In Review'
}

export function LinearScene() {
  const [at, root] = useLoop(LINEAR_HOLDS, LINEAR_STILL)
  const done = Math.max(0, Math.min(PLAN.length, at - 2))
  return (
    <LazyMotion features={domAnimation} strict>
      <figure
        aria-label="Preview of Linear delegation: an issue is assigned to Arakun. Arakun posts a plan on the issue, ticks off each step while an agent works on your computer, and reports when it is done."
        className="pv linear"
        ref={root}
      >
        <Preview />
        <div aria-hidden="true" className="linear-stage">
          <div className="linear-issue">
            <span className="linear-id">SHO-142</span>
            <span className="linear-title">Rate limit POST /shorten</span>
            <dl>
              <dt>Status</dt>
              <dd>{linearStatus(at)}</dd>
              <dt>Assignee</dt>
              <dd>
                <AnimatePresence initial={false} mode="wait">
                  {at === 0 ? (
                    <m.span className="linear-none" key="none" {...enter}>
                      No one
                    </m.span>
                  ) : (
                    <m.span className="linear-who" key="arakun" {...enter}>
                      <img alt="" height={16} src="/brand/app-icon.svg" width={16} />
                      Arakun
                    </m.span>
                  )}
                </AnimatePresence>
              </dd>
            </dl>
          </div>
          <AnimatePresence initial={false}>
            {at >= 2 ? (
              <m.div className="linear-comment" key="plan" {...enter}>
                <span className="who">
                  <img alt="" height={16} src="/brand/app-icon.svg" width={16} />
                  Arakun
                  <span className="where">on your computer · env/brave-otter</span>
                </span>
                <ul>
                  {PLAN.map((stepText, i) => (
                    <li data-done={i < done} key={stepText}>
                      {stepText}
                    </li>
                  ))}
                </ul>
              </m.div>
            ) : null}
            {at === 6 ? (
              <m.div className="linear-comment" data-done="" key="done" {...enter}>
                <span className="who">
                  <img alt="" height={16} src="/brand/app-icon.svg" width={16} />
                  Arakun
                </span>
                <p>Done. 4 files changed, the tests pass. The branch is ready for review.</p>
              </m.div>
            ) : null}
          </AnimatePresence>
        </div>
      </figure>
    </LazyMotion>
  )
}
