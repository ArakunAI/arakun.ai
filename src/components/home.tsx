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
