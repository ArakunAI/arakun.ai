import { Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { useSiteLanguage } from '#/components/use-site-language'
import { docPath } from '#/docs-path'
import { m } from '#/paraglide/messages'
import { benchmark, site } from '#/site'
import { intlLocales } from '#/site-language'
import { SiteLink } from './site-link'
import { useLatest } from './ui'

/** Right under the hero: numbers that back the promise, each one real and sourced. */
export function ProofBand() {
  const latest = useLatest()
  const locale = intlLocales[useSiteLanguage()]
  // UTC, so the server and the browser write the same date and hydration matches.
  const day = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' })
  const number = new Intl.NumberFormat(locale)
  const launch = benchmark.launch[0].value
  const terminals = benchmark.terminals[0].value
  return (
    <section className="proof" data-section="proof">
      <div className="wrap proof-in">
        <Stat label={m.proof_open()} value={`${number.format(launch)} ms`} />
        <Stat label={m.proof_terminals()} value={`${number.format(terminals)} MiB`} />
        {latest.recentReleases ? (
          <Stat
            label={latest.recentReleases === 1 ? m.proof_releases_one() : m.proof_releases_other()}
            value={number.format(latest.recentReleases)}
          >
            <SiteLink href={docPath('changelog')}>
              v{latest.version}
              {latest.publishedAt ? `, ${day.format(new Date(latest.publishedAt))}` : ''}
            </SiteLink>
          </Stat>
        ) : (
          <Stat label={m.proof_newest()} value={`v${latest.version}`}>
            <SiteLink href={docPath('changelog')}>{m.proof_changelog()}</SiteLink>
          </Stat>
        )}
        <Stat label={m.proof_license({ license: site.license })} value={m.proof_free()}>
          <span>{m.proof_no_account()}</span>
        </Stat>
      </div>
      <p className="wrap proof-note">
        {m.proof_note({ version: benchmark.version, setup: m.benchmark_setup() })}{' '}
        <Link params={{ slug: benchmark.slug }} to="/blog/$slug">
          {m.proof_how()}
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
  const number = new Intl.NumberFormat(intlLocales[useSiteLanguage()])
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
            {number.format(row.value)} {unit}
          </span>
        </div>
      ))}
    </figure>
  )
}
