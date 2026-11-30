import { Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { benchmark, site } from '#/site'
import { useLatest } from './ui'

// The server and the browser must write the date the same way, or hydration fails.
const day = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' })

/** Right under the hero: numbers that back the promise, each one real and sourced. */
export function ProofBand() {
  const latest = useLatest()
  const launch = benchmark.launch[0].value
  const terminals = benchmark.terminals[0].value
  return (
    <section className="proof" data-section="proof">
      <div className="wrap proof-in">
        <Stat label="to open a project" value={`${launch} ms`} />
        <Stat label="with 10 live terminals" value={`${terminals} MiB`} />
        {latest.recentReleases ? (
          <Stat
            label={latest.recentReleases === 1 ? 'release in 30 days' : 'releases in 30 days'}
            value={String(latest.recentReleases)}
          >
            <Link to="/changelog">
              v{latest.version}
              {latest.publishedAt ? `, ${day.format(new Date(latest.publishedAt))}` : ''}
            </Link>
          </Stat>
        ) : (
          <Stat label="the newest release" value={`v${latest.version}`}>
            <Link to="/changelog">Changelog</Link>
          </Stat>
        )}
        <Stat label={`open source under ${site.license}`} value="Free">
          <span>No Arakun account</span>
        </Stat>
      </div>
      <p className="wrap proof-note">
        Speed and memory measured with v{benchmark.version} on {benchmark.setup}.{' '}
        <Link params={{ slug: benchmark.slug }} to="/blog/$slug">
          How we measured
        </Link>
      </p>
    </section>
  )
}

function Stat({
  value,
  label,
  children,
}: {
  value: string
  label: string
  children?: React.ReactNode
}) {
  return (
    <div className="pf">
      <span className="v">{value}</span>
      <span className="l">{label}</span>
      {children ? <span className="x">{children}</span> : null}
    </div>
  )
}

const WORKTREES = [
  { branch: 'env/brave-otter', agent: 'Claude Code', task: 'Rate limit POST /shorten' },
  { branch: 'env/quiet-heron', agent: 'Codex', task: 'Fix the flaky upload test' },
  { branch: 'env/slow-lynx', agent: 'OpenCode', task: 'Dark mode for settings' },
]

/**
 * One repository, a worktree per session. The branches draw themselves as the section
 * scrolls in (CSS scroll timeline); without one they are simply drawn.
 */
export function WorktreeScene() {
  return (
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
        <path d="M0 150 C 50 150, 50 50, 100 50" pathLength={1} />
        <path d="M0 150 L 100 150" pathLength={1} />
        <path d="M0 150 C 50 150, 50 250, 100 250" pathLength={1} />
      </svg>
      <ul className="wt-trees">
        {WORKTREES.map((tree, i) => (
          <li key={tree.branch} style={{ '--i': i } as CSSProperties}>
            <code>{tree.branch}</code>
            <span className="t">{tree.task}</span>
            <span className="a">{tree.agent}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Bars that grow as the section scrolls in; the numbers are the benchmark post's. */
export function SpeedBars({
  title,
  unit,
  rows,
}: {
  title: string
  unit: string
  rows: readonly { name: string; value: number }[]
}) {
  const max = Math.max(...rows.map((row) => row.value))
  return (
    <figure className="bars">
      <figcaption>{title}</figcaption>
      {rows.map((row, i) => (
        <div className="bar" data-us={i === 0} key={row.name}>
          <span className="n">{row.name}</span>
          <span className="track">
            <span
              className="fill"
              style={{ '--w': `${(row.value / max) * 100}%`, '--i': i } as CSSProperties}
            />
          </span>
          <span className="v">
            {row.value.toLocaleString('en-US')} {unit}
          </span>
        </div>
      ))}
    </figure>
  )
}
