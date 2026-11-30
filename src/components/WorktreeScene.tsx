import type { MotionValue } from 'motion/react'
import {
  animate,
  domAnimation,
  LazyMotion,
  m,
  useMotionValue,
  useMotionValueEvent,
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

/** Who gets the scene played; everyone else keeps the end state. */
const ANIMATE = '(prefers-reduced-motion: no-preference)'

/** How long the scene runs once it starts. */
const DURATION = 6

/** The share of the timeline where all three agents edit at once. */
const WORK_FROM = 0.66
const WORK_TO = 0.92

/**
 * One repository, a worktree per session. When the section scrolls into view, the scene
 * plays once on its own: the branch splits into three worktrees, an agent lands on each
 * and all three edit at once. The page scrolls as normal the whole time. The server
 * renders the end state, which reduced motion and a page without JavaScript keep.
 */
export function WorktreeSection({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLDivElement>(null)
  // 1 is the end state.
  const p = useMotionValue(1)
  const [work, setWork] = useState(1)

  useEffect(() => {
    const el = scene.current
    if (!(el && matchMedia(ANIMATE).matches)) {
      return
    }
    // Below the fold, so nobody sees the scene reset before it plays.
    p.set(0)
    let run: ReturnType<typeof animate> | undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return
        }
        observer.disconnect()
        run = animate(p, 1, {
          duration: DURATION,
          ease: 'linear',
          onComplete: () => track('worktree scene completed'),
        })
      },
      // Start once most of the scene is on screen, not just its top edge.
      { threshold: 0.5 }
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      run?.stop()
      p.set(1)
    }
  }, [p])

  useMotionValueEvent(p, 'change', (v) => {
    // Rounded, so React renders the counters only when a number changes.
    setWork(
      Math.round(Math.min(1, Math.max(0, (v - WORK_FROM) / (WORK_TO - WORK_FROM))) * 100) / 100
    )
  })

  const trunk = useTransform(p, [0.02, 0.2], [0, 1])
  const split = useTransform(p, [0.18, 0.42], [0, 1])
  const badge = useTransform(p, [0.88, 0.95], [0, 1])
  const badgeY = useTransform(p, [0.88, 0.95], [12, 0])

  return (
    <section className="section" data-section="worktrees">
      <div className="wrap split" data-reveal="">
        {children}
        <LazyMotion features={domAnimation} strict>
          <div aria-hidden="true" className="wt" ref={scene}>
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
