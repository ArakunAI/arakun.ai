import type { MotionValue } from 'motion/react'
import {
  domAnimation,
  LazyMotion,
  m,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from 'motion/react'
import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { track } from '#/analytics'

const WORKTREES = [
  {
    branch: 'env/brave-otter',
    agent: 'Claude Code',
    task: 'Rate limit POST /shorten',
    // The same session as the hero demo, so the same files and lines.
    files: ['src/rateLimit.ts', 'src/server.ts', 'test/rateLimit.test.ts', 'README.md'],
    added: 64,
  },
  {
    branch: 'env/quiet-heron',
    agent: 'Codex',
    task: 'Fix the flaky upload test',
    files: ['test/upload.test.ts', 'test/setup.ts'],
    added: 14,
  },
  {
    branch: 'env/slow-lynx',
    agent: 'OpenCode',
    task: 'Dark mode for settings',
    files: ['src/theme.css', 'src/Settings.tsx', 'src/tokens.ts'],
    added: 41,
  },
]

/** Where the section pins; the same query as `.wt-pin` in styles.css. */
const PINNED = '(min-width: 901px) and (prefers-reduced-motion: no-preference)'

/** The share of the scroll where all three agents edit at once. */
const WORK_FROM = 0.66
const WORK_TO = 0.92

/**
 * One repository, a worktree per session. On a wide screen the section pins for about a
 * screen of scroll: the branch splits into three worktrees, an agent lands on each and
 * all three edit at once. The server renders the end state, which phones, reduced motion
 * and a page without JavaScript keep.
 */
export function WorktreeSection({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: root, offset: ['start start', 'end end'] })
  // 1 is the end state. It only follows the scroll while the section pins.
  const p = useMotionValue(1)
  const [work, setWork] = useState(1)
  const told = useRef(false)
  const pinned = useRef<boolean>(false)

  useEffect(() => {
    const query = matchMedia(PINNED)
    let stop: (() => void) | undefined
    const follow = () => {
      stop?.()
      pinned.current = query.matches
      if (!query.matches) {
        p.set(1)
        return
      }
      p.set(scrollYProgress.get())
      stop = scrollYProgress.on('change', (v) => p.set(v))
    }
    follow()
    query.addEventListener('change', follow)
    return () => {
      stop?.()
      query.removeEventListener('change', follow)
    }
  }, [p, scrollYProgress])

  useMotionValueEvent(p, 'change', (v) => {
    // Rounded, so React renders the counters only when a number changes.
    setWork(
      Math.round(Math.min(1, Math.max(0, (v - WORK_FROM) / (WORK_TO - WORK_FROM))) * 100) / 100
    )
    // A fast scroll can jump straight to the end, so anything near it counts.
    if (pinned.current && v > 0.97 && !told.current) {
      told.current = true
      track('worktree scene completed')
    }
  })

  const trunk = useTransform(p, [0.02, 0.2], [0, 1])
  const split = useTransform(p, [0.18, 0.42], [0, 1])
  const badge = useTransform(p, [0.88, 0.95], [0, 1])
  const badgeY = useTransform(p, [0.88, 0.95], [12, 0])

  return (
    <section className="wt-pin" data-section="worktrees" ref={root}>
      <div className="wt-pin-stick">
        <div className="wrap split" data-reveal="">
          {children}
          <LazyMotion features={domAnimation} strict>
            <div aria-hidden="true" className="wt">
              <div className="wt-main">
                <span className="wt-repo">shortlink</span>
                <code>main</code>
              </div>
              <svg
                aria-hidden="true"
                className="wt-lines"
                preserveAspectRatio="none"
                role="presentation"
                viewBox="0 0 100 300"
              >
                <m.path d="M0 150 L 30 150" pathLength={1} style={{ pathLength: trunk }} />
                <m.path
                  d="M30 150 C 65 150, 65 50, 100 50"
                  pathLength={1}
                  style={{ pathLength: split }}
                />
                <m.path d="M30 150 L 100 150" pathLength={1} style={{ pathLength: split }} />
                <m.path
                  d="M30 150 C 65 150, 65 250, 100 250"
                  pathLength={1}
                  style={{ pathLength: split }}
                />
              </svg>
              <ul className="wt-trees">
                {WORKTREES.map((tree, i) => (
                  <Tree i={i} key={tree.branch} p={p} tree={tree} work={work} />
                ))}
              </ul>
              <m.span className="wt-badge" style={{ opacity: badge, y: badgeY }}>
                3 worktrees · no shared files
              </m.span>
            </div>
          </LazyMotion>
        </div>
      </div>
    </section>
  )
}

function Tree({
  tree,
  i,
  p,
  work,
}: {
  tree: (typeof WORKTREES)[number]
  i: number
  p: MotionValue<number>
  work: number
}) {
  const card = 0.3 + i * 0.05
  const opacity = useTransform(p, [card, card + 0.1], [0, 1])
  const x = useTransform(p, [card, card + 0.1], [40, 0])
  // The agent drops onto its worktree after the card arrives.
  const chip = 0.48 + i * 0.05
  const chipY = useTransform(p, [chip, chip + 0.06], [-28, 0])
  const chipOpacity = useTransform(p, [chip, chip + 0.06], [0, 1])
  const file = tree.files[Math.min(tree.files.length - 1, Math.floor(work * tree.files.length))]
  const busy = work > 0 && work < 1

  return (
    <m.li style={{ opacity, x }}>
      <code>{tree.branch}</code>
      <m.span className="a" style={{ y: chipY, opacity: chipOpacity }}>
        {tree.agent}
      </m.span>
      <span className="t">{tree.task}</span>
      <span className="wt-edit" data-busy={busy}>
        {busy ? (
          <>
            Editing <code>{file}</code> <b>+{Math.round(work * tree.added)}</b>
          </>
        ) : null}
        {work === 1 ? (
          <>
            {tree.files.length} files changed <b>+{tree.added}</b>
          </>
        ) : null}
      </span>
      <span className="wt-bar" style={{ '--w': work } as CSSProperties} />
    </m.li>
  )
}
